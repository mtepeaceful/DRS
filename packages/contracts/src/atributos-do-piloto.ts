import { z } from 'zod';

/**
 * Os atributos do piloto (0 a 100), paralelos às notas do carro. 50 é o piloto
 * médio: quem começa anda igual a antes. Cada nível dá pontos para distribuir,
 * e o ponto fica mais caro quanto mais alto o atributo.
 */

export const ATRIBUTOS_DO_PILOTO = [
  'pace',
  'braking',
  'control',
  'overtaking',
  'tyreManagement',
  'wetWeather',
] as const;

export type AtributoDoPiloto = (typeof ATRIBUTOS_DO_PILOTO)[number];

const valorDoAtributo = z.number().int().min(0).max(100);

export const driverStatsSchema = z.object({
  /** Ritmo: velocidade de curva e saída. */
  pace: valorDoAtributo,
  /** Frenagem: freia mais tarde e trava menos a roda. */
  braking: valorDoAtributo,
  /** Controle: segue o traçado e erra menos. */
  control: valorDoAtributo,
  /** Ultrapassagem: passa e segura melhor. */
  overtaking: valorDoAtributo,
  /** Pneus: gasta e esquenta menos. */
  tyreManagement: valorDoAtributo,
  /** Chuva: perde menos aderência no molhado. */
  wetWeather: valorDoAtributo,
});

export type DriverStats = z.infer<typeof driverStatsSchema>;

export const STATUS_INICIAL = 50;
export const STATUS_MAXIMO = 100;
export const PONTOS_POR_NIVEL = 3;

/** Monta os seis atributos, já dentro de 0 a 100 e inteiros. */
export function criarStats(valor: (atributo: AtributoDoPiloto) => number): DriverStats {
  return Object.fromEntries(
    ATRIBUTOS_DO_PILOTO.map((id) => [
      id,
      Math.round(Math.min(STATUS_MAXIMO, Math.max(0, valor(id)))),
    ]),
  ) as DriverStats;
}

export const STATS_NEUTROS: Readonly<DriverStats> = criarStats(() => STATUS_INICIAL);

/** O que a pessoa já somou em cada atributo. */
export const pontosDistribuidosSchema = z.partialRecord(
  z.enum(ATRIBUTOS_DO_PILOTO),
  z
    .number()
    .int()
    .min(0)
    .max(STATUS_MAXIMO - STATUS_INICIAL),
);

export type PontosDistribuidos = z.infer<typeof pontosDistribuidosSchema>;

export function statsDoJogador(distribuidos: PontosDistribuidos = {}): DriverStats {
  return criarStats((id) => STATUS_INICIAL + (distribuidos[id] ?? 0));
}

/** Quantos pontos custa subir 1 a partir deste valor. */
export function custoDoPonto(valor: number) {
  return Math.max(1, Math.floor((valor - STATUS_INICIAL) / 10) + 1);
}

/** Os pontos já gastos na distribuição. */
export function pontosGastos(distribuidos: PontosDistribuidos = {}) {
  let total = 0;
  for (const id of ATRIBUTOS_DO_PILOTO) {
    for (let k = 0; k < (distribuidos[id] ?? 0); k += 1) total += custoDoPonto(STATUS_INICIAL + k);
  }
  return total;
}

export function pontosDoNivel(nivel: number) {
  return PONTOS_POR_NIVEL * Math.max(0, nivel - 1);
}

export function pontosLivres(nivel: number, distribuidos: PontosDistribuidos = {}) {
  return Math.max(0, pontosDoNivel(nivel) - pontosGastos(distribuidos));
}

/**
 * Soma até `quantos` no atributo, parando no máximo ou quando os pontos acabam.
 * Null se não der para somar nem 1.
 */
export function subirAtributo(
  nivel: number,
  distribuidos: PontosDistribuidos,
  atributo: AtributoDoPiloto,
  quantos = 1,
): PontosDistribuidos | null {
  let novos: PontosDistribuidos | null = null;
  for (let vez = 0; vez < quantos; vez += 1) {
    const atual: PontosDistribuidos = novos ?? distribuidos;
    const valor = STATUS_INICIAL + (atual[atributo] ?? 0);
    if (valor >= STATUS_MAXIMO || custoDoPonto(valor) > pontosLivres(nivel, atual)) break;
    novos = { ...atual, [atributo]: valor + 1 - STATUS_INICIAL };
  }
  return novos;
}
