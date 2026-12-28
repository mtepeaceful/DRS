/**
 * O motor fala "por dentro" e "por fora" sem saber para onde a curva vira. Aqui
 * isso vira um lado de verdade da pista, igual no 2D e no 3D.
 *
 * O lado devolvido é o do 3D (+ = esquerda de quem dirige). No 2D a normal
 * aponta para o outro lado: lá é só trocar o sinal.
 */
import type { PosicaoNaTela } from './relogio';

interface TracadoComCurva {
  N: number;
  curvaLisa: ArrayLike<number>;
}

/** Curvatura (1/m) a partir da qual o trecho conta como curva (raio de 220 m). */
const CURVA = 1 / 220;

const LADOS = new WeakMap<object, { proxima: Int8Array; ultima: Int8Array }>();

function ladosDe(tracado: TracadoComCurva) {
  let lados = LADOS.get(tracado);
  if (lados) return lados;
  const { N, curvaLisa } = tracado;
  const proxima = new Int8Array(N).fill(1);
  const ultima = new Int8Array(N).fill(1);
  const sinal = (i: number) => {
    const c = curvaLisa[i] ?? 0;
    return Math.abs(c) >= CURVA ? Math.sign(c) : 0;
  };
  // Duas voltas: a primeira só acha o valor que vale na emenda.
  for (let k = 0, lado = 1; k < 2 * N; k += 1) {
    lado = sinal(k % N) || lado;
    ultima[k % N] = lado;
  }
  for (let k = 2 * N - 1, lado = 1; k >= 0; k -= 1) {
    lado = sinal(k % N) || lado;
    proxima[k % N] = lado;
  }
  lados = { proxima, ultima };
  LADOS.set(tracado, lados);
  return lados;
}

const amostra = (tracado: TracadoComCurva, fracao: number) =>
  Math.floor((((fracao % 1) + 1) % 1) * tracado.N) % tracado.N;

/** O lado de dentro da curva que vem depois deste ponto (fração da distância). */
export function dentroDaProxima(tracado: TracadoComCurva, fracao: number): 1 | -1 {
  return (ladosDe(tracado).proxima[amostra(tracado, fracao)] ?? 1) < 0 ? -1 : 1;
}

/** O lado que o motor mandou: −1 a 1, com + = esquerda (0: na linha ideal). */
export function ladoDoMotor(tracado: TracadoComCurva, posicao: PosicaoNaTela) {
  if (!posicao.lado) return 0;
  // No motor "dentro" é −1 e "fora" é +1.
  return -posicao.lado * dentroDaProxima(tracado, posicao.ladoDesde ?? posicao.progresso);
}

/** Quanto o lado do motor vale sobre a linha ideal (a manobra entra e sai suave). */
export const pesoDoLado = (lado: number) => Math.min(1, Math.abs(lado) / 0.3);

/** O lado de fora da curva em que o erro acontece. */
export function foraNoDeslize(
  tracado: TracadoComCurva,
  deslize: NonNullable<PosicaoNaTela['deslize']>,
): 1 | -1 {
  const { proxima, ultima } = ladosDe(tracado);
  const i = amostra(tracado, deslize.onde);
  // Zebra, saída larga e rodada são na saída da curva que passou; o resto, na freada da que vem.
  const naSaida = deslize.tipo === 'zebra' || deslize.tipo === 'larga' || deslize.tipo === 'rodada';
  return ((naSaida ? ultima : proxima)[i] ?? 1) < 0 ? 1 : -1;
}
