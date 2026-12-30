import { z } from 'zod';
import { type ContratoDTO, contratoSchema } from './contratos.js';
import type { DiarioDTO } from './diario.js';
import {
  type IdDaMissao,
  IDS_DAS_MISSOES,
  MISSOES,
  missoesDoDia,
  PREMIO_DA_MISSAO,
} from './recompensas.js';
import { diaDaCorrida } from './dias-da-corrida.js';

/**
 * Os prêmios de missões e contratos: quem cumpre ganha o prêmio na hora, mas é
 * a pessoa que recebe, num toque. O que não foi recebido não vence nunca; o que
 * foi recebido fica marcado na conta até o dia virar.
 */

const instante = z.number().int().min(0);

const comum = {
  id: z.string().max(80),
  creditos: z.number().int().min(0),
  xp: z.number().int().min(0),
  ganhoEm: instante,
  /** Quando a pessoa recebeu (null: está esperando o toque). */
  recebidoEm: instante.nullable(),
};

export const premioAReceberSchema = z.discriminatedUnion('origem', [
  z.object({
    ...comum,
    origem: z.literal('missao'),
    missao: z.enum(IDS_DAS_MISSOES as [IdDaMissao, ...IdDaMissao[]]),
    meta: z.number().int(),
  }),
  z.object({ ...comum, origem: z.literal('contrato'), contrato: contratoSchema }),
]);

export type PremioAReceberDTO = z.infer<typeof premioAReceberSchema>;

export function idDoPremioDaMissao(dia: string, missao: IdDaMissao) {
  return `missao:${dia}:${missao}`;
}

export function premioDaMissao(dia: string, missao: IdDaMissao, agora: number): PremioAReceberDTO {
  return {
    id: idDoPremioDaMissao(dia, missao),
    origem: 'missao',
    missao,
    meta: MISSOES[missao].meta,
    ...PREMIO_DA_MISSAO,
    ganhoEm: agora,
    recebidoEm: null,
  };
}

export function premioDoContrato(contrato: ContratoDTO, agora: number): PremioAReceberDTO {
  return {
    id: `contrato:${contrato.id}:${agora}`,
    origem: 'contrato',
    contrato,
    creditos: contrato.creditos,
    xp: 0,
    ganhoEm: agora,
    recebidoEm: null,
  };
}

/** Guarda os prêmios novos (o mesmo prêmio nunca entra duas vezes). */
export function guardarPremios(diario: DiarioDTO, novos: readonly PremioAReceberDTO[]): DiarioDTO {
  const premios = diario.premios ?? [];
  const entram = novos.filter(({ id }) => !premios.some((premio) => premio.id === id));
  return entram.length === 0 ? diario : { ...diario, premios: [...premios, ...entram] };
}

/** Tira os recebidos de outros dias; o que ainda não foi recebido fica. */
export function limparRecebidos(diario: DiarioDTO, agora: number): DiarioDTO {
  if (!diario.premios) return diario;
  const hoje = diaDaCorrida(new Date(agora));
  const premios = diario.premios.filter(
    ({ recebidoEm }) => recebidoEm === null || diaDaCorrida(new Date(recebidoEm)) === hoje,
  );
  return premios.length === diario.premios.length ? diario : { ...diario, premios };
}

/** Recebe um prêmio (ou todos, sem `id`). Null: não há nada para receber. */
export function receberPremios(diario: DiarioDTO, agora: number, id?: string) {
  const premios = diario.premios ?? [];
  const pegos = premios.filter(
    (premio) => premio.recebidoEm === null && (id === undefined || premio.id === id),
  );
  if (pegos.length === 0) return null;

  return {
    quantos: pegos.length,
    creditos: pegos.reduce((soma, premio) => soma + premio.creditos, 0),
    xp: pegos.reduce((soma, premio) => soma + premio.xp, 0),
    diario: {
      ...diario,
      premios: premios.map((premio) =>
        pegos.includes(premio) ? { ...premio, recebidoEm: agora } : premio,
      ),
    },
  };
}

/** No god mode, um prêmio recebido volta a ficar pronto depois disto, para testar de novo. */
const VOLTA_NO_GOD_MODE = 60_000;

/** O contrato de mentira do god mode, para ver o botão sem correr. */
const CONTRATO_DE_TESTE: ContratoDTO = { id: 'teste', tipo: 'top', alvo: 10, creditos: 110 };

/** As 3 missões de hoje e um contrato, sempre prontos para receber. */
export function premiosDeTeste(diario: DiarioDTO, agora: number): DiarioDTO {
  const hoje = diaDaCorrida(new Date(agora));
  const deTeste = [
    ...missoesDoDia(hoje).map((missao) => premioDaMissao(hoje, missao, agora)),
    { ...premioDoContrato(CONTRATO_DE_TESTE, agora), id: 'contrato:teste' },
  ];
  const cheio = guardarPremios(diario, deTeste);
  return {
    ...cheio,
    premios: (cheio.premios ?? []).map((premio) =>
      premio.recebidoEm !== null &&
      agora - premio.recebidoEm > VOLTA_NO_GOD_MODE &&
      deTeste.some(({ id }) => id === premio.id)
        ? { ...premio, recebidoEm: null }
        : premio,
    ),
  };
}

export const pedidoDeReceberSchema = z.object({
  /** O prêmio (sem ele: todos os que estão esperando). */
  id: z.string().max(80).optional(),
});

/** O que entrou na conta num toque em Receber, com o nível antes e depois. */
export const recebidoSchema = z.object({
  quantos: z.number().int(),
  creditos: z.number().int(),
  xp: z.number().int(),
  nivelAntes: z.number().int(),
  nivel: z.number().int(),
  noNivel: z.number().int(),
  paraOProximo: z.number().int(),
  /** Troféus do nível novo. */
  trofeus: z.number().int(),
});

export type RecebidoDTO = z.infer<typeof recebidoSchema>;
