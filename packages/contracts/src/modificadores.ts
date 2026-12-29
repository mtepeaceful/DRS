import { z } from 'zod';
import {
  type AtributoDoPiloto,
  criarStats,
  type DriverStats,
  driverStatsSchema,
} from './atributos-do-piloto.js';
import {
  EFEITOS_DAS_HABILIDADES,
  type EfeitosQueMultiplicam,
  type EfeitosQueSomam,
  forcaDaHabilidade,
  HABILIDADES,
  type IdDaHabilidade,
} from './habilidades-do-piloto.js';

/**
 * O piloto resolvido: um objeto por carro com os atributos finais (base +
 * pontos + tokens) e tudo o que eles mudam. O motor da corrida e a física do
 * Worker só leem este objeto; ninguém mais faz conta de atributo.
 */

const numero = z.number().min(-20).max(20);
const NA_SOMA = [
  'ritmo',
  'pico',
  'chuva',
  'ataque',
  'defesa',
  'comeco',
  'fim',
  'naFrente',
  'atras',
  'noAtaque',
] as const satisfies readonly (keyof EfeitosQueSomam)[];
const NO_PRODUTO = [
  'desgaste',
  'desgasteNoAtaque',
  'penhasco',
  'erros',
  'errosNaChuva',
  'travada',
  'larga',
  'zebra',
  'gestao',
  'overtake',
  'curva',
  'saida',
  'freada',
  'desvio',
  'desvioNoPico',
  'foraDaLinha',
  'foraNaDisputa',
  'aquecimento',
  'perdaNaChuva',
  'bateria',
] as const satisfies readonly (keyof EfeitosQueMultiplicam)[];

export const modificadoresSchema = z.object({
  /** Os atributos finais do piloto (effectiveStats). */
  stats: driverStatsSchema,
  habilidades: z.array(z.enum(HABILIDADES)).max(3),
  soma: z.object(
    Object.fromEntries(NA_SOMA.map((id) => [id, numero])) as Record<
      (typeof NA_SOMA)[number],
      typeof numero
    >,
  ),
  vezes: z.object(
    Object.fromEntries(NO_PRODUTO.map((id) => [id, numero])) as Record<
      (typeof NO_PRODUTO)[number],
      typeof numero
    >,
  ),
});

export type ModificadoresDoPiloto = z.infer<typeof modificadoresSchema>;

export interface HabilidadeEquipada {
  id: IdDaHabilidade;
  /** O nível do token (1 a 3). */
  nivel: number;
}

/** O jeito da categoria (dificuldade.ts): multiplica por cima dos atributos. */
export interface JeitoDaIA {
  /** Pontos de ritmo a mais ou a menos. */
  ritmo: number;
  erros: number;
  desvio: number;
  gestao: number;
  overtake: number;
}

const arredondar = (valor: number) => Math.round(valor * 1000) / 1000;

/** Os efeitos dos atributos sozinhos: 50 não muda nada. */
function efeitosDosStats(stats: DriverStats): EfeitosQueSomam & EfeitosQueMultiplicam {
  const n = (id: AtributoDoPiloto) => (stats[id] - 50) / 50;
  return {
    ritmo: n('pace') * 3,
    pico: 0,
    chuva: n('wetWeather') * 2.5,
    ataque: n('overtaking') * 0.15,
    defesa: n('overtaking') * 0.1,
    comeco: 0,
    fim: 0,
    naFrente: 0,
    atras: 0,
    noAtaque: 0,
    desgaste: 1 - n('tyreManagement') * 0.12,
    desgasteNoAtaque: 1 - n('tyreManagement') * 0.05,
    penhasco: 1 - n('tyreManagement') * 0.2,
    erros: 1,
    errosNaChuva: 1 - n('wetWeather') * 0.3,
    travada: 1 - n('braking') * 0.4,
    larga: 1 - n('control') * 0.25,
    zebra: 1 - n('control') * 0.25,
    gestao: 1,
    overtake: 1,
    curva: 1 + n('pace') * 0.008,
    saida: 1 + n('pace') * 0.12,
    freada: 1 + n('braking') * 0.04,
    desvio: 1 - n('control') * 0.45,
    desvioNoPico: 1,
    foraDaLinha: 1 - n('control') * 0.3,
    foraNaDisputa: 1,
    aquecimento: 1 - n('tyreManagement') * 0.12,
    perdaNaChuva: 1 - n('wetWeather') * 0.35,
    bateria: 1,
  };
}

/** Junta atributos, tokens e o jeito da categoria no objeto que vai para a pista. */
export function resolverPiloto(
  base: DriverStats,
  equipadas: readonly HabilidadeEquipada[] = [],
  jeito?: JeitoDaIA,
): ModificadoresDoPiloto {
  // A mesma habilidade não conta duas vezes.
  const habilidades = equipadas.filter(
    ({ id }, indice) => equipadas.findIndex((outra) => outra.id === id) === indice,
  );
  const stats = criarStats((id) =>
    habilidades.reduce(
      (valor, { id: qual, nivel }) =>
        valor + (EFEITOS_DAS_HABILIDADES[qual].stats[id] ?? 0) * forcaDaHabilidade(nivel),
      base[id],
    ),
  );
  const efeitos = efeitosDosStats(stats);
  for (const { id, nivel } of habilidades) {
    const { soma = {}, tira = {} } = EFEITOS_DAS_HABILIDADES[id];
    const forca = forcaDaHabilidade(nivel);
    for (const qual of NA_SOMA) efeitos[qual] += (soma[qual] ?? 0) * forca;
    for (const qual of NO_PRODUTO) efeitos[qual] *= 1 - (tira[qual] ?? 0) * forca;
  }
  if (jeito) {
    efeitos.ritmo += jeito.ritmo;
    efeitos.erros *= jeito.erros;
    efeitos.desvio *= jeito.desvio;
    efeitos.gestao *= jeito.gestao;
    efeitos.overtake *= jeito.overtake;
  }
  const pegar = <K extends keyof typeof efeitos>(quais: readonly K[]) =>
    Object.fromEntries(quais.map((id) => [id, arredondar(efeitos[id])])) as Record<K, number>;
  return {
    stats,
    habilidades: habilidades.map(({ id }) => id),
    soma: pegar(NA_SOMA),
    vezes: pegar(NO_PRODUTO),
  };
}

/** Os pontos de ritmo que só valem na hora certa da corrida (volta 0: ainda não largou). */
export function ritmoDoMomento(
  { comeco, fim, naFrente, atras, noAtaque }: ModificadoresDoPiloto['soma'],
  momento: { volta: number; voltas: number; posicao: number; ataque: boolean },
) {
  const { volta, voltas, posicao, ataque } = momento;
  if (volta < 1) return 0;
  return (
    (volta <= 3 ? comeco : 0) +
    (volta > voltas * 0.7 ? fim : 0) +
    (posicao >= 1 && posicao <= 3 ? naFrente : 0) +
    (posicao >= 10 ? atras : 0) +
    (ataque ? noAtaque : 0)
  );
}

/** O pneu está novo ou a bateria cheia: a hora do Quali Ace. */
export function noPico(desgaste: number, bateria: number) {
  return desgaste < 0.12 || bateria > 0.95;
}
