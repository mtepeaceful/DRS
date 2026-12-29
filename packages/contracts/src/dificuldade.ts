import { z } from 'zod';
import {
  type AtributoDoPiloto,
  criarStats,
  type DriverStats,
  STATUS_INICIAL,
} from './atributos-do-piloto.js';
import type { DivisaoDaCarreira } from './divisoes.js';
import { NOTAS_NEUTRAS, type NotasDoPiloto } from './grid-oficial.js';
import {
  type HabilidadeEquipada,
  type JeitoDaIA,
  type ModificadoresDoPiloto,
  resolverPiloto,
} from './modificadores.js';

/**
 * A força dos rivais: cada categoria tem a faixa de atributos dela e o jeito de
 * guiar (erros, traçado, bateria e Overtake). No treino a pessoa escolhe o nível.
 */

export interface NivelDaIA extends JeitoDaIA {
  /** Do pior ao melhor piloto do grid. */
  faixa: readonly [number, number];
}

export const IA_DA_CATEGORIA: Readonly<Record<DivisaoDaCarreira, NivelDaIA>> = {
  kart: { faixa: [32, 52], ritmo: 0, erros: 1.6, desvio: 1.6, gestao: 0.6, overtake: 0.6 },
  f4: { faixa: [38, 58], ritmo: 0, erros: 1.35, desvio: 1.4, gestao: 0.75, overtake: 0.75 },
  f3: { faixa: [45, 66], ritmo: 0, erros: 1.2, desvio: 1.2, gestao: 0.9, overtake: 0.85 },
  f2: { faixa: [52, 74], ritmo: 0, erros: 1.05, desvio: 1.05, gestao: 1, overtake: 0.95 },
  f1: { faixa: [58, 92], ritmo: 0, erros: 0.9, desvio: 0.9, gestao: 1.15, overtake: 1.05 },
};

/** `liga`: sem escolha, os rivais são os da categoria do carro. */
export const DIFICULDADES = ['liga', 'iniciante', 'f4-f3', 'f2', 'f1', 'lenda'] as const;
export type Dificuldade = (typeof DIFICULDADES)[number];
export const dificuldadeSchema = z.enum(DIFICULDADES);

export const IA_DO_TREINO: Readonly<Record<Exclude<Dificuldade, 'liga'>, NivelDaIA>> = {
  iniciante: {
    faixa: [20, 40],
    ritmo: -4,
    erros: 2,
    desvio: 1.8,
    gestao: 0.5,
    overtake: 0.4,
  },
  'f4-f3': { ...IA_DA_CATEGORIA.f3, faixa: [40, 62], ritmo: -1.5, erros: 1.3 },
  f2: { ...IA_DA_CATEGORIA.f2 },
  f1: { ...IA_DA_CATEGORIA.f1, ritmo: 0.5 },
  lenda: { faixa: [88, 99], ritmo: 3, erros: 0.4, desvio: 0.6, gestao: 1.4, overtake: 1.25 },
};

/** Em que degrau cada escolha fica, para comparar com a categoria do carro. */
const DEGRAU: Readonly<Record<Exclude<Dificuldade, 'liga'>, number>> = {
  iniciante: 0,
  'f4-f3': 2,
  f2: 3,
  f1: 4,
  lenda: 5,
};
const DEGRAU_DA_CATEGORIA: Readonly<Record<DivisaoDaCarreira, number>> = {
  kart: 0,
  f4: 1,
  f3: 2,
  f2: 3,
  f1: 4,
};

/** Rivais mais fáceis que os da categoria pagam metade: o fácil é para treinar. */
export function parteDaDificuldade(
  dificuldade: Dificuldade | undefined,
  divisao: DivisaoDaCarreira,
) {
  if (!dificuldade || dificuldade === 'liga') return 1;
  return DEGRAU[dificuldade] < DEGRAU_DA_CATEGORIA[divisao] ? 0.5 : 1;
}

export function nivelDaIA(divisao: DivisaoDaCarreira, dificuldade: Dificuldade = 'liga') {
  return dificuldade === 'liga' ? IA_DA_CATEGORIA[divisao] : IA_DO_TREINO[dificuldade];
}

/** O perfil próprio de um piloto: atributos a mais ou a menos e uma habilidade. */
export interface PerfilDoPiloto {
  stats?: Partial<DriverStats>;
  habilidade?: HabilidadeEquipada;
}

/** Os destaques de cada categoria (id do piloto no grid). Os outros ficam na faixa. */
export const PERFIS_DOS_PILOTOS: Readonly<Record<string, PerfilDoPiloto>> = {
  // F1
  max_verstappen: {
    stats: { pace: 8, braking: 8, control: 6, overtaking: 8 },
    habilidade: { id: 'late-braker', nivel: 2 },
  },
  hamilton: {
    stats: { tyreManagement: 10, wetWeather: 8, overtaking: 4 },
    habilidade: { id: 'tyre-whisperer', nivel: 1 },
  },
  leclerc: { stats: { pace: 7, control: 2 }, habilidade: { id: 'quali-ace', nivel: 1 } },
  alonso: {
    stats: { overtaking: 8, control: 6, tyreManagement: 5 },
    habilidade: { id: 'iron-defense', nivel: 2 },
  },
  norris: { stats: { pace: 6, tyreManagement: 4 } },
  piastri: { stats: { pace: 4, control: 6 } },
  russell: { stats: { pace: 5, braking: 4 } },
  // F2
  f2_rafael_camara: { stats: { pace: 6 }, habilidade: { id: 'quali-ace', nivel: 1 } },
  f2_alex_dunne: { stats: { overtaking: 6 }, habilidade: { id: 'late-braker', nivel: 1 } },
  // F3
  f3_freddie_slater: { stats: { pace: 5 }, habilidade: { id: 'late-braker', nivel: 1 } },
  f3_ugo_ugochukwu: { stats: { control: 5 }, habilidade: { id: 'iron-defense', nivel: 1 } },
  // F4
  f4_pedro_lins: { stats: { pace: 4 }, habilidade: { id: 'quali-ace', nivel: 1 } },
};

/** Um número de 0 a 1 que é sempre o mesmo para o mesmo texto. */
function sorteDoTexto(texto: string) {
  let estado = 0x811c9dc5;
  for (const letra of texto) estado = Math.imul(estado ^ (letra.codePointAt(0) ?? 0), 0x01000193);
  estado = Math.imul(estado ^ (estado >>> 15), 0x85ebca6b);
  return ((estado ^ (estado >>> 13)) >>> 0) / 0x1_0000_0000;
}

/**
 * Os atributos do piloto dentro da faixa: as notas da temporada (ou as do bot)
 * dizem o lugar dele nela, e o que elas não medem sai do nome, sempre igual.
 */
function statsNaFaixa(
  id: string,
  notas: NotasDoPiloto,
  divisao: DivisaoDaCarreira,
  [minimo, maximo]: NivelDaIA['faixa'],
): DriverStats {
  // As notas da F1 vão de uns 20 a 80; as dos bots da base, de 40 a 62.
  const [pior, melhor] = divisao === 'f1' ? [20, 80] : [40, 62];
  const lugar = (nota: number) =>
    Math.min(1, Math.max(0, (nota - pior) / Math.max(1, melhor - pior)));
  const meio = (nota: number, qual: string) => (lugar(nota) + sorteDoTexto(`${id}:${qual}`)) / 2;
  const onde: Record<AtributoDoPiloto, number> = {
    pace: lugar(notas.ritmo),
    braking: meio(notas.ataque, 'braking'),
    control: lugar(notas.consistencia),
    overtaking: lugar(notas.ataque),
    tyreManagement: meio(notas.pneus, 'tyreManagement'),
    wetWeather: meio(notas.consistencia, 'wetWeather'),
  };
  return criarStats((atributo) => minimo + (maximo - minimo) * onde[atributo]);
}

/** O piloto do computador pronto para a pista. */
export function resolverRival(
  piloto: { id: string; notas: NotasDoPiloto } | undefined,
  divisao: DivisaoDaCarreira,
  dificuldade: Dificuldade = 'liga',
): ModificadoresDoPiloto {
  const nivel = nivelDaIA(divisao, dificuldade);
  const { id, notas } = piloto ?? { id: '', notas: NOTAS_NEUTRAS };
  const perfil = PERFIS_DOS_PILOTOS[id];
  const daFaixa = statsNaFaixa(id, notas, divisao, nivel.faixa);
  const stats = criarStats((atributo) => daFaixa[atributo] + (perfil?.stats?.[atributo] ?? 0));
  return resolverPiloto(stats, perfil?.habilidade ? [perfil.habilidade] : [], nivel);
}

/** A média dos atributos, para mostrar numa nota só. */
export function notaDoPiloto(stats: DriverStats) {
  const valores = Object.values(stats);
  return Math.round(
    valores.reduce((soma, valor) => soma + valor, 0) / valores.length || STATUS_INICIAL,
  );
}
