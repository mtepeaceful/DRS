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
import { modeloDoCarro } from '../../garagem/modelos';
import { boxDaEquipe, equipesNaOrdem } from '../ao-vivo/box';
import {
  corridaNoPit,
  dentroDaVaga,
  esperaAVaga,
  noPlano,
  paradasDaCorrida,
  type ParadaNoPit,
  type PlanoDoPit,
  refazerParada,
} from '../ao-vivo/pit-lane';
import { tempoEm } from '../ao-vivo/relogio';
import { coresDosCarros } from '../cores';
import { CHUVA, DA_TELA, FOTO, ID, VOCE, circuito, linhaEm, noTracado, pista, q } from './contexto';
import { LANE, PIT_L, pitDistEm } from './tracado3d';

// ---------- a corrida de verdade: o 3D lê o mesmo quadro do 2D ----------
// Antes o 3D andava sozinho (somando a velocidade do perfil). Agora ele pega,
// a cada quadro, onde cada carro está na corrida do site: o mesmo motor
// (CorridaAoVivo e Classificacao), o mesmo relógio, o mesmo quadroDaCorrida,
// a mesma parada no box (box.ts) e o mesmo Pit Pop.

export const MODO = (
  DA_TELA?.classificacao ? 'classificacao' : FOTO ? 'corrida' : (q.get('modo') ?? 'corrida')
) as 'corrida' | 'classificacao';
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
/** O modelo 3D do seu carro (`?carro=` troca, para testes). */
export const MEU_MODELO = q.get('carro') ?? modeloDoCarro(DTO.carros[VOCE] ?? { equipe: EQUIPE });
export const EQUIPES = equipesNaOrdem(DTO.carros);
export const CORES = coresDosCarros(DTO.carros);
export const mapa = (f: number) => pista.distanciaNoTempo(f);

// As paradas de cada carro: o mesmo plano do 2D (pit-lane.ts), feito uma vez só.
const VAGAS = DTO.carros.map((c) => boxDaEquipe(EQUIPES, c.equipe));
let doPit = corridaNoPit(pista, circuito, VOLTAS);
export let PARADAS: ParadaNoPit[][] = paradasDaCorrida(doPit, VAGAS);
/** Corrida ao vivo: chegaram voltas novas no 2D? Refaz as paradas e o fim do relógio. */
export function acompanharVoltas() {
  if (!DA_TELA) return;
  const novas = DA_TELA.voltas() as VoltaDaCorrida[];
  if (novas === VOLTAS && novas.length === VOLTAS_LIDAS) return;
  VOLTAS = novas;
  VOLTAS_LIDAS = novas.length;
  doPit = corridaNoPit(pista, circuito, VOLTAS);
  PARADAS = paradasDaCorrida(doPit, VAGAS, PARADAS);
  FIM_DAS_VOLTAS = Infinity;
}
export let VOLTAS_LIDAS = VOLTAS.length;

// ---------- caminho no pit lane ----------
export const suave = (k: number) => {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
};
/** Antes da rampa o carro leva esta distância (m) da linha ideal até a borda da pista. */
const ATE_A_BORDA = 80;
/** Onde o caminho do pit lane começa e termina (m a partir da linha de chegada). */
export const PIT_DE = LANE.liga - LANE.rampa - ATE_A_BORDA;
export const PIT_ATE = LANE.desliga + LANE.rampa + ATE_A_BORDA;
/** O carro no pit lane, a `x` metros da linha: no meio da faixa, e no box mais perto das garagens. */
export function noPitLane(x: number, box: number, lado: number, fundo = 0, fila = 0) {
  const naFaixa = Math.min(suave((x - PIT_DE) / ATE_A_BORDA), suave((PIT_ATE - x) / ATE_A_BORDA));
  const trabalho = dentroDaVaga(LANE, x, box, fila);
  const faixa = PIT_L * (pitDistEm(x) + (4 + fundo) * trabalho);
  const linha = linhaEm(x) + lado;
  const p = noTracado(x, linha + (faixa - linha) * naFaixa);
  return { x: p.x, z: p.z, s: x };
}

const refeitos = new WeakMap<ParadaNoPit, PlanoDoPit>();
/** Quem usa o pit lane perto desta parada, fora os carros da mesma equipe. */
const outrosBoxes = (p: ParadaNoPit) =>
  PARADAS.flat()
    .filter((o) => o.vaga !== p.vaga && o.saida > p.entrada && o.entrada < p.saida + 60)
    .map((o) => o.plano);
/**
 * O plano da parada. `saiuEm`: a hora em que a equipe liberou no minigame
 * (Infinity enquanto trabalha); o carro espera por ela e segue dali.
 */
export function planoDe(k: number, p: ParadaNoPit, saiuEm?: number): PlanoDoPit {
  if (saiuEm === Infinity) return { ...p.plano, largou: Infinity, tDesliga: Infinity };
  // Liberou na hora de sempre: vale o plano que já espera o trânsito do pit lane.
  if (saiuEm !== undefined && Math.abs(saiuEm - p.plano.saiu) > 0.15 && !refeitos.has(p))
    refeitos.set(p, refazerParada(doPit, k, p, outrosBoxes(p), { liberado: saiuEm }));
  return refeitos.get(p) ?? p.plano;
}
const naFila = new WeakMap<ParadaNoPit, { largou: number; plano: PlanoDoPit }>();
/**
 * O plano de um colega que chega depois de você: se o minigame segura o seu carro além da hora
 * marcada (`largou`; Infinity enquanto a equipe trabalha), ele espera a vaga atrás do box.
 */
export function planoDoColega(k: number, p: ParadaNoPit, minha: ParadaNoPit, largou: number) {
  const { plano } = p;
  const depois = p.vaga === minha.vaga && plano.naLinha > minha.plano.naLinha;
  if (!depois || p.volta > minha.volta + 1 || plano.trabalho >= largou + 2) return plano;
  const { fila = 0, trabalho = 0 } = esperaAVaga(LANE, plano, largou);
  if (!fila) return plano;
  const espera = { fila: Math.max(fila, plano.fila), trabalho };
  if (largou === Infinity)
    return { ...plano, ...espera, saiu: Infinity, largou, tDesliga: Infinity, saida: Infinity };
  let feito = naFila.get(p);
  if (feito?.largou !== largou) {
    feito = { largou, plano: refazerParada(doPit, k, p, outrosBoxes(p), { espera }) };
    naFila.set(p, feito);
  }
  return feito.plano;
}
export const ondeNoPit3D = (plano: PlanoDoPit, t: number) => noPlano(LANE, plano, t);
