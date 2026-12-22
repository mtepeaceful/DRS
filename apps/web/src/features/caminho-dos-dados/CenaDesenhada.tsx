import type { ReactNode } from 'react';
import {
  CAMINHO,
  type Cena,
  COR_DO_DADO,
  FLUXOS,
  noIdioma,
  PISTA_NO_DESENHO,
  type TipoDeDado,
} from './pontos';
import styles from './CaminhoDosDados.module.css';

const LARGURA = 800;
const ALTURA = 480;

type CenaEmDesenho = Exclude<Cena, 'carro'>;

interface Posicao {
  x: number;
  y: number;
}

/** O desenho de fundo de cada cena, só para situar os pontos. */
const FUNDOS: Record<CenaEmDesenho, ReactNode> = {
  circuito: (
    <>
      <path
        d="M96 366 H560 C660 366 740 344 740 386 S690 432 600 424 C540 418 520 452 440 450 H150 C70 450 40 366 96 366Z"
        className={styles.asfalto}
      />
      <path
        d="M96 366 H560 C660 366 740 344 740 386 S690 432 600 424 C540 418 520 452 440 450 H150 C70 450 40 366 96 366Z"
        className={styles.eixoDaPista}
      />
      <path d="M192 354v24M200 354v24" className={styles.lacoNoChao} />
      <path
        d="M170 330 C200 300 210 300 250 300 H500 C540 300 552 302 590 330"
        className={styles.pitLane}
      />
      {/* O prédio dos boxes, com as garagens. */}
      <path d="M200 150h240v90H200z" className={styles.predio} />
      <path
        d="M212 186h30v54h-30zM252 186h30v54h-30zM292 186h30v54h-30zM332 186h30v54h-30zM372 186h30v54h-30z"
        className={styles.porta}
      />
      {/* A torre da direção de prova. */}
      <path d="M460 90h72v150h-72z" className={styles.predio} />
      <path d="M468 100h56v18h-56zM468 126h56v18h-56z" className={styles.janela} />
      {/* O pit wall. */}
      <path d="M340 274h104v10H340zM350 262h84v12h-84z" className={styles.predio} />
      {/* A tenda do centro técnico, com as antenas. */}
      <path d="M584 240V150l72-34 72 34v90z" className={styles.predio} />
      <path
        d="M612 128V84M700 128V84M604 92q8-14 16 0M692 92q8-14 16 0"
        className={styles.antena}
      />
      {/* Um carro na pista. */}
      <path d="M604 382h46l8-8h12v8h12v8h-78zM618 374h16l6 8h-24z" className={styles.carro} />
    </>
  ),
  fora: (
    <>
      <path
        d="M70 128c-22-40 18-70 50-52s66-10 80 18-14 38-36 32-28 26-54 22-32 0-40-20Z"
        className={styles.asfalto}
      />
      {/* Biggin Hill: o prédio com as parabólicas. */}
      <path d="M340 160h120v60H340z" className={styles.predio} />
      <path
        d="M352 176h20v14h-20zM382 176h20v14h-20zM412 176h20v14h-20z"
        className={styles.janela}
      />
      <path
        d="M356 160v-14M344 134q12 22 28 4M444 160v-14M432 134q12 22 28 4"
        className={styles.antena}
      />
      {/* A nuvem. */}
      <path
        d="M552 214c-32 0-34-40-4-42 2-32 46-38 58-12 26-10 48 14 34 34 18 2 16 20 0 20z"
        className={styles.predio}
      />
      {/* A fábrica. */}
      <path d="M130 440v-60l36 18v-18l36 18v-18l36 18v42z" className={styles.predio} />
      {/* O centro remoto: uma parede de telas. */}
      <path
        d="M352 370h96v52h-96zM400 370v52M352 396h96M390 440h20v-18h-20z"
        className={styles.predio}
      />
      {/* A TV e o celular. */}
      <path d="M590 372h104v58H590zM626 442h32v-12h-32z" className={styles.predio} />
      <rect x="708" y="384" width="28" height="54" rx="5" className={styles.predio} />
    </>
  ),
};

/** Um arco para o lado de cima (ou para a esquerda, se os pontos estão um sobre o outro). */
function curva(de: Posicao, para: Posicao, desvio: number) {
  const [x1, y1] = [(de.x / 100) * LARGURA, (de.y / 100) * ALTURA];
  const [x2, y2] = [(para.x / 100) * LARGURA, (para.y / 100) * ALTURA];
  const distancia = Math.hypot(x2 - x1, y2 - y1);
  const altura = distancia * 0.22 + desvio;
  const lado = x2 >= x1 ? 1 : -1;
  const cx = (x1 + x2) / 2 + ((y2 - y1) / distancia) * altura * lado;
  const cy = (y1 + y2) / 2 - ((x2 - x1) / distancia) * altura * lado;

  return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`;
}

interface Props {
  cena: CenaEmDesenho;
  rotulo: string;
  selecionada: string;
  tipo: TipoDeDado | null;
  aoSelecionar: (id: string) => void;
}

export function CenaDesenhada({ cena, rotulo, selecionada, tipo, aoSelecionar }: Props) {
  const pontos = CAMINHO.flatMap((ponto) => (ponto.cena === cena ? [ponto] : []));
  const posicoes = new Map<string, Posicao>([
    ['pista', PISTA_NO_DESENHO[cena]],
    ...pontos.map((ponto) => [ponto.id, ponto] as const),
  ]);

  return (
    <div className={styles.palco} role="group" aria-label={rotulo}>
      <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className={styles.desenho} aria-hidden="true">
        {FUNDOS[cena]}
        {FLUXOS[cena].map((fluxo, indice) => {
          const de = posicoes.get(fluxo.de);
          const para = posicoes.get(fluxo.para);

          return (
            de &&
            para && (
              <path
                key={`${fluxo.de}-${fluxo.para}-${fluxo.tipo}`}
                // Dois arcos entre os mesmos pontos saem separados.
                d={curva(de, para, (indice % 3) * 28)}
                className={styles.arco}
                stroke={COR_DO_DADO[fluxo.tipo]}
                data-apagado={(tipo !== null && fluxo.tipo !== tipo) || undefined}
                data-forte={
                  fluxo.de === selecionada || fluxo.para === selecionada ? true : undefined
                }
              />
            )
          );
        })}
      </svg>
      {pontos.map((ponto) => (
        <button
          key={ponto.id}
          type="button"
          className={styles.ponto}
          style={{ left: `${ponto.x}%`, top: `${ponto.y}%` }}
          aria-pressed={ponto.id === selecionada}
          data-apagado={(tipo !== null && !ponto.tipos.includes(tipo)) || undefined}
          onClick={() => aoSelecionar(ponto.id)}
        >
          <span className={styles.numero}>{CAMINHO.indexOf(ponto) + 1}</span>
          <span className={styles.nomeDoPonto}>{noIdioma(ponto).nome}</span>
        </button>
      ))}
    </div>
  );
}
