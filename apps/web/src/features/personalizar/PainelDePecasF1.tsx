import {
  atributosComEvolucoes,
  chaveDaPeca,
  CLASSES_DAS_PECAS,
  ehCarroDeBau,
  type CarroMontadoDTO,
  type CategoriaDasPecas,
  type IdDaCategoria,
  montagemDoEstilo,
  pecaGratis,
  oficinaDe,
  raridadeDaPeca,
  ESTILOS_DE_ACERTO,
  type EstiloDeAcerto,
} from '@drs/contracts';
import { useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import {
  atributos,
  categoria,
  disponibilidade,
  type EquipeDaGaragem,
  type Montagem,
  notaGeral,
  textoDaPeca,
} from '../montagem/catalogo';
import { ProvaDaPeca } from '../montagem/FichaDaPeca';
import { useCarteira } from '../montagem/loja';
import { LojaDaPeca } from '../montagem/LojaDaPeca';
import {
  atributosDaCarta,
  fotoDaPeca,
  nomeDaCategoria,
  nomeDoAtributo,
  NOMES_DAS_CLASSES,
} from '../oficina/cartas';
import { mudancas, type NumerosDoCarro } from '../oficina/carro-da-garagem';
import { enderecoDoLado } from '../garagem/arquivos';
import { carroDaEquipe, modeloDoCarro } from '../garagem/modelos';
import { veiculoDoCarro } from './carro-da-vez';
import type { AcaoNoVisual } from './edicao';
import { Carta, FilaDeItens } from './FilaDeItens';
import styles from './Personalizar.module.css';

/** O que não é peça de coleção: o pneu e os ajustes finos. */
const AJUSTES = ['pneus', 'altura', 'balanco-de-freio', 'diferencial'] as const;

const TEXTOS = {
  pt: {
    classes: 'Partes do carro',
    ajustes: 'Ajustes',
    nota: 'Nota',
    naoTem: 'Não tem',
    equipada: '✓ No carro',
    usar: 'Tocar para usar',
    atalhos: 'Montar sozinho',
    estilos: {
      nota: 'Melhor nota',
      equilibrado: 'Equilibrado',
      reta: 'Pista rápida',
      curvas: 'Pista travada',
      confiavel: 'À prova de quebra',
    } as Record<EstiloDeAcerto, string>,
  },
  en: {
    classes: 'Car parts',
    ajustes: 'Tuning',
    nota: 'Rating',
    naoTem: 'Not yours yet',
    equipada: '✓ On the car',
    usar: 'Tap to use',
    atalhos: 'Build it for me',
    estilos: {
      nota: 'Best rating',
      equilibrado: 'Balanced',
      reta: 'Fast track',
      curvas: 'Twisty track',
      confiavel: 'Bulletproof',
    } as Record<EstiloDeAcerto, string>,
  },
};

const GRUPOS = [...CLASSES_DAS_PECAS, { id: 'ajustes', categorias: AJUSTES }] as const;

interface Props {
  carro: CarroMontadoDTO;
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  godMode: boolean;
  /** Os números postos à mão no god mode. */
  ajustes: Parameters<typeof atributos>[3];
  daVez: IdDaCategoria;
  aoEscolher: (categoria: IdDaCategoria) => void;
  despachar: (acao: AcaoNoVisual) => void;
}

/** As peças de desempenho do carro: um toque põe, e a nota muda na hora. */
export function PainelDePecasF1({
  carro,
  equipe,
  montagem,
  godMode,
  ajustes,
  daVez,
  aoEscolher,
  despachar,
}: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const carteira = useCarteira();
  const [olhando, setOlhando] = useState<string | null>(null);
  const livre = godMode || carro.godMode === true || ehCarroDeBau(carro.carro);
  const inventario = carteira && !godMode ? carteira.inventario : null;
  const grupo = GRUPOS.find(({ categorias }) => (categorias as readonly string[]).includes(daVez));
  const numeros = (com: Montagem): NumerosDoCarro => {
    const valores = atributosComEvolucoes(
      atributos(equipe, com, godMode || carro.godMode === true, ajustes),
      com,
      inventario,
    );
    return { ...valores, nota: notaGeral(valores) };
  };
  const atuais = numeros(montagem);
  const tem = (id: IdDaCategoria, peca: Parameters<typeof pecaGratis>[0]) =>
    !inventario || pecaGratis(peca) || inventario.pecas[chaveDaPeca(id, peca.id)] !== undefined;
  const raridadeNaMao = (id: IdDaCategoria, peca: Parameters<typeof pecaGratis>[0]) =>
    raridadeDaPeca(oficinaDe(inventario), chaveDaPeca(id, peca.id));
  const equipar = (id: IdDaCategoria, peca: string) =>
    despachar({ tipo: 'equipar', pecas: { ...carro.pecas, [id]: peca } });
  // Sem toque ainda, a ficha é a da peça que está no carro.
  const vista =
    categoria(daVez).pecas.find((peca) => peca.id === olhando) ??
    categoria(daVez).pecas.find((peca) => peca.id === montagem[daVez]) ??
    null;
  const ganhos = vista ? mudancas(atuais, numeros({ ...montagem, [daVez]: vista.id })) : [];

  return (
    <>
      <div className={styles.doPiloto} role="group" aria-label={t.classes}>
        <span className={styles.notaDoCarro}>
          {t.nota} <b>{atuais.nota}</b>
        </span>
        {GRUPOS.map(({ id, categorias }) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            aria-pressed={grupo?.id === id}
            onClick={() => aoEscolher(categorias[0])}
          >
            {id === 'ajustes' ? t.ajustes : NOMES_DAS_CLASSES[idioma][id]}
          </button>
        ))}
      </div>
      <div className={styles.doPiloto} role="group" aria-label={t.atalhos}>
        {grupo &&
          grupo.categorias.length > 1 &&
          grupo.categorias.map((id) => (
            <button
              key={id}
              type="button"
              className={styles.chip}
              aria-pressed={daVez === id}
              onClick={() => aoEscolher(id)}
            >
              {nomeDaCategoria(id as CategoriaDasPecas, idioma) ?? categoria(id).nome}
            </button>
          ))}
        <select
          className={styles.chip}
          aria-label={t.atalhos}
          value=""
          onChange={(evento) =>
            despachar({
              tipo: 'equipar',
              pecas: {
                ...carro.pecas,
                ...montagemDoEstilo(equipe, evento.target.value as EstiloDeAcerto, livre),
              },
            })
          }
        >
          <option value="">{t.atalhos}</option>
          {ESTILOS_DE_ACERTO.map((estilo) => (
            <option key={estilo} value={estilo}>
              {t.estilos[estilo]}
            </option>
          ))}
        </select>
      </div>
      <FilaDeItens rotulo={categoria(daVez).nome}>
        {categoria(daVez).pecas.map((peca) => {
          const situacao = livre
            ? ({ liberada: true } as const)
            : disponibilidade(equipe, peca, idioma);
          const noCarro = montagem[daVez] === peca.id;
          return (
            <Carta
              key={peca.id}
              nome={textoDaPeca(daVez, peca, idioma).nome}
              detalhe={
                !situacao.liberada
                  ? situacao.motivo
                  : noCarro
                    ? t.equipada
                    : tem(daVez, peca)
                      ? t.usar
                      : t.naoTem
              }
              selo={raridadeNaMao(daVez, peca)}
              atributos={atributosDaCarta(peca, idioma, raridadeNaMao(daVez, peca))}
              trancada={!situacao.liberada || !tem(daVez, peca)}
              cadeado={t.naoTem}
              ativa={noCarro}
              aoTocar={() => {
                setOlhando(peca.id);
                if (situacao.liberada && tem(daVez, peca)) equipar(daVez, peca.id);
              }}
            >
              <img
                className={styles.desenho}
                src={
                  // O carro de baú mostra ele mesmo, não o carro da equipe de base.
                  ehCarroDeBau(carro.carro)
                    ? enderecoDoLado(
                        modeloDoCarro({ equipe: equipe.id, veiculo: veiculoDoCarro(carro) }),
                      )
                    : fotoDaPeca(carroDaEquipe(equipe.id), `${daVez}:${peca.id}`)
                }
                alt=""
                loading="lazy"
              />
            </Carta>
          );
        })}
      </FilaDeItens>
      {vista && (
        <div className={styles.daPeca}>
          <span>
            <b>{textoDaPeca(daVez, vista, idioma).nome}</b>{' '}
            {textoDaPeca(daVez, vista, idioma).descricao}
          </span>
          {ganhos.map(({ id, valor }) => (
            <span key={id} data-ganho={valor > 0 || undefined}>
              {valor > 0 ? `+${valor}` : valor} {nomeDoAtributo(id, idioma)}
            </span>
          ))}
          <ProvaDaPeca categoria={daVez} peca={vista.id} />
          {!godMode && (livre || disponibilidade(equipe, vista).liberada) && (
            <LojaDaPeca
              categoria={daVez}
              peca={vista}
              nome={textoDaPeca(daVez, vista, idioma).nome}
              carteira={carteira}
            />
          )}
        </div>
      )}
    </>
  );
}
