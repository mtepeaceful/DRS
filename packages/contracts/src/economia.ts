import { z } from 'zod';
import {
  type Atributo,
  ATRIBUTOS_DO_CARRO,
  type CarroMontadoDTO,
  comRetornoDecrescente,
  fichaDoCarro,
  type IdDaCategoria,
  type Montagem,
  notaGeral,
  orcamento,
  REGRAS_DAS_CATEGORIAS,
  type RegraDaPeca,
  regraDaCategoria,
  regraDaPeca,
  semRetornoDecrescente,
} from './garagem.js';
import { conjuntosDaMontagem } from './conjuntos.js';
import { diarioSchema } from './diario.js';
import { bonusDaRaridade, DADOS_DA_RARIDADE, oficinaSchema, raridadeEmUso } from './raridade.js';
import { estadoDoPilotoSchema } from './tokens.js';

/**
 * A economia da garagem: Créditos DRS (CR), fictícios e nunca vendidos por
 * dinheiro. A pessoa compra peças com os créditos que ganha correndo, guarda
 * no inventário (vale para todos os carros dela) e evolui as que já tem.
 */

/**
 * Economia recalibrada (T10, 17/12/2026), medida em `projecaoDaEconomia`:
 * a 1ª peça boa sai no 1º dia, a melhor montagem em ~1 semana e todas as
 * peças dela no nível 5 em ~1 a 2 meses, jogando ~6 corridas por dia.
 */
export const CREDITOS_INICIAIS = 800;

/** Liberar outra equipe como base de carro, depois das bases grátis. */
export const PRECO_DE_OUTRA_BASE = 1000;

/** As duas primeiras bases são grátis (eram uma por vaga quando a garagem tinha 2). */
export const BASES_GRATIS = 2;

export const NIVEL_MAXIMO_DA_PECA = 5;

/** Cartas da peça que cada nível de maestria pede (além dos créditos). */
export const CARTAS_DA_MAESTRIA: Record<number, number> = { 2: 5, 3: 10, 4: 20, 5: 40 };

/** Um fragmento não é carta, mas tantos deles valem uma carta de qualquer peça. */
export const FRAGMENTOS_POR_CARTA = 10;

/** Quanto custa levar a peça a cada nível (o 1 vem com a compra). */
export const CUSTO_DA_EVOLUCAO: Record<number, number> = { 2: 250, 3: 500, 4: 850, 5: 1400 };

/** A venda devolve esta parte do que a peça custou (compra + evoluções). */
export const PARTE_DA_VENDA = 0.5;

/** A chave da peça no inventário: categoria e peça. */
export function chaveDaPeca(categoria: IdDaCategoria, peca: string) {
  return `${categoria}:${peca}`;
}

/** Peças sem custo no teto (pneus, acerto e as padrão) são de todo mundo, sem compra. */
export function pecaGratis(peca: RegraDaPeca) {
  return peca.custo === 0;
}

/** preço = 200 × custo no teto (US$ mi) + 100 × nível da peça. */
export function precoDaPeca(peca: RegraDaPeca) {
  return pecaGratis(peca) ? 0 : 200 * peca.custo + 100 * peca.nivel;
}

/** Bônus no atributo principal da peça em cada nível de evolução. */
export function bonusDaEvolucao(nivel: number) {
  return 2 * (Math.max(1, nivel) - 1);
}

/** Quanto a evolução soma ao custo da peça no teto (US$ mi). */
export function tetoExtraDaEvolucao(nivel: number) {
  return 0.5 * (Math.max(1, nivel) - 1);
}

/** O atributo que a peça mais melhora: é ele que a evolução reforça. */
export function atributoPrincipal(peca: RegraDaPeca): Atributo | null {
  let melhor: Atributo | null = null;
  let maior = 0;

  for (const [atributo, valor] of Object.entries(peca.efeito) as [Atributo, number][]) {
    if (valor > maior) {
      melhor = atributo;
      maior = valor;
    }
  }

  return melhor;
}

/** A venda automática: as raridades que saem na hora (inventario.ts). */
export const autovendaSchema = z.object({
  raridades: z.array(z.enum(['comum', 'rara', 'epica'])).max(3),
  /** As repetidas das peças que estão nos carros ficam. */
  guardarDosCarros: z.boolean(),
});

export type AutovendaDTO = z.infer<typeof autovendaSchema>;

const inventarioBaseSchema = z.object({
  /** Peças compradas, pela chave `categoria:peça`, com o nível de evolução (1 a 5). */
  pecas: z.record(z.string().max(60), z.number().int().min(1).max(NIVEL_MAXIMO_DA_PECA)),
  /** Equipes liberadas como base. As primeiras (BASES_GRATIS) saem de graça. */
  bases: z.array(z.string().max(40)).max(20),
  /** A oficina: raridades, cartas, rodagem, fragmentos e baús (sem ela: nada ainda). */
  oficina: oficinaSchema.optional(),
  /** A progressão diária: baú grátis, check-in, contratos, loja do dia e vagas de baú. */
  diario: diarioSchema.optional(),
  /** Pinturas, acabamentos e decalques que saíram dos baús: o id e quantos. */
  colecao: z.record(z.string().max(60), z.number().int().min(1)).optional(),
  /** Os troféus e os tokens de piloto (sem ele: os de quem chega). */
  piloto: estadoDoPilotoSchema.optional(),
  /** O título e a borda escolhidos para o perfil (titulos.ts confere). */
  visual: z.object({ titulo: z.string().max(30), borda: z.string().max(30) }).optional(),
  /** O que se vende sozinho ao sair do baú (sem ela: nada). */
  autovenda: autovendaSchema.optional(),
});

export const inventarioSchema = inventarioBaseSchema.extend({
  /** A carteira de teste do god mode (god-mode.ts): nada dela conta fora dele. */
  godMode: inventarioBaseSchema.extend({ creditos: z.number().int() }).optional(),
});

export type InventarioDTO = z.infer<typeof inventarioSchema>;

export function inventarioVazio(): InventarioDTO {
  return { pecas: {}, bases: [] };
}

/** O que a página da garagem mostra: saldo, inventário e se o god mode está ligado. */
export const carteiraSchema = z.object({
  creditos: z.number().int(),
  /** Pontos do ranking das corridas valendo. */
  pontos: z.number().int(),
  inventario: inventarioSchema,
  godMode: z.boolean(),
});

export type CarteiraDTO = z.infer<typeof carteiraSchema>;

export function temAPeca(inventario: InventarioDTO, categoria: IdDaCategoria, peca: RegraDaPeca) {
  return pecaGratis(peca) || chaveDaPeca(categoria, peca.id) in inventario.pecas;
}

export function nivelDaPeca(
  inventario: InventarioDTO | null,
  categoria: IdDaCategoria,
  peca: string,
) {
  return inventario?.pecas[chaveDaPeca(categoria, peca)] ?? 1;
}

export function baseLiberada(inventario: InventarioDTO, equipe: string) {
  return inventario.bases.includes(equipe) || inventario.bases.length < BASES_GRATIS;
}

/**
 * O que a venda devolve: metade da compra e das evoluções pagas. A peça que
 * saiu de um baú não foi comprada: só as evoluções voltam.
 */
export function valorDeVenda(peca: RegraDaPeca, nivel: number, saiuDeBau = false) {
  let pago = saiuDeBau ? 0 : precoDaPeca(peca);

  for (let atual = 2; atual <= nivel; atual += 1) {
    pago += CUSTO_DA_EVOLUCAO[atual] ?? 0;
  }

  return Math.floor(pago * PARTE_DA_VENDA);
}

/** As peças pagas da montagem que a pessoa ainda não tem. */
export function pecasQueFaltam(montagem: Montagem, inventario: InventarioDTO) {
  return REGRAS_DAS_CATEGORIAS.flatMap(({ id }) => {
    const peca = regraDaPeca(montagem, id);

    return temAPeca(inventario, id, peca) ? [] : [chaveDaPeca(id, peca.id)];
  });
}

/** Quanto as evoluções das peças montadas somam ao teto (US$ mi). */
export function tetoDasEvolucoes(montagem: Montagem, inventario: InventarioDTO | null) {
  if (!inventario) {
    return 0;
  }

  return REGRAS_DAS_CATEGORIAS.reduce((soma, { id }) => {
    const peca = regraDaPeca(montagem, id);

    if (pecaGratis(peca)) return soma;
    const raridade = raridadeEmUso(inventario.oficina, chaveDaPeca(id, peca.id));

    return (
      soma +
      tetoExtraDaEvolucao(nivelDaPeca(inventario, id, peca.id)) +
      DADOS_DA_RARIDADE[raridade].teto
    );
  }, 0);
}

/** O orçamento da montagem com as evoluções da pessoa. */
export function orcamentoComEvolucoes(montagem: Montagem, inventario: InventarioDTO | null) {
  const base = orcamento(montagem);
  const extra = tetoDasEvolucoes(montagem, inventario);

  return { ...base, gasto: base.gasto + extra, sobra: base.sobra - extra, extra };
}

/** Os atributos com os bônus das peças evoluídas (de 0 a 100). */
export function atributosComEvolucoes(
  atributos: Record<Atributo, number>,
  montagem: Montagem,
  inventario: InventarioDTO | null,
) {
  const valores = { ...atributos };

  if (!inventario) {
    return valores;
  }

  for (const { id } of REGRAS_DAS_CATEGORIAS) {
    const peca = regraDaPeca(montagem, id);
    const principal = atributoPrincipal(peca);
    const nivel = nivelDaPeca(inventario, id, peca.id);

    if (principal && !pecaGratis(peca) && nivel > 1) {
      // A evolução também passa pelo retorno decrescente.
      valores[principal] = comRetornoDecrescente(
        semRetornoDecrescente(valores[principal]) + bonusDaEvolucao(nivel),
      );
    }

    if (!pecaGratis(peca)) {
      // A raridade aumenta o lado bom da peça (Oficina).
      const raridade = raridadeEmUso(inventario.oficina, chaveDaPeca(id, peca.id));
      for (const [atributo, extra] of Object.entries(bonusDaRaridade(peca.efeito, raridade)) as [
        Atributo,
        number,
      ][]) {
        valores[atributo] = comRetornoDecrescente(semRetornoDecrescente(valores[atributo]) + extra);
      }
    }
  }

  // Peças da mesma equipe juntas somam no atributo forte dela.
  for (const { atributo, bonus } of conjuntosDaMontagem(montagem)) {
    if (bonus > 0) {
      valores[atributo] = comRetornoDecrescente(semRetornoDecrescente(valores[atributo]) + bonus);
    }
  }

  for (const atributo of ATRIBUTOS_DO_CARRO) {
    valores[atributo] = Math.min(100, Math.max(0, valores[atributo]));
  }

  return valores;
}

/**
 * A ficha do carro com o inventário do dono: as evoluções entram nos
 * atributos e no teto. Sem inventário, é a ficha das regras.
 */
export function fichaComInventario(carro: CarroMontadoDTO, inventario: InventarioDTO | null) {
  const ficha = fichaDoCarro(carro);

  if (!ficha) {
    return null;
  }

  const atributos = atributosComEvolucoes(ficha.atributos, ficha.montagem, inventario);

  return { ...ficha, atributos, nota: notaGeral(atributos) };
}

export type ProblemaNoInventario =
  | { tipo: 'base'; equipe: string }
  | { tipo: 'peca'; chave: string }
  | { tipo: 'teto'; excesso: number };

/**
 * Confere se a pessoa pode correr ou guardar o carro: a base está liberada,
 * tem todas as peças pagas e, com as evoluções, o carro cabe no teto.
 */
export function problemaNoInventario(
  carro: CarroMontadoDTO,
  inventario: InventarioDTO,
): ProblemaNoInventario | null {
  if (carro.godMode) {
    return null;
  }

  // O carro da coleção não usa a base da equipe: precisa estar na coleção.
  const temOCarro = carro.carro
    ? (inventario.colecao?.[carro.carro] ?? 0) > 0
    : baseLiberada(inventario, carro.base.equipe);
  if (!temOCarro) {
    return { tipo: 'base', equipe: carro.base.equipe };
  }

  const ficha = fichaDoCarro(carro);

  if (!ficha) {
    return { tipo: 'base', equipe: carro.base.equipe };
  }

  const [faltando] = pecasQueFaltam(ficha.montagem, inventario);

  if (faltando) {
    return { tipo: 'peca', chave: faltando };
  }

  const { sobra } = orcamentoComEvolucoes(ficha.montagem, inventario);

  return sobra < 0 ? { tipo: 'teto', excesso: -sobra } : null;
}

/** O inventário inicial de quem já tinha carros: as peças e bases deles entram de graça. */
export function inventarioDosCarros(carros: readonly (CarroMontadoDTO | null)[]): InventarioDTO {
  const inventario = inventarioVazio();

  for (const carro of carros) {
    const ficha = carro && !carro.godMode ? fichaDoCarro(carro) : null;

    if (!carro || !ficha) {
      continue;
    }

    if (!carro.carro && !inventario.bases.includes(carro.base.equipe)) {
      inventario.bases.push(carro.base.equipe);
    }

    for (const chave of pecasQueFaltam(ficha.montagem, inventario)) {
      inventario.pecas[chave] = 1;
    }
  }

  return inventario;
}

/** Acha a regra da peça pela categoria e pelo id, ou null. */
export function regraDaPecaPorId(categoria: string, peca: string) {
  const idDaCategoria = REGRAS_DAS_CATEGORIAS.find((item) => item.id === categoria)?.id;
  const regra = idDaCategoria
    ? regraDaCategoria(idDaCategoria).pecas.find((item) => item.id === peca)
    : undefined;

  return idDaCategoria && regra ? { categoria: idDaCategoria, peca: regra } : null;
}

export const pedidoDaLojaSchema = z.object({
  categoria: z.string().max(40),
  peca: z.string().max(40),
});

/** Subir a maestria: `comFragmentos` completa as cartas que faltam. */
export const pedidoDeEvolucaoSchema = pedidoDaLojaSchema.extend({
  comFragmentos: z.boolean().optional(),
});

export type PedidoDeEvolucaoDTO = z.infer<typeof pedidoDeEvolucaoSchema>;

export type PedidoDaLojaDTO = z.infer<typeof pedidoDaLojaSchema>;
