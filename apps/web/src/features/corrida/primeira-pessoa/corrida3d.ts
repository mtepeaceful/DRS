// 1ª pessoa: A corrida do site (a mesma do 2D) e as paradas no pit lane em 3D.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import {
  Classificacao,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  paraLargada,
  type ResultadoDaSessao,
  type VoltaDaCorrida,
  voltasDaCorrida,
} from '@drs/contracts';
import {
  boxDaEquipe,
  equipesNaOrdem,
  MEIA_DO_PIT,
  type ParadaNaTela,
  paradaNoRelogio,
} from '../ao-vivo/box';
import { posicaoNoRelogio, tempoEm } from '../ao-vivo/relogio';
import { coresDosCarros } from '../cores';
import {
  CHUVA,
  COMPRIMENTO,
  DA_TELA,
  FOTO,
  ID,
  VOCE,
  circuito,
  linhaEm,
  meiaEm,
  noTracado,
  pista,
  q,
} from './contexto';
import { PIT_L } from './tracado3d';

// ---------- a corrida de verdade: o 3D lê o mesmo quadro do 2D ----------
// Antes o 3D andava sozinho (somando a velocidade do perfil). Agora ele pega,
// a cada quadro, onde cada carro está na corrida do site: o mesmo motor
// (CorridaAoVivo e Classificacao), o mesmo relógio, o mesmo quadroDaCorrida,
// a mesma parada no box (box.ts) e o mesmo Pit Pop.

export const MODO = (FOTO ? 'corrida' : (q.get('modo') ?? 'corrida')) as
  'corrida' | 'classificacao';
export const EQUIPE = FOTO?.corrida.carros[VOCE]?.equipe ?? q.get('equipe') ?? 'mclaren';
export const SEMENTE = Number(q.get('semente') ?? '7');
export const SESSAO = Math.max(0, Math.min(2, Number(q.get('sessao') ?? '3') - 1));
export const GRAVAR = q.get('gravar') === '1';
export const calmo =
  matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('calmo') === '1';

// ---------- o grid, a classificação e a corrida (igual a largarNoNavegador do site) ----------
export const meuCarro = carroParaCorrida(
  'voce',
  {
    versao: 1,
    nome: 'Você',
    base: { ano: 2026, equipe: EQUIPE },
    pecas: {},
    pintura: null,
    volante: null,
  },
  null,
  ESTRATEGIA_PADRAO,
)!;
export const TOTAL = FOTO?.corrida.voltas ?? voltasDaCorrida(ID);
export const CLIMA = CHUVA ? ('forte' as const) : ('seco' as const);
export const largadores = [
  paraLargada(meuCarro, CHUVA ? 'chuva' : 'medio', 'normal'),
  ...carrosOficiais(gridDeReserva(), circuito, SEMENTE, CLIMA, 1),
];
export const pedidoBase = {
  semente: SEMENTE,
  circuito,
  voltas: TOTAL,
  carros: largadores,
  clima: CLIMA,
};
export const classificacao = new Classificacao(pedidoBase);
export const SESSOES: ResultadoDaSessao[] = [];
while (!classificacao.terminou) SESSOES.push(classificacao.proximaSessao());
export const motor = new CorridaAoVivo({ ...pedidoBase, grid: classificacao.grid() });
export let VOLTAS: VoltaDaCorrida[] = FOTO ? FOTO.voltas : [motor.largada()];
if (!FOTO) while (!motor.terminou) VOLTAS.push(motor.proximaVolta());
export const DTO = FOTO
  ? FOTO.corrida
  : ({
      circuito: ID,
      voltas: TOTAL,
      tempoDaVolta: circuito.tempoDaVolta,
      carros: largadores.map((c) => carroNaTela(c, null)),
    } as Pick<CorridaAoVivoDTO, 'circuito' | 'carros' | 'voltas' | 'tempoDaVolta'>);
// Corrida de verdade (vinda do 2D): pode estar no meio; o relógio para na última volta pronta.
export let FIM_DAS_VOLTAS = FOTO
  ? (tempoEm(VOLTAS, VOCE, VOLTAS.length - 1) ?? Infinity)
  : Infinity;
export const EQUIPES = equipesNaOrdem(DTO.carros);
export const CORES = coresDosCarros(DTO.carros);
export const mapa = (f: number) => pista.distanciaNoTempo(f);

// As paradas de cada carro (uma vez só: a mesma conta do 2D, box.ts).
export const paradasDe = (): ParadaNaTela[][] =>
  DTO.carros.map((c, k) => {
    const lista: ParadaNaTela[] = [];
    for (let v = 1; v < VOLTAS.length; v += 1) {
      if (!(VOLTAS[v]?.carros[k]?.box ?? 0)) continue;
      const inicio = tempoEm(VOLTAS, k, v - 1);
      if (inicio === null) continue;
      const p = paradaNoRelogio(
        VOLTAS,
        k,
        inicio,
        circuito.tempoDaVolta,
        boxDaEquipe(EQUIPES, c.equipe),
        mapa,
      );
      if (p) lista.push(p);
    }
    return lista;
  });
export let PARADAS = paradasDe();
/** Corrida ao vivo: chegaram voltas novas no 2D? Refaz as paradas e o fim do relógio. */
export function acompanharVoltas() {
  if (!DA_TELA) return;
  const novas = DA_TELA.voltas() as VoltaDaCorrida[];
  if (novas === VOLTAS && novas.length === VOLTAS_LIDAS) return;
  VOLTAS = novas;
  VOLTAS_LIDAS = novas.length;
  PARADAS = paradasDe();
  FIM_DAS_VOLTAS = Infinity;
}
export let VOLTAS_LIDAS = VOLTAS.length;

// ---------- caminho no pit lane (o mesmo do 2D: ±MEIA_DO_PIT em volta da linha, entra e sai em rampa) ----------
// O meio do pit lane do cenário 3D (pitDist), do lado real dos boxes (PIT_L).
export const ladoDoPit = (s: number) => meiaEm(s) + 15;
export const PIT_M = MEIA_DO_PIT * 2 * COMPRIMENTO;
export const suave = (k: number) => k * k * (3 - 2 * k);
export function noPitLane(u: number, garagem: number, lado: number, fundo = 0) {
  const f = (u * 2 - 1) * MEIA_DO_PIT;
  const s = f * COMPRIMENTO;
  const parte = Math.abs(u * 2 - 1);
  const k = suave(Math.min(1, Math.max(0, (1 - parte) / 0.2)));
  // Perto do box, passa da faixa rápida para a faixa de trabalho (4 m mais perto das garagens).
  const trabalho = suave(Math.max(0, 1 - (Math.abs(u - garagem) * PIT_M) / 22));
  const desvio = PIT_L * (ladoDoPit(s) + (4 + fundo) * trabalho);
  const linha = linhaEm(s) + lado;
  const d = linha + (desvio - linha) * k;
  const p = noTracado(s, d);
  return { x: p.x, z: p.z, s };
}

/**
 * A parada em 3D: as mesmas horas do 2D (entrada, chegada ao box, saída do
 * box, volta à pista), com velocidade que não pula: freia da velocidade da
 * pista até o limitador, anda no limitador e para no box; na saída, o contrário.
 * O limitador sai da conta (o jogo encurta a perda no box para 65%).
 */
export interface PlanoDoPit {
  v0: number;
  v1: number;
  lim: number;
  entrada: number;
  saida: number;
  u0: number;
  u1: number;
  chegou: number;
  saiu: number;
}
export const planos = new WeakMap<ParadaNaTela, PlanoDoPit>();
// O carro freia antes da entrada do pit lane e acelera depois da saída, na pista:
// o caminho em 3D começa 6% antes da linha e termina 10% depois (o 2D usa ±3,5%).
export const ANTES_DO_PIT = 0.06;
export const DEPOIS_DO_PIT = 0.1;
export const uDe = (fracao: number) => (fracao / MEIA_DO_PIT + 1) / 2;
export function quandoPassa3D(k: number, alvo: number, de: number, ate: number) {
  let a = de,
    b = ate;
  for (let i = 0; i < 40; i += 1) {
    const m = (a + b) / 2;
    if (posicaoNoRelogio(VOLTAS, k, m, circuito.tempoDaVolta, mapa).progresso < alvo) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export function velocidadeNaPista(k: number, t: number) {
  const a = posicaoNoRelogio(VOLTAS, k, t - 0.05, circuito.tempoDaVolta, mapa).progresso;
  const b = posicaoNoRelogio(VOLTAS, k, t + 0.05, circuito.tempoDaVolta, mapa).progresso;
  return Math.max(10, ((b - a) * COMPRIMENTO) / 0.1);
}
/** Tempo para andar D metros: va → lim (aceleração aa), lim constante, lim → vb (ab). */
export function tempoDaFase(
  D: number,
  va: number,
  lim: number,
  vb: number,
  aa: number,
  ab: number,
) {
  const d1 = Math.abs(va * va - lim * lim) / (2 * aa);
  const d2 = Math.abs(lim * lim - vb * vb) / (2 * ab);
  const resto = D - d1 - d2;
  return (
    Math.abs(va - lim) / aa + Math.abs(lim - vb) / ab + (resto > 0 ? resto / lim : 1e3 * -resto)
  );
}
export function posNaFase(
  t: number,
  D: number,
  va: number,
  lim: number,
  vb: number,
  aa: number,
  ab: number,
) {
  const t1 = Math.abs(va - lim) / aa;
  const d1 = ((va + lim) / 2) * t1;
  const d2 = Math.abs(lim * lim - vb * vb) / (2 * ab);
  const t2 = Math.max(0, (D - d1 - d2) / lim);
  if (t < t1) {
    const a = (lim - va) / (t1 || 1);
    return { d: va * t + 0.5 * a * t * t, v: va + a * t };
  }
  if (t < t1 + t2) return { d: d1 + lim * (t - t1), v: lim };
  const t3 = Math.abs(lim - vb) / ab;
  const u = Math.min(t3, t - t1 - t2);
  const a = (vb - lim) / (t3 || 1);
  return { d: Math.min(D, d1 + lim * t2 + lim * u + 0.5 * a * u * u), v: lim + a * u };
}
export const FREIO_PIT = 4.5 * 9.81,
  PARA = 1.5 * 9.81,
  SAI = 1.1 * 9.81,
  ACELERA = 1.3 * 9.81;
/**
 * A parada em 3D, com física: freia, anda no limitador, para o tempo que o 2D
 * manda (troca + fila), sai no limitador e acelera de volta. Começa e termina
 * no mesmo lugar e na mesma hora do 2D (com a velocidade da pista), e um
 * limitador só para a parada inteira fecha a conta.
 */
export function planoDe(k: number, p: ParadaNaTela) {
  let plano = planos.get(p);
  if (!plano) {
    const base = p.volta - 1;
    const entrada = quandoPassa3D(
      k,
      base - ANTES_DO_PIT,
      p.entrada - circuito.tempoDaVolta * 0.2,
      p.entrada,
    );
    const fimDoBox = tempoEm(VOLTAS, k, base)! + (VOLTAS[p.volta]?.carros[k]?.box ?? 0);
    const saida = quandoPassa3D(
      k,
      base + DEPOIS_DO_PIT,
      fimDoBox,
      fimDoBox + circuito.tempoDaVolta * 0.4,
    );
    const u0 = uDe(-ANTES_DO_PIT),
      u1 = uDe(DEPOIS_DO_PIT);
    const v0 = velocidadeNaPista(k, entrada - 0.06);
    const v1 = velocidadeNaPista(k, saida + 0.06);
    const parado = p.saiu - p.chegou;
    const Din = (p.noPit - u0) * PIT_M,
      Dout = (u1 - p.noPit) * PIT_M;
    const total = (lim: number) =>
      tempoDaFase(Din, v0, lim, 0, FREIO_PIT, PARA) +
      parado +
      tempoDaFase(Dout, 0, lim, v1, SAI, ACELERA);
    let lo = 4,
      hi = Math.min(v0, v1);
    for (let i = 0; i < 60; i += 1) {
      const m = (lo + hi) / 2;
      if (total(m) > saida - entrada) lo = m;
      else hi = m;
    }
    const lim = (lo + hi) / 2;
    const chegou = entrada + tempoDaFase(Din, v0, lim, 0, FREIO_PIT, PARA);
    plano = { v0, v1, entrada, saida, u0, u1, lim, chegou, saiu: chegou + parado };
    planos.set(p, plano);
  }
  return plano;
}
export function ondeNoPit3D(k: number, p: ParadaNaTela, t: number, saiuEm?: number) {
  const pl = { ...planoDe(k, p) };
  // A equipe liberou em outra hora (o minigame da sua parada): a saída anda junto.
  if (saiuEm !== undefined) pl.saiu = Math.max(pl.chegou, saiuEm);
  const limitador = pl.lim * 3.6;
  if (t < pl.chegou) {
    const r = posNaFase(
      t - pl.entrada,
      (p.noPit - pl.u0) * PIT_M,
      pl.v0,
      pl.lim,
      0,
      FREIO_PIT,
      PARA,
    );
    const u = pl.u0 + r.d / PIT_M;
    return { u, kmh: r.v * 3.6, parado: false, limitador: u > 0.1 ? limitador : 0 };
  }
  if (t < pl.saiu) return { u: p.noPit, kmh: 0, parado: true, limitador: 0 };
  const r = posNaFase(t - pl.saiu, (pl.u1 - p.noPit) * PIT_M, 0, pl.lim, pl.v1, SAI, ACELERA);
  const u = p.noPit + r.d / PIT_M;
  return { u, kmh: r.v * 3.6, parado: false, limitador: u < 0.9 ? limitador : 0 };
}
