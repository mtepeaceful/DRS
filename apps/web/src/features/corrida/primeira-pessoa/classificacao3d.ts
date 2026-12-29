// 1ª pessoa: A sessão de classificação inteira, como na F1.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import { CHANCES_POR_SESSAO } from '@drs/contracts';
import { boxDaEquipe } from '../ao-vivo/box';
import { lugarDoBox } from '../ao-vivo/pit-lane';
import { COMPRIMENTO, DA_TELA, VOCE, pista, q } from './contexto';
import { DTO, EQUIPES, PIT_ATE, PIT_DE, SEMENTE, SESSAO, SESSOES, mapa, suave } from './corrida3d';
import { LANE } from './tracado3d';

// ---------- classificação: a sessão inteira, como na F1 ----------
// Todo mundo vai para a pista: sai do box no limitador, volta de saída devagar, volta
// rápida (o tempo do resultado), volta de desaceleração e box. Duas tentativas: uma no
// começo e outra no fim da sessão (a que vale é a última, a mais rápida).
export const RES = SESSOES[(SESSAO + 1) * CHANCES_POR_SESSAO - 1]!;
export const tempoQ = new Map(
  RES.tempos.map((x) => [x.carro, x.tempo ?? x.volta ?? DTO.tempoDaVolta] as const),
);
export const MELHOR_Q = Math.min(...tempoQ.values());
export const DURACAO_Q = [18, 15, 12][SESSAO]! * 60;
export const LIM_PIT = LANE.limite;
export const fracao = (x: number) => x - Math.floor(x);
/** Distância (voltas) para um "tempo de volta rápida" u (voltas): passa de 1 sem problema. */
export const distU = (u: number) => Math.floor(u) + mapa(fracao(u));
export function tempoDaDistancia(d: number) {
  let a = 0,
    b = 1;
  for (let k = 0; k < 40; k += 1) {
    const m = (a + b) / 2;
    if (mapa(m) < d) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export interface Amostras {
  h: number;
  tipo: Uint8Array; // 0 pit (saindo), 1 pista, 2 pit (entrando)
  valor: Float32Array; // pit: metros a partir da linha; pista: u
  kmh: Float32Array;
  push: number; // segundos do começo da tentativa até a volta rápida começar
  T: number;
  dur: number;
}
/** O "tempo" u de um ponto do pit lane (m a partir da linha) na volta `volta`. */
const uDoPit = (metros: number, volta: number) => {
  const d = metros / COMPRIMENTO;
  return volta + Math.floor(d) + tempoDaDistancia(fracao(d));
};
export const U_SAIDA = uDoPit(PIT_ATE, -1);
export const U_ENTRADA = uDoPit(PIT_DE, 2);
export function tentativa(T: number, garagem: number): Amostras {
  const h = 0.05;
  const media = (COMPRIMENTO / T) * 3.6;
  const vNa = (u: number) => pista.velocidadeNaVolta(fracao(distU(u)), media);
  const r1 = Math.min(0.62, (LIM_PIT * 3.6) / vNa(U_ENTRADA));
  let r0 = 0.72;
  const fator = (u: number) => {
    if (u < 0) {
      let f = r0 + (0.72 - r0) * suave(Math.min(1, (u - U_SAIDA) / 0.05));
      if (u > -0.07) f += (1 - f) * suave((u + 0.07) / 0.07);
      return f;
    }
    if (u <= 1) return 1;
    let f = 1 - 0.38 * suave(Math.min(1, (u - 1) / 0.06));
    if (u > U_ENTRADA - 0.05) f += (r1 - f) * suave(Math.min(1, (u - (U_ENTRADA - 0.05)) / 0.05));
    return f;
  };
  const tipo: number[] = [],
    valor: number[] = [],
    kmh: number[] = [];
  // Saindo do box: acelera até o limitador, anda até a linha e acelera na rampa.
  let pu = garagem,
    v = 0;
  const vSaida = (0.72 * vNa(U_SAIDA)) / 3.6;
  while (pu < PIT_ATE) {
    tipo.push(0);
    valor.push(pu);
    kmh.push(v * 3.6);
    v = Math.min(pu < LANE.desliga ? LIM_PIT : Math.max(LIM_PIT, vSaida), v + 8 * h);
    pu += v * h;
  }
  // Na pista: volta de saída, volta rápida, desaceleração.
  r0 = Math.min(0.72, (v * 3.6) / vNa(U_SAIDA));
  let u = U_SAIDA,
    push = 0;
  while (u < U_ENTRADA) {
    tipo.push(1);
    valor.push(u);
    kmh.push(vNa(u) * fator(u));
    const antes = u;
    u += (fator(u) / T) * h;
    if (antes < 0 && u >= 0) push = (tipo.length - 1 + -antes / (u - antes)) * h;
  }
  // Entrando: limitador até perto da garagem, freia e para.
  pu = PIT_DE;
  v = LIM_PIT;
  while (v > 0.05) {
    tipo.push(2);
    valor.push(Math.min(pu, garagem));
    kmh.push(v * 3.6);
    const falta = garagem - pu;
    if (falta < (v * v) / 20) v = Math.max(0, v - 10 * h);
    pu += v * h;
  }
  return {
    h,
    tipo: Uint8Array.from(tipo),
    valor: Float32Array.from(valor),
    kmh: Float32Array.from(kmh),
    push,
    T,
    dur: tipo.length * h,
  };
}
export interface Programa {
  garagem: number;
  fundo: number;
  voltas: { saida: number; a: Amostras }[];
}
export const PROGRAMA = new Map<number, Programa>();
// Dentro da tela da corrida a sessão vem pronta pela ponte: aqui só a da página própria.
if (!DA_TELA) {
  let semente = (SEMENTE * 7919 + SESSAO * 104729) >>> 0;
  const acaso = () => {
    semente = (semente * 1664525 + 1013904223) >>> 0;
    return semente / 2 ** 32;
  };
  // Ordem de saída na tentativa final: espalhada nos últimos minutos, sem fila em cima da linha.
  const ordem = RES.tempos.map((x) => x.carro).sort(() => acaso() - 0.5);
  ordem.forEach((k, i) => {
    const T = tempoQ.get(k)!;
    // Os dois carros da equipe dividem a garagem: o segundo fica mais para dentro (lado a lado).
    const equipe = DTO.carros[k]!.equipe;
    const segundo = DTO.carros.findIndex((c) => c.equipe === equipe) !== k;
    const garagem = lugarDoBox(LANE, boxDaEquipe(EQUIPES, equipe));
    const a1 = tentativa(T * (1.004 + acaso() * 0.01), garagem);
    const a2 = tentativa(T, garagem);
    // A volta rápida final acaba antes da bandeira: saem em fila, ~4 s um do outro.
    const saida2 = DURACAO_Q - 6 - a2.push - a2.T - (ordem.length - 1 - i) * 4 - acaso() * 2;
    // A primeira tentativa acaba (carro de volta no box) pelo menos 1 min antes da segunda.
    const ultimaSaida1 = saida2 - a1.dur - 60;
    const voltas = [{ saida: saida2, a: a2 }];
    if (ultimaSaida1 > 10)
      voltas.unshift({ saida: 10 + acaso() * Math.min(ultimaSaida1 - 10, DURACAO_Q * 0.3), a: a1 });
    PROGRAMA.set(k, { garagem, fundo: segundo ? 2.8 : 0, voltas });
  });
}
export type NaSessao =
  | { tipo: 'box'; garagem: number; fundo: number }
  | { tipo: 'pit'; u: number; garagem: number; fundo: number; kmh: number; saindo: boolean }
  | {
      tipo: 'pista';
      s: number;
      kmh: number;
      fase: 'saida' | 'rapida' | 'desacelerando';
      passou: number;
      T: number;
    };
/** Onde o carro k está na sessão no tempo t. */
export function naSessao(k: number, t: number): NaSessao | null {
  const pr = PROGRAMA.get(k);
  if (!pr) return null;
  for (const { saida, a } of pr.voltas) {
    const x = t - saida;
    if (x < 0 || x >= a.dur) continue;
    let i = Math.min(a.tipo.length - 3, Math.floor(x / a.h));
    // Sem misturar amostras de pit lane e de pista (são medidas diferentes).
    let w = x / a.h - i;
    let val = a.valor[i]! + (a.valor[i + 1]! - a.valor[i]!) * w;
    if (a.tipo[i + 1] !== a.tipo[i]) {
      // Na troca pit lane ↔ pista: anda pela amostra seguinte, para trás (sem parar um quadro).
      const v1 = a.valor[i + 1]!,
        v2 = a.valor[i + 2] ?? v1;
      val = v1 - (1 - w) * (v2 - v1);
      i += 1;
      w = 0;
    }
    const kmh = a.kmh[i]! + (a.kmh[i + 1]! - a.kmh[i]!) * w;
    if (a.tipo[i] !== 1)
      return {
        tipo: 'pit',
        u: val,
        garagem: pr.garagem,
        fundo: pr.fundo,
        kmh,
        saindo: a.tipo[i] === 0,
      };
    const fase = val < 0 ? 'saida' : val <= 1 ? 'rapida' : 'desacelerando';
    return { tipo: 'pista', s: distU(val) * COMPRIMENTO, kmh, fase, passou: x - a.push, T: a.T };
  }
  return { tipo: 'box', garagem: pr.garagem, fundo: pr.fundo };
}
/** Melhor volta de cada carro até o tempo t (a classificação provisória). */
export function melhoresAte(t: number) {
  const lista: { k: number; tempo: number }[] = [];
  for (const [k, pr] of PROGRAMA) {
    let melhor = Infinity;
    for (const { saida, a } of pr.voltas)
      if (t >= saida + a.push + a.T) melhor = Math.min(melhor, a.T);
    lista.push({ k, tempo: melhor });
  }
  return lista.sort((x, y) => x.tempo - y.tempo);
}
/** Compatível com o resto: progresso e km/h quando o carro está na pista. */
export function naVoltaRapida3D(k: number, t: number) {
  const r = naSessao(k, t);
  return r && r.tipo === 'pista' ? { progresso: r.s / COMPRIMENTO, kmh: r.kmh } : null;
}
export const INICIO_Q = (() => {
  const pr = PROGRAMA.get(VOCE) ?? PROGRAMA.get(0);
  const final = pr?.voltas.at(-1);
  return final ? final.saida - Number(q.get('antes') ?? '3') : 0;
})();
