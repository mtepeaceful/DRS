import { z } from 'zod';
import type { VoltaDaCorrida } from './corrida-formatos.js';
import { sorteador } from './corrida.js';
import { numeroDoTexto } from './dias-da-corrida.js';

/**
 * As recompensas pequenas da corrida: cada acerto (ultrapassar, abrir o DRS
 * na hora, um box rápido, a volta mais rápida, uma boa largada) vale um pouco
 * de XP e de créditos, com combo para acertos seguidos. Fora da corrida: o
 * nível, as missões do dia e a sequência de dias seguidos.
 */

export const TIPOS_DE_CONQUISTA = [
  'ultrapassagem',
  'drs-perfeito',
  'box-rapido',
  'volta-mais-rapida',
  'largada-boa',
  'posicoes',
] as const;

export type TipoDeConquista = (typeof TIPOS_DE_CONQUISTA)[number];

/** Quanto vale cada acerto (antes do combo). */
export const VALOR_DA_CONQUISTA: Record<TipoDeConquista, { xp: number; creditos: number }> = {
  ultrapassagem: { xp: 15, creditos: 3 },
  'drs-perfeito': { xp: 10, creditos: 2 },
  'box-rapido': { xp: 12, creditos: 3 },
  'volta-mais-rapida': { xp: 30, creditos: 8 },
  'largada-boa': { xp: 15, creditos: 4 },
  posicoes: { xp: 5, creditos: 1 },
};

/** Os créditos das conquistas têm teto por dia (as missões e a sequência ficam fora). */
export const TETO_DE_CREDITOS_DAS_CONQUISTAS = 150;
/** Parada (parado) até isto, em segundos, é box rápido. */
export const BOX_RAPIDO = 2.4;
/** Acertos a até tantas voltas um do outro somam combo (×2, ×3, no máximo ×3). */
export const VOLTAS_DO_COMBO = 2;

export interface Conquista {
  tipo: TipoDeConquista;
  volta: number;
  /** O combo na hora (1, 2 ou 3). */
  combo: number;
}

/** Os acertos do carro `carro` em uma volta, olhando a volta anterior. */
export function conquistasDaVolta(
  anterior: VoltaDaCorrida | undefined,
  volta: VoltaDaCorrida,
  carro: number,
): TipoDeConquista[] {
  const lista: TipoDeConquista[] = [];
  for (const evento of volta.eventos) {
    if (evento.carro !== carro) continue;
    if (evento.tipo === 'ultrapassagem') lista.push('ultrapassagem');
    if (evento.tipo === 'parada' && evento.parado !== undefined && evento.parado <= BOX_RAPIDO) {
      lista.push('box-rapido');
    }
  }
  const estado = volta.carros[carro];
  // Na hora: o DRS perfeito (até a versão 13) ou, com a asa ativa, o Overtake que deu ultrapassagem.
  const meus = volta.eventos.filter((evento) => evento.carro === carro);
  const overtakeQuePassou =
    meus.some((evento) => evento.tipo === 'overtake') &&
    meus.some((evento) => evento.tipo === 'ultrapassagem');
  if ((estado?.asaAberta !== undefined && estado.asaAberta >= 0.95) || overtakeQuePassou) {
    lista.push('drs-perfeito');
  }
  if (volta.volta === 1 && anterior) {
    const largou = anterior.ordem.indexOf(carro);
    const agora = volta.ordem.indexOf(carro);
    if (largou >= 0 && agora >= 0 && agora < largou) lista.push('largada-boa');
  }
  return lista;
}

/** Todos os acertos da corrida, com o combo de cada um. */
export function conquistasDaCorrida(voltas: readonly VoltaDaCorrida[], carro: number): Conquista[] {
  const lista: Conquista[] = [];
  let combo = 0;
  let ultima = -99;
  for (let indice = 1; indice < voltas.length; indice += 1) {
    const volta = voltas[indice] as VoltaDaCorrida;
    for (const tipo of conquistasDaVolta(voltas[indice - 1], volta, carro)) {
      combo = volta.volta - ultima <= VOLTAS_DO_COMBO ? Math.min(3, combo + 1) : 1;
      ultima = volta.volta;
      lista.push({ tipo, volta: volta.volta, combo });
    }
  }
  const ultimaVolta = voltas.at(-1);
  if (ultimaVolta?.eventos.some((e) => e.tipo === 'volta-mais-rapida' && e.carro === carro)) {
    lista.push({ tipo: 'volta-mais-rapida', volta: ultimaVolta.volta, combo: 1 });
  }
  // As posições ganhas da largada à chegada.
  const largada = voltas[0]?.ordem.indexOf(carro) ?? -1;
  const chegada = ultimaVolta?.ordem.indexOf(carro) ?? -1;
  if (largada >= 0 && chegada >= 0 && chegada < largada && ultimaVolta) {
    for (let vez = 0; vez < largada - chegada; vez += 1) {
      lista.push({ tipo: 'posicoes', volta: ultimaVolta.volta, combo: 1 });
    }
  }
  return lista;
}

/** XP e créditos de uma lista de acertos (com o combo). */
export function valorDasConquistas(lista: readonly Conquista[]) {
  return lista.reduce(
    (soma, { tipo, combo }) => ({
      xp: soma.xp + VALOR_DA_CONQUISTA[tipo].xp * combo,
      creditos: soma.creditos + VALOR_DA_CONQUISTA[tipo].creditos * combo,
    }),
    { xp: 0, creditos: 0 },
  );
}

/** O nível pelo XP: do nível n para o n+1 faltam 100 × n XP. */
export function nivelDoXp(xp: number) {
  let nivel = 1;
  let base = 0;
  while (xp >= base + 100 * nivel) {
    base += 100 * nivel;
    nivel += 1;
  }
  return { nivel, noNivel: xp - base, paraOProximo: 100 * nivel };
}

/**
 * Os contratos diários (missões): o que contar e quanto precisa. A
 * 'melhorar-peca' é cumprida na garagem; as outras, na pista.
 */
export const MISSOES = {
  ultrapassagens: { meta: 5, conta: 'ultrapassagem' },
  'drs-perfeito': { meta: 2, conta: 'drs-perfeito' },
  'box-rapido': { meta: 1, conta: 'box-rapido' },
  posicoes: { meta: 5, conta: 'posicoes' },
  'top-10': { meta: 1, conta: 'top-10' },
  podio: { meta: 1, conta: 'podio' },
  corridas: { meta: 3, conta: 'corrida' },
  'jogos-de-pneus': { meta: 2, conta: 'jogo-de-pneus' },
  'melhorar-peca': { meta: 1, conta: 'melhoria' },
} as const;

export type IdDaMissao = keyof typeof MISSOES;

export const IDS_DAS_MISSOES = Object.keys(MISSOES) as IdDaMissao[];

/** Cada missão cumprida vale isto. */
export const PREMIO_DA_MISSAO = { xp: 100, creditos: 50 };
/** Bônus da primeira corrida do dia, por dia da sequência (até 7). */
export const BONUS_DA_SEQUENCIA = 10;

/** As simples, que dependem só de jogar: duas delas entram todo dia. */
const MISSOES_SIMPLES: readonly IdDaMissao[] = ['corridas', 'jogos-de-pneus', 'melhorar-peca'];

/** Os 3 contratos do dia (os mesmos para todo mundo): dois simples e um de pista. */
export function missoesDoDia(dia: string): IdDaMissao[] {
  const sorte = sorteador(numeroDoTexto(`missoes:${dia}`));
  const tirar = (lista: IdDaMissao[]) => lista.splice(Math.floor(sorte() * lista.length), 1);
  const simples = [...MISSOES_SIMPLES];
  const dePista = IDS_DAS_MISSOES.filter((id) => !MISSOES_SIMPLES.includes(id));

  return [...tirar(simples), ...tirar(simples), ...tirar(dePista)];
}

/** O que uma corrida conta para as missões (`paradas`: as trocas de pneus dela). */
export function contagemDaCorrida(lista: readonly Conquista[], posicao: number, paradas = 0) {
  const contagem: Record<string, number> = { corrida: 1, 'jogo-de-pneus': 1 + paradas };
  for (const { tipo } of lista) contagem[tipo] = (contagem[tipo] ?? 0) + 1;
  if (posicao <= 10) contagem['top-10'] = 1;
  if (posicao <= 3) contagem.podio = 1;
  return contagem;
}

export const missaoSchema = z.object({
  id: z.enum(IDS_DAS_MISSOES as [IdDaMissao, ...IdDaMissao[]]),
  meta: z.number().int(),
  feito: z.number().int(),
  cumprida: z.boolean(),
  /** O prêmio dela: ainda não ganho, esperando o toque ou já recebido. */
  premio: z.enum(['falta', 'receber', 'recebido']),
});

export type MissaoDTO = z.infer<typeof missaoSchema>;

/** XP de terminar: do último (ou abandono) ao vencedor. */
export const XP_DO_RESULTADO = { primeiro: 80, ultimo: 15, abandono: 5 } as const;
/** XP de cada volta sem erro, até este total por corrida. */
export const XP_DA_VOLTA_LIMPA = { porVolta: 3, teto: 60 } as const;

export function xpDoResultado(posicao: number, total: number, abandonou: boolean) {
  const { primeiro, ultimo, abandono } = XP_DO_RESULTADO;
  if (abandonou) return abandono;
  const lugar = total > 1 ? (Math.min(total, Math.max(1, posicao)) - 1) / (total - 1) : 0;
  return Math.round(primeiro - (primeiro - ultimo) * lugar);
}

/** As voltas em que o carro andou sem nenhum erro nem toque. */
export function voltasLimpas(voltas: readonly VoltaDaCorrida[], carro: number) {
  return voltas.slice(1).filter((volta) => {
    const estado = volta.carros[carro];
    if (!estado || estado.tempo === null || (estado.deslizes?.length ?? 0) > 0) return false;
    return !volta.eventos.some(
      (evento) =>
        ['erro', 'dano', 'batida', 'toque'].includes(evento.tipo) &&
        (evento.carro === carro || ('alvo' in evento && evento.alvo === carro)),
    );
  }).length;
}

export function xpDasVoltasLimpas(voltas: number) {
  return Math.min(XP_DA_VOLTA_LIMPA.teto, voltas * XP_DA_VOLTA_LIMPA.porVolta);
}

/** O progresso de quem joga: nível, missões do dia e sequência. */
export const progressoSchema = z.object({
  xp: z.number().int(),
  nivel: z.number().int(),
  noNivel: z.number().int(),
  paraOProximo: z.number().int(),
  /** Dias seguidos com pelo menos uma corrida (0 se a sequência quebrou). */
  sequencia: z.number().int(),
  missoes: z.array(missaoSchema),
  /** Créditos das conquistas já ganhos hoje (o teto é TETO_DE_CREDITOS_DAS_CONQUISTAS). */
  creditosDeHoje: z.number().int(),
});

export type ProgressoDTO = z.infer<typeof progressoSchema>;

/** O que a corrida rendeu em recompensas, para a tela do fim. */
export const recompensasDaCorridaSchema = z.object({
  conquistas: z.array(
    z.object({
      tipo: z.enum(TIPOS_DE_CONQUISTA),
      quantas: z.number().int(),
      xp: z.number().int(),
      creditos: z.number().int(),
    }),
  ),
  /** O maior combo da corrida. */
  combo: z.number().int(),
  xp: z.number().int(),
  creditos: z.number().int(),
  /** XP pela posição e pelas voltas sem erro. */
  resultado: z.object({ xp: z.number().int() }).optional(),
  limpas: z.object({ voltas: z.number().int(), xp: z.number().int() }).optional(),
  /** O que o nível novo abriu: pontos do piloto e slots. E os troféus ganhos. */
  piloto: z
    .object({
      pontos: z.number().int(),
      slots: z.number().int(),
      trofeus: z.number().int(),
    })
    .optional(),
  /** Missões cumpridas nesta corrida. */
  missoes: z.array(z.enum(IDS_DAS_MISSOES as [IdDaMissao, ...IdDaMissao[]])),
  /** Bônus da sequência (primeira corrida do dia). */
  sequencia: z.object({ dias: z.number().int(), creditos: z.number().int() }).nullable(),
  /** O nível antes e depois (subiu quando mudou). */
  nivelAntes: z.number().int(),
  progresso: progressoSchema,
});

export type RecompensasDaCorridaDTO = z.infer<typeof recompensasDaCorridaSchema>;
