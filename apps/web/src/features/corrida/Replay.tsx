import { ordemNaVolta, type ResultadoDaCorrida } from '@drs/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { preferePoucoMovimento } from '../garagem/suporte';
import { pistaDoCircuito } from './pista';
import { TEXTOS_DA_CORRIDA } from './textos';
import styles from './Corrida.module.css';

/** Quanto dura o replay inteiro na velocidade 1×, em segundos. */
const DURACAO = 40;
const VELOCIDADES = [1, 2, 4] as const;

const TEXTOS = {
  pt: {
    mapa: (pista: string) => `Mapa de ${pista} com os carros na pista`,
    pausar: 'Pausar',
    continuar: 'Continuar',
    assistir: 'Assistir de novo',
    fim: 'Pular para o fim',
    velocidade: 'Velocidade',
    posicoes: 'Posições',
    lider: 'Líder',
    abandonou: 'Abandonou',
    momentos: 'Momentos da corrida',
  },
  en: {
    mapa: (pista: string) => `Map of ${pista} with the cars on track`,
    pausar: 'Pause',
    continuar: 'Resume',
    assistir: 'Watch again',
    fim: 'Skip to the end',
    velocidade: 'Speed',
    posicoes: 'Positions',
    lider: 'Leader',
    abandonou: 'Retired',
    momentos: 'Race moments',
  },
};

export interface CarroDoReplay {
  nome: string;
  cor: string;
  /** Destaca o carro da pessoa. */
  seu: boolean;
}

interface Props {
  resultado: ResultadoDaCorrida;
  nomeDaPista: string;
  carros: readonly CarroDoReplay[];
  /** Chamado quando o replay chega ao fim. */
  aoTerminar?: () => void;
}

/** Em que volta e em que parte dela cada carro está num instante da corrida. */
function posicaoNaPista(linha: readonly (number | null)[], instante: number) {
  const largada = linha[0] ?? 0;

  if (instante <= largada) {
    return { volta: 0, fracao: -largada / 400, ativo: true };
  }

  for (let volta = 1; volta < linha.length; volta += 1) {
    const fim = linha[volta];
    const inicio = linha[volta - 1] ?? 0;

    if (fim === null || fim === undefined) {
      return { volta: volta - 1, fracao: 0.02, ativo: false };
    }
    if (instante < fim) {
      return { volta: volta - 1, fracao: (instante - inicio) / (fim - inicio), ativo: true };
    }
  }

  return { volta: linha.length - 1, fracao: 0, ativo: true };
}

/** O replay em 2D: a pista, os carros andando, as posições e os momentos da corrida. */
export function Replay({ resultado, nomeDaPista, carros, aoTerminar }: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const pista = pistaDoCircuito(resultado.circuito);
  const fimDaCorrida = useMemo(
    () =>
      Math.max(
        ...resultado.tempos.map((linha) =>
          Math.max(...linha.filter((valor): valor is number => valor !== null)),
        ),
      ),
    [resultado],
  );
  const [instante, setInstante] = useState(() => (preferePoucoMovimento() ? fimDaCorrida : 0));
  const [tocando, setTocando] = useState(() => !preferePoucoMovimento());
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);
  const terminou = instante >= fimDaCorrida;
  const avisado = useRef(false);

  useEffect(() => {
    if (!tocando || terminou) return;

    let anterior = performance.now();
    const passo = (fimDaCorrida / DURACAO) * velocidade;
    const relogio = window.setInterval(() => {
      const agora = performance.now();
      const segundos = (agora - anterior) / 1000;
      anterior = agora;
      setInstante((atual) => Math.min(fimDaCorrida, atual + segundos * passo));
    }, 50);

    return () => window.clearInterval(relogio);
  }, [tocando, terminou, fimDaCorrida, velocidade]);

  useEffect(() => {
    if (terminou && !avisado.current) {
      avisado.current = true;
      aoTerminar?.();
    }
  }, [terminou, aoTerminar]);

  const posicoes = resultado.tempos.map((linha) => posicaoNaPista(linha, instante));
  const voltaDoLider = Math.max(...posicoes.map((posicao) => posicao.volta));
  const voltaMostrada = terminou ? resultado.voltas : voltaDoLider;
  const ordem = terminou ? resultado.ordem : ordemNaVolta(resultado.tempos, voltaDoLider);
  const nome = (indice?: number) => carros[indice ?? -1]?.nome ?? '';
  const momentos = resultado.eventos
    .filter(
      (evento) =>
        evento.volta <= voltaMostrada && (terminou || evento.tipo !== 'volta-mais-rapida'),
    )
    .slice(-6)
    .reverse();
  const tempoNaVolta = (indice: number) => resultado.tempos[indice]?.[voltaMostrada] ?? null;
  const tempoDoLider = tempoNaVolta(ordem[0] ?? 0);

  return (
    <div className={styles.replay}>
      <div className={styles.mapa}>
        {pista && (
          <svg viewBox="-40 -40 1080 1080" role="img" aria-label={t.mapa(nomeDaPista)}>
            <polygon points={pista.desenho} className={styles.asfalto} />
            <polygon points={pista.desenho} className={styles.linhaDaPista} />
            <circle
              cx={pista.pontos[0]?.[0]}
              cy={pista.pontos[0]?.[1]}
              r={14}
              className={styles.linhaDeChegada}
            />
            {posicoes.map((posicao, indice) => {
              const [x, y] = pista.pontoEm(posicao.fracao);
              const carro = carros[indice];
              return (
                <g key={indice} opacity={posicao.ativo ? 1 : 0.35}>
                  <circle
                    cx={x}
                    cy={y}
                    r={carro?.seu ? 24 : 20}
                    fill={carro?.cor}
                    className={carro?.seu ? styles.seuCarro : styles.carro}
                  />
                </g>
              );
            })}
          </svg>
        )}
        <p className={styles.volta} aria-live="off">
          {voltaMostrada === 0 ? tc.largada : tc.volta(voltaMostrada, resultado.voltas)}
          {resultado.chuva !== null && voltaMostrada >= resultado.chuva && ' · 🌧'}
        </p>
      </div>

      <div className={styles.painelDoReplay}>
        <h3 className={styles.subtitulo}>{t.posicoes}</h3>
        <ol className={styles.posicoes}>
          {ordem.map((indice) => {
            const carro = carros[indice];
            const tempo = tempoNaVolta(indice);
            const abandonou = resultado.abandonos.includes(indice) && tempo === null;
            const diferenca =
              tempo !== null && tempoDoLider !== null && indice !== ordem[0]
                ? `+${(tempo - tempoDoLider).toFixed(1)} s`
                : null;
            return (
              <li key={indice} className={carro?.seu ? styles.posicaoSua : styles.posicao}>
                <span
                  className={styles.amostra}
                  style={{ background: carro?.cor }}
                  aria-hidden="true"
                />
                <span className={styles.nomeNaPosicao}>{carro?.nome}</span>
                <span className={styles.diferenca}>
                  {abandonou ? t.abandonou : indice === ordem[0] ? t.lider : diferenca}
                </span>
              </li>
            );
          })}
        </ol>

        <h3 className={styles.subtitulo}>{t.momentos}</h3>
        <ul className={styles.momentos}>
          {momentos.map((evento, indice) => (
            <li key={`${evento.volta}-${evento.tipo}-${indice}`}>
              <span className={styles.voltaDoMomento}>
                {evento.volta === 0 ? tc.largada : `V${evento.volta}`}
              </span>
              {tc.evento(evento, nome)}
            </li>
          ))}
        </ul>

        <div className={styles.controlesDoReplay}>
          {terminou ? (
            <button
              type="button"
              className={botao.secundario}
              onClick={() => {
                setInstante(0);
                setTocando(true);
              }}
            >
              {t.assistir}
            </button>
          ) : (
            <>
              <button
                type="button"
                className={botao.secundario}
                onClick={() => setTocando((ativo) => !ativo)}
              >
                {tocando ? t.pausar : t.continuar}
              </button>
              <button
                type="button"
                className={botao.secundario}
                onClick={() => setInstante(fimDaCorrida)}
              >
                {t.fim}
              </button>
            </>
          )}
          <div className={styles.velocidades} role="group" aria-label={t.velocidade}>
            {VELOCIDADES.map((valor) => (
              <button
                key={valor}
                type="button"
                className={valor === velocidade ? styles.velocidadeAtiva : styles.velocidade}
                aria-pressed={valor === velocidade}
                onClick={() => setVelocidade(valor)}
              >
                {valor}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
