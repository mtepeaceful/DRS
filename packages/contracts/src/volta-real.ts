/**
 * A volta real de cada pista (telemetria da pole, voltas-de-referencia.ts) no
 * traçado do jogo. O desenho da pista não começa na linha de chegada de verdade
 * e não tem as curvas exatamente nos mesmos metros: o alinhamento (medido em
 * apps/web/test/alinhamento-das-voltas.test.ts) diz onde a volta do jogo começa
 * na volta real e quanto cada trecho anda para casar as curvas.
 *
 * Três frações aparecem aqui:
 * - distância no jogo: a fração do traçado do jogo (o desenho);
 * - distância real: a fração da volta real (0 = linha de chegada de verdade);
 * - tempo: a fração do tempo da volta. O motor da corrida anda nela, e a
 *   volta do jogo tem o MESMO ritmo da volta real (o tempo 0 do jogo é o
 *   instante em que o carro real passa no começo do desenho).
 */
import { ALINHAMENTO_DAS_VOLTAS } from './alinhamento-das-voltas.js';
import { PONTOS_DA_REFERENCIA, VOLTAS_DE_REFERENCIA } from './voltas-de-referencia.js';

export interface VoltaReal {
  /** Fração da distância real onde fica uma fração da distância no jogo (cresce sem voltar). */
  realNoJogo: (distanciaNoJogo: number) => number;
  /** km/h da volta real numa fração da distância real. */
  kmhEm: (distanciaReal: number) => number;
  /** Fração do tempo da volta real gasta até uma fração da distância real. */
  tempoEm: (distanciaReal: number) => number;
  /** Fração da distância real numa fração do tempo da volta real. */
  distanciaNoTempoReal: (tempo: number) => number;
  /** Onde a volta do jogo começa no tempo da volta real. */
  inicioNoTempo: number;
  /** Tempo da volta real (s) e metros. */
  volta: number;
  metros: number;
  /** O piloto estava freando? Numa fração da distância real. */
  freandoEm: (distanciaReal: number) => boolean;
  marchaEm: (distanciaReal: number) => number;
}

const VOLTAS = new Map<string, VoltaReal | null>();
const voltaDe = (x: number) => ((x % 1) + 1) % 1;

/** A volta real da pista no traçado do jogo (ou null, sem telemetria). */
export function voltaReal(id: string): VoltaReal | null {
  const guardada = VOLTAS.get(id);
  if (guardada !== undefined) return guardada;
  const ref = VOLTAS_DE_REFERENCIA[id];
  const alinhamento = ALINHAMENTO_DAS_VOLTAS[id];
  if (!ref || !alinhamento) {
    VOLTAS.set(id, null);
    return null;
  }
  const n = PONTOS_DA_REFERENCIA;
  const kmh = ref.kmh;
  const em = (i: number) => kmh[((i % n) + n) % n] ?? 0;
  // Tempo acumulado (fração) em cada ponto: trechos iguais de distância.
  const acumulado = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    const media = Math.max(10, (em(i) + em(i + 1)) / 2);
    acumulado[i + 1] = (acumulado[i] ?? 0) + 1 / media;
  }
  const total = acumulado[n] ?? 1;
  for (let i = 0; i <= n; i += 1) acumulado[i] = (acumulado[i] ?? 0) / total;

  const kmhEm = (d: number) => {
    const f = voltaDe(d) * n;
    const i = Math.floor(f);
    return em(i) + (em(i + 1) - em(i)) * (f - i);
  };
  const tempoEm = (d: number) => {
    const voltas = Math.floor(d);
    const f = (d - voltas) * n;
    const i = Math.min(n - 1, Math.floor(f));
    const a = acumulado[i] ?? 0;
    const b = acumulado[i + 1] ?? 1;
    return voltas + a + (b - a) * (f - i);
  };
  const distanciaNoTempoReal = (t: number) => {
    const voltas = Math.floor(t);
    const alvo = t - voltas;
    let a = 0;
    let b = n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if ((acumulado[m] ?? 0) <= alvo) a = m;
      else b = m;
    }
    const ta = acumulado[a] ?? 0;
    const tb = acumulado[a + 1] ?? 1;
    return voltas + (a + (alvo - ta) / (tb - ta || 1)) / n;
  };

  // Alinhamento: início (distância real) + ajustes por nó (em fração da volta), lisos.
  const { inicio, ajustes } = alinhamento;
  const k = ajustes.length;
  const ajusteEm = (d: number) => {
    const f = voltaDe(d) * k;
    const i = Math.floor(f);
    const u = f - i;
    return (ajustes[i % k] ?? 0) * (1 - u) + (ajustes[(i + 1) % k] ?? 0) * u;
  };
  const realNoJogo = (d: number) => inicio + d + ajusteEm(d) - ajusteEm(0);

  const real: VoltaReal = {
    realNoJogo,
    kmhEm,
    tempoEm,
    distanciaNoTempoReal,
    inicioNoTempo: tempoEm(inicio),
    volta: ref.volta,
    metros: ref.metros,
    freandoEm: (d) => ref.freio[Math.floor(voltaDe(d) * n)] === '1',
    marchaEm: (d) => Number(ref.marchas[Math.floor(voltaDe(d) * n)] ?? 8),
  };
  VOLTAS.set(id, real);
  return real;
}

/** Como a pista é num ponto do tempo da volta do jogo (o tempo do motor da corrida). */
export function trechoNoTempo(real: VoltaReal, tempoNoJogo: number) {
  const d = real.distanciaNoTempoReal(tempoNoJogo + real.inicioNoTempo);
  return { kmh: real.kmhEm(d), freando: real.freandoEm(d) };
}

/** Uma zona de ataque no tempo da volta do jogo: chegada, ponto de freada e fim (ápice). */
export interface ZonaDeAtaque {
  inicio: number;
  freada: number;
  fim: number;
}

export interface MapaDaVolta {
  /** Fração da velocidade máxima da volta em 400 pontos do tempo da volta do jogo. */
  ritmo: Float32Array;
  /** 1 onde o carro está freando (mesmos 400 pontos). */
  freio: Uint8Array;
  /** As freadas fortes depois das maiores retas, em ordem na volta. */
  zonas: ZonaDeAtaque[];
}

export const PONTOS_DO_MAPA = 400;
const MAPAS = new Map<string, MapaDaVolta | null>();

/**
 * O que o motor da corrida precisa da volta real: onde é reta (vácuo, Overtake),
 * onde é curva rápida (ar sujo) e as zonas de ataque, que são as freadas fortes
 * que vêm depois das maiores retas (onde se passa na F1 de verdade).
 */
export function mapaDaVolta(id: string, maximoDeZonas = 3): MapaDaVolta | null {
  const chave = `${id}:${maximoDeZonas}`;
  const guardado = MAPAS.get(chave);
  if (guardado !== undefined) return guardado;
  const real = voltaReal(id);
  const ref = VOLTAS_DE_REFERENCIA[id];
  if (!real || !ref) {
    MAPAS.set(chave, null);
    return null;
  }
  const n = PONTOS_DA_REFERENCIA;
  const maximo = Math.max(...ref.kmh);
  const ritmo = new Float32Array(PONTOS_DO_MAPA);
  const freio = new Uint8Array(PONTOS_DO_MAPA);
  for (let i = 0; i < PONTOS_DO_MAPA; i += 1) {
    const trecho = trechoNoTempo(real, i / PONTOS_DO_MAPA);
    ritmo[i] = trecho.kmh / maximo;
    freio[i] = trecho.freando ? 1 : 0;
  }
  const noJogo = (d: number) => voltaDe(real.tempoEm(d) - real.inicioNoTempo);
  const kmh = (i: number) => ref.kmh[((i % n) + n) % n] ?? 0;
  const freando = (i: number) => ref.freio[((i % n) + n) % n] === '1';
  // Cada freada: começo, ápice (menor km/h logo depois) e o tamanho da reta antes.
  const candidatas: { zona: ZonaDeAtaque; nota: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    if (!freando(i) || freando(i - 1)) continue;
    // O ápice: o primeiro mínimo depois da freada (desce até voltar a acelerar).
    let apice = i;
    while (apice < i + 25 && kmh(apice + 1) <= kmh(apice) + 2) apice += 1;
    const queda = kmh(i) - kmh(apice);
    if (queda < 70 || kmh(i) < 230) continue;
    let reta = 0;
    while (reta < n / 2 && kmh(i - reta - 1) >= kmh(i) - 45 && !freando(i - reta - 1)) reta += 1;
    const comeco = Math.max(1, Math.min(reta, 6));
    candidatas.push({
      zona: {
        inicio: noJogo((i - comeco) / n),
        freada: noJogo(i / n),
        fim: noJogo((apice + 2) / n),
      },
      nota: (reta / n) * kmh(i) * queda,
    });
  }
  // As melhores, sem uma zona dentro da outra.
  const zonas: ZonaDeAtaque[] = [];
  for (const { zona } of candidatas.sort((a, b) => b.nota - a.nota)) {
    if (zonas.length >= maximoDeZonas) break;
    const cruza = zonas.some(
      (z) =>
        dentroDaZona(z, zona.inicio) || dentroDaZona(z, zona.fim) || dentroDaZona(zona, z.freada),
    );
    if (!cruza) zonas.push(zona);
  }
  zonas.sort((a, b) => a.freada - b.freada);
  const mapa = { ritmo, freio, zonas };
  MAPAS.set(chave, mapa);
  return mapa;
}

/** Está dentro da zona (que pode atravessar a linha de chegada)? */
export function dentroDaZona(zona: ZonaDeAtaque, x: number) {
  const f = voltaDe(x);
  return zona.inicio <= zona.fim
    ? f >= zona.inicio && f < zona.fim
    : f >= zona.inicio || f < zona.fim;
}

/** O ritmo (fração da máxima) num ponto do tempo da volta do jogo. */
export function ritmoNoMapa(mapa: MapaDaVolta, x: number) {
  const f = voltaDe(x) * PONTOS_DO_MAPA;
  const i = Math.floor(f);
  const a = mapa.ritmo[i % PONTOS_DO_MAPA] ?? 1;
  const b = mapa.ritmo[(i + 1) % PONTOS_DO_MAPA] ?? 1;
  return a + (b - a) * (f - i);
}

export function freandoNoMapa(mapa: MapaDaVolta, x: number) {
  return mapa.freio[Math.floor(voltaDe(x) * PONTOS_DO_MAPA) % PONTOS_DO_MAPA] === 1;
}
