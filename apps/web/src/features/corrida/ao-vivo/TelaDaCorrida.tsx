import type { FimDaCorridaDTO } from '@drs/contracts';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTextos } from '../../../shared/i18n/idioma';
import { equipePorId } from '../../montagem/catalogo';
import { coresDosCarros } from '../cores';
import { TEXTOS_DA_CORRIDA } from '../textos';
import { ClassificacaoNaTela } from './ClassificacaoNaTela';
import { CorridaAoVivoTela } from './CorridaAoVivoTela';
import type { FonteDaCorrida } from './fonte';
import type { ParadaPlanejada } from './plano';
import { Luzes } from './Luzes';
import { PreCorrida } from './PreCorrida';
import styles from './TelaDaCorrida.module.css';
import { useApelido } from '../../conta/api';

const TEXTOS = {
  pt: {
    sair: 'Sair',
    sairDica: 'Sair da corrida (ela termina no piloto automático)',
    classificacao: 'Classificação',
    luzes: 'Largada',
    verGrid: 'Ver grid inteiro (G)',
    fecharGrid: 'Só meus vizinhos (G)',
  },
  en: {
    sair: 'Leave',
    sairDica: 'Leave the race (it finishes on autopilot)',
    classificacao: 'Qualifying',
    luzes: 'Start',
    verGrid: 'See full grid (G)',
    fecharGrid: 'Only my neighbours (G)',
  },
};

type Etapa = 'classificacao' | 'luzes' | 'corrida';

interface Props {
  fonte: FonteDaCorrida;
  /** O que aparece na barra de cima: o modo e a pista (ex.: "Treino · Interlagos"). */
  titulo: string;
  nomeDaPista: string;
  aoTerminar: (fim: FimDaCorridaDTO | null, abandonou: boolean) => void;
  /** Fecha a tela da corrida e volta para as configurações. */
  aoSair: () => void;
  /** Na sala: todos veem a mesma corrida ao mesmo tempo. */
  sincronizada?: boolean;
  /** O resultado, quando a corrida acaba (aparece por cima da pista). */
  children?: ReactNode;
  /** O plano de paradas da preparação. */
  plano?: readonly ParadaPlanejada[] | undefined;
}

/**
 * A corrida em tela cheia, separada das configurações: classificação, luzes
 * da largada e a corrida, com o resultado no fim. Esc pausa; Sair volta.
 */
export function TelaDaCorrida({
  fonte,
  titulo,
  nomeDaPista,
  aoTerminar,
  aoSair,
  sincronizada = false,
  children,
  plano,
}: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  // O seu carro aparece com o seu apelido (sem conta, "Você").
  const apelido = useApelido();
  const meuNome = apelido ? `@${apelido}` : tc.voce;
  const { corrida, preparacao } = fonte;
  const [etapa, setEtapa] = useState<Etapa>(() =>
    preparacao?.classificacao ? 'classificacao' : preparacao?.luzes ? 'luzes' : 'corrida',
  );
  const raiz = useRef<HTMLDivElement | null>(null);
  const voce = corrida.voce ?? 0;

  // A página de trás não rola enquanto a corrida está aberta.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    raiz.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  const cores = useMemo(() => coresDosCarros(corrida.carros), [corrida]);
  const nome = useCallback(
    (indice?: number) => {
      const carro = corrida.carros[indice ?? -1];
      if (!carro) return '';
      if (indice === voce) return meuNome;
      if (carro.dono) return `@${carro.dono}`;
      if (carro.piloto) return carro.piloto.nome.split(' ').at(-1) ?? carro.piloto.sigla;
      return carro.id.startsWith('oficial:')
        ? (equipePorId(carro.equipe)?.nome ?? carro.equipe)
        : carro.nome;
    },
    [corrida, voce, meuNome],
  );

  const aposClassificacao = useCallback(
    () => setEtapa(preparacao?.luzes ? 'luzes' : 'corrida'),
    [preparacao],
  );
  const aposLuzes = useCallback(() => setEtapa('corrida'), []);
  const ordemDaLargada = corrida.voltasDaCorrida[0]?.ordem ?? [];
  const posicaoNoGrid = ordemDaLargada.indexOf(voce) + 1 || 1;
  const [gridInteiro, setGridInteiro] = useState(false);

  // G abre e fecha o grid inteiro na tela das luzes.
  useEffect(() => {
    if (etapa !== 'luzes') return;
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'g' && evento.key !== 'G') return;
      setGridInteiro((aberto) => !aberto);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [etapa]);

  const tela = (
    <div
      ref={raiz}
      className={styles.camada}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      tabIndex={-1}
    >
      {etapa !== 'corrida' && (
        <header className={styles.barra}>
          <button type="button" className={styles.botaoDaBarra} title={t.sairDica} onClick={aoSair}>
            ← {t.sair}
          </button>
          <p className={styles.tituloDaBarra}>
            {titulo}
            <span> · {etapa === 'classificacao' ? t.classificacao : t.luzes}</span>
          </p>
        </header>
      )}
      {etapa === 'classificacao' && preparacao && (
        <ClassificacaoNaTela
          corrida={corrida}
          preparacao={preparacao}
          nomeDaPista={nomeDaPista}
          cores={cores}
          nome={nome}
          aoTerminar={aposClassificacao}
        />
      )}
      {etapa === 'luzes' && preparacao && (
        <Luzes
          preparacao={preparacao}
          nomeDaPista={nomeDaPista}
          posicao={posicaoNoGrid}
          aoTerminar={aposLuzes}
        >
          <PreCorrida
            circuito={corrida.circuito}
            carros={corrida.carros}
            ordem={ordemDaLargada}
            voce={voce}
            rival={corrida.rival ?? null}
            cores={cores}
            nome={nome}
            gridInteiro={gridInteiro}
          />
          <button
            type="button"
            className={styles.botaoDoGrid}
            aria-pressed={gridInteiro}
            onClick={() => setGridInteiro((aberto) => !aberto)}
          >
            {gridInteiro ? t.fecharGrid : t.verGrid}
          </button>
        </Luzes>
      )}
      {etapa === 'corrida' && (
        <CorridaAoVivoTela
          corrida={corrida}
          fonte={fonte}
          nomeDaPista={nomeDaPista}
          titulo={titulo}
          aoTerminar={aoTerminar}
          aoSair={aoSair}
          sincronizada={sincronizada ? { aoSair } : undefined}
          resultado={children}
          plano={plano}
        />
      )}
    </div>
  );

  return createPortal(tela, document.body);
}
