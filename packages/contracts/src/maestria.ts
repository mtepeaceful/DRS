import { z } from 'zod';
import { CIRCUITOS_DA_CORRIDA, type CircuitoDaCorrida } from './corrida.js';
import { chaveDaPeca, pecaGratis } from './economia.js';
import {
  type Atributo,
  type IdDaCategoria,
  type Montagem,
  REGRAS_DAS_CATEGORIAS,
  regraDaPeca,
} from './garagem.js';
import { pecaCombinaComAPista } from './oficina.js';
import { barraDaMaestria, nivelDaMaestria } from './raridade.js';

/**
 * O que a maestria das peças rende na pista. As voltas já contam na Oficina
 * (oficina.maestria, ×2 quando a peça combina com a pista); aqui cada nível
 * acima do 1 soma no atributo forte da peça, e o dobro nas pistas que pedem
 * esse atributo (asa de arrasto em Monza, carga em Mônaco). Quem corre muito
 * fica mais rápido sem gastar créditos.
 */

/** Pontos no atributo forte por nível acima do 1 (o dobro na pista que combina). */
export const GANHO_POR_NIVEL = 0.6;

/** O atributo forte de uma peça (o maior efeito positivo), ou null. */
export function atributoForte(categoria: string, peca: string): Atributo | null {
  const regra = REGRAS_DAS_CATEGORIAS.find((item) => item.id === categoria);
  const efeito = regra?.pecas.find((item) => item.id === peca)?.efeito ?? {};
  const melhor = Object.entries(efeito)
    .filter(([, valor]) => (valor ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
  return (melhor?.[0] as Atributo | undefined) ?? null;
}

/** As pistas em que a peça combina (as mesmas que dobram as voltas na Oficina). */
export function pistasQueCombinam(categoria: IdDaCategoria, peca: string) {
  const regra = REGRAS_DAS_CATEGORIAS.find((item) => item.id === categoria)?.pecas.find(
    (item) => item.id === peca,
  );
  if (!regra) return [];
  return CIRCUITOS_DA_CORRIDA.filter((circuito) => pecaCombinaComAPista(regra, circuito.pesos)).map(
    (circuito) => circuito.id,
  );
}

/** As peças pagas da montagem (as que têm maestria). */
export function pecasComMaestria(montagem: Partial<Montagem>) {
  return REGRAS_DAS_CATEGORIAS.flatMap(({ id }) => {
    if (!montagem[id]) return [];
    const peca = regraDaPeca(montagem as Montagem, id);
    return pecaGratis(peca) || !atributoForte(id, peca.id)
      ? []
      : [{ categoria: id, peca: peca.id }];
  });
}

/** Quanto a maestria soma em cada atributo do carro nesta pista. */
export function bonusDaMaestria(
  montagem: Partial<Montagem>,
  voltas: Readonly<Record<string, number>>,
  circuito: Pick<CircuitoDaCorrida, 'pesos'>,
) {
  const bonus: Partial<Record<Atributo, number>> = {};
  for (const { categoria, peca } of pecasComMaestria(montagem)) {
    const atributo = atributoForte(categoria, peca);
    const regra = REGRAS_DAS_CATEGORIAS.find((item) => item.id === categoria)?.pecas.find(
      (item) => item.id === peca,
    );
    if (!atributo || !regra) continue;
    const nivel = nivelDaMaestria(voltas[chaveDaPeca(categoria, peca)] ?? 0);
    if (nivel <= 1) continue;
    const vezes = pecaCombinaComAPista(regra, circuito.pesos) ? 2 : 1;
    bonus[atributo] = (bonus[atributo] ?? 0) + (nivel - 1) * GANHO_POR_NIVEL * vezes;
  }
  return bonus;
}

/** Soma o bônus nos atributos (em décimos). */
export function comMaestria(
  atributos: Readonly<Partial<Record<Atributo, number>>>,
  bonus: Partial<Record<Atributo, number>>,
) {
  const novo = { ...atributos };
  for (const [atributo, valor] of Object.entries(bonus) as [Atributo, number][]) {
    novo[atributo] = Math.round(((novo[atributo] ?? 0) + valor) * 10) / 10;
  }
  return novo;
}

export const maestriaDaPecaSchema = z.object({
  categoria: z.string(),
  peca: z.string(),
  atributo: z.string(),
  nivel: z.number().int(),
  voltas: z.number().int(),
  /** Voltas que faltam para o próximo nível (null no máximo). */
  faltam: z.number().int().nullable(),
  /** As pistas em que a peça combina (o ganho dobra). */
  pistas: z.array(z.string()),
  /** Pontos que a maestria soma no atributo forte (nas pistas que combinam). */
  pontos: z.number(),
  /** Segundos por volta que a maestria tira agora numa pista que combina (medido no motor). */
  ganho: z.number(),
});

export type MaestriaDaPecaDTO = z.infer<typeof maestriaDaPecaSchema>;

/** A barra de uma peça para a tela (sem o ganho medido, que é da API). */
export function maestriaDaPeca(categoria: IdDaCategoria, peca: string, voltas: number) {
  const barra = barraDaMaestria(voltas);
  return {
    categoria,
    peca,
    atributo: atributoForte(categoria, peca) ?? 'reta',
    nivel: barra.nivel,
    voltas,
    faltam: barra.faltam,
    pistas: pistasQueCombinam(categoria, peca),
    pontos: Math.max(0, barra.nivel - 1) * GANHO_POR_NIVEL * 2,
  };
}
