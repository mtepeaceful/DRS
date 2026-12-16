import { z } from 'zod';

/**
 * Integridade das peças na corrida (motor das versões 18 e 19).
 *
 * Cada carro larga com 7 peças a 100%. Elas se gastam a cada volta, podem ter
 * um defeito de repente e se machucam em rodadas, toques e batidas. Peça
 * gasta tira ritmo; peça crítica pode quebrar. Motor e câmbio quebrados tiram
 * o carro da corrida; as outras fazem o carro se arrastar até o box, onde dá
 * para consertar.
 *
 * Tudo aqui é conta pura: a sorte vem de fora (da semente da corrida).
 */

export const PECAS_DO_CARRO = [
  'motor',
  'cambio',
  'ers',
  'asaDianteira',
  'asaTraseira',
  'freios',
  'suspensao',
] as const;

export type PecaDoCarro = (typeof PECAS_DO_CARRO)[number];

export type IntegridadeDasPecas = Record<PecaDoCarro, number>;

export const integridadeDasPecasSchema = z.object(
  Object.fromEntries(PECAS_DO_CARRO.map((peca) => [peca, z.number().int().min(0).max(100)])) as {
    [K in PecaDoCarro]: z.ZodNumber;
  },
);

/** Motor e câmbio não se trocam na corrida: só dá para poupar. */
export const PECAS_CRITICAS: readonly PecaDoCarro[] = ['motor', 'cambio'];

/** As peças que a equipe conserta no box. */
export const PECAS_CONSERTAVEIS: readonly PecaDoCarro[] = [
  'ers',
  'asaDianteira',
  'asaTraseira',
  'freios',
  'suspensao',
];

/** O nome curto de cada peça, para a tela e o rádio. */
export const NOMES_DAS_PECAS: Record<PecaDoCarro, string> = {
  motor: 'Motor',
  cambio: 'Câmbio',
  ers: 'Elétrica',
  asaDianteira: 'Asa diant.',
  asaTraseira: 'Asa tras.',
  freios: 'Freios',
  suspensao: 'Suspensão',
};

/** Os números da mecânica (ajustados no teste de calibragem). */
export const DESGASTE_DAS_PECAS = {
  /** % gasto por volta numa corrida de 12 voltas, carro médio, modo normal. */
  porVolta: {
    motor: 3.5,
    cambio: 2.9,
    ers: 2.8,
    asaDianteira: 1.2,
    asaTraseira: 1.0,
    freios: 3.2,
    suspensao: 2.0,
  } satisfies Record<PecaDoCarro, number>,
  /** Segundos perdidos por volta com a peça a 0% (começa a perder abaixo de 50%). */
  ritmo: {
    motor: 0.9,
    cambio: 0.6,
    ers: 0.7,
    asaDianteira: 0.7,
    asaTraseira: 0.6,
    freios: 0.6,
    suspensao: 0.6,
  } satisfies Record<PecaDoCarro, number>,
  /** Abaixo disto a peça perde ritmo. */
  gasta: 50,
  /** Abaixo disto a peça pode quebrar (e o rádio avisa). */
  critica: 25,
  /** Chance por volta (corrida de 12) de quebrar com a peça em 0%, crescendo desde os 25%. */
  quebraNaCritica: 0.4,
  /** Segundos a mais por volta com uma peça consertável quebrada (o carro se arrasta). */
  arrastando: 4,
  /** Chance de defeito por volta (corrida de 12), carro médio no modo normal. */
  defeito: 0.0065,
  /** Quanto um defeito tira: mínimo e variação. */
  perdaDoDefeito: { minimo: 25, variacao: 80 },
  /** Segundos parados para consertar 100% de peças. */
  conserto: 4,
  /** A equipe conserta sozinha o que estiver abaixo disto quando para. */
  consertaAbaixoDe: 70,
  /** Sob safety car e VSC as peças quase não gastam. */
  neutralizada: 0.3,
} as const;

/** O peso de cada peça no sorteio do defeito. */
const PESO_DO_DEFEITO: Record<PecaDoCarro, number> = {
  motor: 2,
  cambio: 2,
  ers: 2,
  asaDianteira: 0.5,
  asaTraseira: 0.5,
  freios: 1.5,
  suspensao: 1,
};

/** Todas as peças inteiras. */
export function pecasNovas(): IntegridadeDasPecas {
  return Object.fromEntries(PECAS_DO_CARRO.map((peca) => [peca, 100])) as IntegridadeDasPecas;
}

/**
 * O quanto o carro gasta peça (1 = médio): cai com a confiabilidade e com as
 * peças da garagem que tiram confiabilidade (as "evolução"). Fica entre 0,5 e 3.
 */
export function fragilidadeDasPecas(
  confiabilidade: number,
  dasPecas: number,
  /** Quanto as peças da garagem pesam (1 = tudo; o desgaste usa só uma parte). */
  pesoDaGaragem = 1,
) {
  const doCarro = Math.min(1.8, Math.max(0.6, 1 + (70 - confiabilidade) / 50));
  const daGaragem = Math.min(2.5, Math.max(0.5, Math.exp(-dasPecas / 9))) ** pesoDaGaragem;
  return Math.min(3, Math.max(0.5, doCarro * daGaragem));
}

/** Pesos do tipo de pista (reta, curva, tração, frenagem; somam 1). */
export interface PesosDaPista {
  reta: number;
  curva: number;
  tracao: number;
  frenagem: number;
}

/** O quanto o tipo de pista castiga cada peça (1 = pista equilibrada). */
export function fatorDaPista(peca: PecaDoCarro, pesos: PesosDaPista) {
  const peso =
    peca === 'motor' || peca === 'ers'
      ? pesos.reta
      : peca === 'freios'
        ? pesos.frenagem
        : peca === 'suspensao'
          ? pesos.tracao
          : peca === 'cambio'
            ? 0.25
            : pesos.curva;
  return 0.6 + 1.6 * peso;
}

/** O que o modo do motor e o clima fazem com cada peça. */
export function fatorDoModo(
  peca: PecaDoCarro,
  modo: 'economico' | 'normal' | 'ataque',
  chuva: boolean,
) {
  let fator = 1;
  if (modo === 'ataque') {
    fator = peca === 'motor' ? 1.5 : peca === 'ers' ? 1.4 : peca === 'cambio' ? 1.25 : 1;
  } else if (modo === 'economico') {
    fator = peca === 'motor' ? 0.65 : peca === 'ers' ? 0.8 : peca === 'cambio' ? 0.85 : 1;
  }
  if (chuva) fator *= peca === 'freios' ? 0.7 : peca === 'suspensao' ? 1.2 : 1;
  return fator;
}

/** Segundos perdidos na volta pelas peças gastas (e quebradas). */
export function perdaDasPecas(pecas: IntegridadeDasPecas, pesos: PesosDaPista) {
  const d = DESGASTE_DAS_PECAS;
  let perda = 0;
  for (const peca of PECAS_DO_CARRO) {
    const valor = pecas[peca];
    if (valor < d.gasta) {
      perda +=
        ((d.gasta - Math.max(0, valor)) / d.gasta) * d.ritmo[peca] * fatorDaPista(peca, pesos);
    }
    if (valor <= 0 && PECAS_CONSERTAVEIS.includes(peca)) perda += d.arrastando;
  }
  return perda;
}

/** Chance de a peça quebrar nesta volta (0 acima do nível crítico). */
export function chanceDeQuebrarAPeca(valor: number, fator: number, fragil = 1) {
  const d = DESGASTE_DAS_PECAS;
  if (valor >= d.critica) return 0;
  if (valor <= 0) return 1;
  return Math.min(1, ((d.critica - valor) / d.critica) * d.quebraNaCritica * fator * fragil);
}

/** Sorteia a peça do defeito (valor de 0 a 1). */
export function pecaDoDefeito(valor: number): PecaDoCarro {
  const total = PECAS_DO_CARRO.reduce((soma, peca) => soma + PESO_DO_DEFEITO[peca], 0);
  let alvo = valor * total;
  for (const peca of PECAS_DO_CARRO) {
    alvo -= PESO_DO_DEFEITO[peca];
    if (alvo < 0) return peca;
  }
  return 'suspensao';
}

/** A peça mais baixa entre as consertáveis (para a decisão de parar). */
export function piorConsertavel(pecas: IntegridadeDasPecas) {
  return Math.min(...PECAS_CONSERTAVEIS.map((peca) => pecas[peca]));
}

/** Segundos parados a mais para consertar (só as consertáveis). */
export function tempoDoConserto(pecas: IntegridadeDasPecas) {
  const falta = PECAS_CONSERTAVEIS.reduce((soma, peca) => soma + (100 - pecas[peca]), 0);
  return (falta / 100) * DESGASTE_DAS_PECAS.conserto;
}

/** O nível da peça para as cores da tela: ok, gasta, crítica, quebrada. */
export function estadoDaPecaNaCorrida(valor: number): 'ok' | 'gasta' | 'critica' | 'quebrada' {
  const d = DESGASTE_DAS_PECAS;
  if (valor <= 0) return 'quebrada';
  if (valor < d.critica) return 'critica';
  if (valor < d.gasta) return 'gasta';
  return 'ok';
}
