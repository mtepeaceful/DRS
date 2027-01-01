import { atributosComEvolucoes, type CarroMontadoDTO, montagemPadrao } from '@drs/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import type { Garagem } from '../garagem/cena';
import { type Ajustes, atributos, type EquipeDaGaragem, type Montagem } from '../montagem/catalogo';
import { TestarNaPista } from '../montagem/FichaDaPeca';
import { ChaveDoGodMode } from '../conta/ChaveDoGodMode';
import { useCarteira } from '../montagem/loja';
import { parametrosDoCarro } from '../montagem/meus-carros';
import { PainelDoGodMode } from '../montagem/PainelDoGodMode';
import { outrasPinturas } from '../montagem/pintura-do-carro';
import type { AcaoNoVisual } from './edicao';
import styles from './Personalizar.module.css';

const TEXTOS = {
  pt: {
    foto: 'Modo foto',
    telaCheia: 'Tela cheia',
    volante: (perto: boolean): string => (perto ? 'Ver o carro todo' : 'Ver o volante'),
    explodir: (aberta: boolean): string => (aberta ? 'Juntar as peças' : 'Soltar as peças'),
    comparar: 'Comparar pinturas',
    copiar: 'Copiar link',
    copiado: 'Link copiado.',
    naoCopiado: 'Não deu para copiar. Copie o endereço da barra.',
    padrao: 'Voltar ao padrão',
    cadaPeca: 'O que cada peça faz',
    temporada: 'Temporada das pinturas',
  },
  en: {
    foto: 'Photo mode',
    telaCheia: 'Full screen',
    volante: (perto: boolean): string => (perto ? 'See the whole car' : 'See the wheel'),
    explodir: (aberta: boolean): string => (aberta ? 'Put it together' : 'Take it apart'),
    comparar: 'Compare liveries',
    copiar: 'Copy link',
    copiado: 'Link copied.',
    naoCopiado: 'Could not copy. Copy the address bar.',
    padrao: 'Back to standard',
    cadaPeca: 'What each part does',
    temporada: 'Season of liveries',
  },
};

interface Props {
  carro: CarroMontadoDTO;
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  ajustes: Ajustes;
  /** A vaga, quando o carro da tela é o que está guardado. */
  vaga: number | null;
  godMode: boolean;
  palco: Garagem | null;
  pertoDoVolante: boolean;
  explodida: boolean;
  comparando: boolean;
  aoAlternarVolante: () => void;
  aoExplodir: () => void;
  aoComparar: () => void;
  aoFotografar: () => void;
  aoVoltarAoPadrao: () => void;
  despachar: (acao: AcaoNoVisual) => void;
}

/** As ferramentas do carro: foto, peças soltas, comparar, testar na pista e o god mode. */
export function PainelMais(props: Props) {
  const { carro, equipe, montagem, ajustes, vaga, godMode, palco } = props;
  const t = useTextos(TEXTOS);
  const carteira = useCarteira();
  const [copiado, setCopiado] = useState<'sim' | 'erro' | null>(null);
  const inventario = carteira && !godMode ? carteira.inventario : null;
  const valores = atributosComEvolucoes(
    atributos(equipe, montagem, godMode || carro.godMode === true, ajustes),
    montagem,
    inventario,
  );

  async function copiarLink() {
    const endereco = new URL('/personalizar', window.location.origin);
    endereco.search = parametrosDoCarro(carro).toString();
    try {
      await navigator.clipboard.writeText(endereco.href);
      setCopiado('sim');
    } catch {
      setCopiado('erro');
    }
  }

  const botoes = [
    { nome: t.foto, fazer: props.aoFotografar },
    ...(document.fullscreenEnabled ? [{ nome: t.telaCheia, fazer: () => palco?.telaCheia() }] : []),
    { nome: t.volante(props.pertoDoVolante), fazer: props.aoAlternarVolante },
    { nome: t.explodir(props.explodida), fazer: props.aoExplodir },
    // Comparar usa as pinturas da equipe: só no F1 de 2026 dela.
    ...(!carro.carro && outrasPinturas(equipe, carro.pintura).length > 0
      ? [{ nome: t.comparar, fazer: props.aoComparar }]
      : []),
  ];

  return (
    <div className={styles.caixa}>
      <div className={styles.doPiloto}>
        {botoes.map(({ nome, fazer }) => (
          <button
            key={nome}
            type="button"
            className={botao.secundario}
            disabled={!palco}
            onClick={fazer}
          >
            {nome}
          </button>
        ))}
        {/* O link só descreve o F1 de 2026 de equipe. */}
        {!carro.carro && (
          <button type="button" className={botao.secundario} onClick={() => void copiarLink()}>
            {t.copiar}
          </button>
        )}
        <button type="button" className={botao.secundario} onClick={props.aoVoltarAoPadrao}>
          {t.padrao}
        </button>
        <Link to="/carro">{t.cadaPeca} →</Link>
        <Link to="/pinturas">{t.temporada} →</Link>
        <p role="status">
          {copiado === 'sim' && t.copiado}
          {copiado === 'erro' && t.naoCopiado}
        </p>
      </div>
      <TestarNaPista
        equipe={equipe}
        montagem={montagem}
        atributos={valores}
        acerto={carro.acerto ?? null}
        guardado={vaga === null ? null : { vaga, carro }}
        inventario={inventario}
      />
      <ChaveDoGodMode />
      {godMode && (
        <PainelDoGodMode
          equipe={equipe}
          montagem={montagem}
          ajustes={ajustes}
          aoAplicar={(_, nova, novosAjustes) => {
            const padrao = montagemPadrao();
            props.despachar({
              tipo: 'equipar',
              pecas: {
                ...Object.fromEntries(
                  Object.entries(nova).filter(
                    ([id, peca]) => padrao[id as keyof Montagem] !== peca,
                  ),
                ),
                ...Object.fromEntries(
                  Object.entries(novosAjustes).map(([id, valor]) => [
                    `ajuste-${id}`,
                    String(valor),
                  ]),
                ),
              },
            });
          }}
        />
      )}
    </div>
  );
}
