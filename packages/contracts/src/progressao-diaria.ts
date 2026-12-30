import { z } from 'zod';
import { sorteador } from './corrida.js';
import {
  type BauDeCorrida,
  type BauNaVagaDTO,
  BAUS_DE_CORRIDA,
  type CheckInDiarioDTO,
  type DiarioDTO,
  diarioVazio,
  ESPERA_DO_BAU_GRATIS,
  HORA,
  type LojaDiariaDTO,
  ofertaDiariaSchema,
  PRECO_DA_HORA,
  TEMPO_DO_BAU,
} from './diario.js';
import {
  carteiraSchema,
  chaveDaPeca,
  type InventarioDTO,
  NIVEL_MAXIMO_DA_PECA,
  precoDaPeca,
} from './economia.js';
import { type Atributo, type IdDaCategoria, type RegraDaPeca } from './garagem.js';
import {
  eventoDaSemana,
  eventoDeAgora,
  EVENTOS,
  type IdDoEvento,
  PREMIOS_DO_EVENTO,
} from './evento-da-semana.js';
import { aberturaSchema, CARTAS_DO_BAU, pedidoDaMaestria } from './oficina.js';
import {
  guardarPremios,
  idDoPremioDaMissao,
  limparRecebidos,
  premioAReceberSchema,
  premioDaMissao,
  recebidoSchema,
} from './premios.js';
import type { Bau } from './raridade.js';
import {
  type IdDaMissao,
  MISSOES,
  type MissaoDTO,
  missaoSchema,
  missoesDoDia,
} from './recompensas.js';
import { diaDaCorrida, fimDaSemana, numeroDoTexto } from './dias-da-corrida.js';
import { giroSchema } from './tokens.js';

/**
 * A progressão diária: o baú grátis de 24 h, o check-in de 7 dias, os
 * contratos dos patrocinadores, as 4 vagas de baú com tempo e a loja do dia.
 * Tudo aqui é conta pura sobre o que a conta guarda; a hora e a sorte vêm do
 * servidor, então nem o relógio nem o navegador da pessoa mudam nada.
 */

const DIA = 24 * HORA;
/** Brasília (UTC−3): o dia do jogo vira à meia-noite de lá. */
const FUSO = 3 * HORA;

/** Quando o dia do jogo vira (ms). */
export function viradaDoDia(agora: number) {
  return (Math.floor((agora - FUSO) / DIA) + 1) * DIA + FUSO;
}

function hojeDe(agora: number) {
  return diaDaCorrida(new Date(agora));
}

function ontemDe(agora: number) {
  return hojeDe(agora - DIA);
}

/* -------------------------------- Componentes ------------------------------- */

/** Os 6 componentes da tela e as categorias da garagem que entram em cada um. */
export const COMPONENTES = [
  { id: 'asa-dianteira', categorias: ['asa-dianteira', 'asa-traseira', 'assoalho', 'laterais'] },
  { id: 'motor', categorias: ['motor', 'bateria', 'ecu'] },
  { id: 'cambio', categorias: ['cambio'] },
  { id: 'suspensao', categorias: ['suspensao-dianteira', 'suspensao-traseira'] },
  { id: 'freios', categorias: ['freios'] },
  { id: 'pneus', categorias: ['rodas'] },
] as const satisfies readonly { id: string; categorias: readonly IdDaCategoria[] }[];

export type IdDoComponente = (typeof COMPONENTES)[number]['id'];

export function componenteDaCategoria(categoria: string): IdDoComponente | null {
  return (
    COMPONENTES.find(({ categorias }) => (categorias as readonly string[]).includes(categoria))
      ?.id ?? null
  );
}

/** Os 4 atributos da tela: velocidade, aceleração, downforce e frenagem. */
export const ATRIBUTOS_DA_PROGRESSAO = [
  'reta',
  'tracao',
  'curva',
  'frenagem',
] as const satisfies readonly Atributo[];

/* ------------------------------ Loja do dia --------------------------------- */

export const OFERTAS_DO_DIA = 4;
/** Cartas avulsas que cada oferta tem por dia. */
export const CARTAS_POR_OFERTA = 5;
/** Quanto uma carta avulsa custa, sobre o preço da peça. */
export const PARTE_DA_CARTA = 0.06;
/** A peça nova da loja do dia sai com 20% de desconto. */
export const DESCONTO_DA_PECA_NOVA = 0.2;

function arredondar(valor: number, passo: number) {
  return Math.max(passo, Math.round(valor / passo) * passo);
}

export function precoDaCarta(peca: RegraDaPeca) {
  return arredondar(precoDaPeca(peca) * PARTE_DA_CARTA, 5);
}

/**
 * As ofertas de um dia: cartas de peças que a pessoa tem e ainda precisa de
 * cartas para subir, e uma peça que ela não tem, com desconto. A semente é a
 * pessoa e o dia, então a loja não muda ao recarregar.
 */
export function sortearLoja(
  inventario: InventarioDTO,
  usuario: string,
  dia: string,
): LojaDiariaDTO {
  const sorte = sorteador(1 + (numeroDoTexto(`loja:${usuario}:${dia}`) % 2147483646));
  const comSorte = CARTAS_DO_BAU.map((item) => {
    const chave = chaveDaPeca(item.categoria, item.peca.id);
    return {
      ...item,
      sorte: sorte(),
      nivel: inventario.pecas[chave],
      faltam: pedidoDaMaestria(inventario, chave)?.faltam ?? 0,
    };
  }).sort((a, b) => a.sorte - b.sorte);
  const novas = comSorte.filter((item) => item.nivel === undefined);
  const melhorar = comSorte
    .filter((item) => item.nivel !== undefined && item.nivel < NIVEL_MAXIMO_DA_PECA)
    // Primeiro as que ainda precisam de cartas.
    .sort((a, b) => Number(b.faltam > 0) - Number(a.faltam > 0));
  const deCartas = melhorar.slice(0, OFERTAS_DO_DIA - (novas.length > 0 ? 1 : 0));
  const escolhidas = [...deCartas, ...novas.slice(0, OFERTAS_DO_DIA - deCartas.length)];

  return {
    dia,
    ofertas: escolhidas.map(({ categoria, peca, nivel }) => ({
      id: `${dia}:${categoria}:${peca.id}`,
      tipo: nivel === undefined ? 'peca' : 'cartas',
      categoria,
      peca: peca.id,
      preco:
        nivel === undefined
          ? arredondar(precoDaPeca(peca) * (1 - DESCONTO_DA_PECA_NOVA), 10)
          : precoDaCarta(peca),
      estoque: nivel === undefined ? 1 : CARTAS_POR_OFERTA,
      compradas: 0,
    })),
  };
}

/* ---------------------------------- Timers ---------------------------------- */

interface Momento {
  /** O id da pessoa (semente da loja). */
  usuario: string;
  /** A hora do servidor (ms). */
  agora: number;
}

/**
 * Põe a progressão na hora de agora: vira o dia dos contratos, troca a loja e
 * quebra a sequência de quem faltou. Os baús não precisam de nada: cada um
 * guarda a hora em que abre. Chamar de novo na mesma hora não muda nada.
 */
export function atualizarTimers(
  inventario: InventarioDTO,
  { usuario, agora }: Momento,
): InventarioDTO & { diario: DiarioDTO } {
  const diario = limparRecebidos(inventario.diario ?? diarioVazio(), agora);
  const hoje = hojeDe(agora);
  const { checkIn } = diario;
  const sequenciaViva = checkIn.ultimo === hoje || checkIn.ultimo === ontemDe(agora);

  return {
    ...inventario,
    diario: {
      ...diario,
      checkIn: sequenciaViva ? checkIn : { ...checkIn, dia: 0, sequencia: 0 },
      contratos:
        diario.contratos.dia === hoje
          ? diario.contratos
          : { dia: hoje, melhorias: 0, pago: false, patrocinador: false },
      loja: diario.loja?.dia === hoje ? diario.loja : sortearLoja(inventario, usuario, hoje),
    },
  };
}

/* -------------------------------- Baú grátis -------------------------------- */

/** Quando o próximo baú grátis fica pronto (0 = já). */
export function proximoBauGratis(diario: DiarioDTO) {
  return diario.bauGratis === null ? 0 : diario.bauGratis + ESPERA_DO_BAU_GRATIS;
}

/* --------------------------------- Check-in --------------------------------- */

export const premioDoCheckInSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('creditos'), quantos: z.number().int() }),
  z.object({ tipo: z.literal('fragmentos'), quantos: z.number().int() }),
  z.object({ tipo: z.literal('bau'), bau: z.enum(BAUS_DE_CORRIDA) }),
]);

export const premioDoEventoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('fragmentos'), quantos: z.number().int() }),
  z.object({ tipo: z.literal('bau'), bau: z.enum(BAUS_DE_CORRIDA) }),
  z.object({ tipo: z.literal('trofeus'), quantos: z.number().int() }),
]);

export type PremioDoCheckIn = z.infer<typeof premioDoCheckInSchema>;

/** Os 7 dias do calendário. Os baús daqui abrem na hora. */
export const PREMIOS_DO_CHECK_IN: readonly PremioDoCheckIn[] = [
  { tipo: 'creditos', quantos: 60 },
  { tipo: 'fragmentos', quantos: 30 },
  { tipo: 'bau', bau: 'comum' },
  { tipo: 'creditos', quantos: 120 },
  { tipo: 'fragmentos', quantos: 60 },
  { tipo: 'bau', bau: 'ouro' },
  { tipo: 'bau', bau: 'lendario' },
];

/** O dia do calendário que se resgata agora (ou que já foi resgatado hoje). */
function diaDoCheckIn({ dia }: CheckInDiarioDTO, resgatadoHoje: boolean) {
  return resgatadoHoje ? dia : (dia % PREMIOS_DO_CHECK_IN.length) + 1;
}

/** Marca o check-in de hoje e diz o prêmio (null se já foi resgatado). */
export function reivindicarRecompensaDiaria(checkIn: CheckInDiarioDTO, agora: number) {
  const hoje = hojeDe(agora);
  if (checkIn.ultimo === hoje) return null;

  const seguido = checkIn.ultimo === ontemDe(agora);
  const dia = seguido ? diaDoCheckIn(checkIn, false) : 1;

  return {
    premio: PREMIOS_DO_CHECK_IN[dia - 1] as PremioDoCheckIn,
    checkIn: { dia, ultimo: hoje, sequencia: seguido ? checkIn.sequencia + 1 : 1 },
  };
}

/* ------------------------------- Vagas de baú ------------------------------- */

/** Chance de uma vitória dar o baú lendário (as outras dão o de ouro). */
export const CHANCE_DO_LENDARIO = 0.25;

/**
 * O baú que a corrida dá. Quem abandona leva o comum se já tinha passado da
 * metade da corrida (`andou`, de 0 a 1); antes disso, nada. `sorte` vai de 0 a 1.
 */
export function bauDaCorrida(
  {
    posicao,
    abandonou,
    cumpriuOGp,
    andou = 0,
  }: { posicao: number; abandonou: boolean; cumpriuOGp: boolean; andou?: number },
  sorte: number,
): BauDeCorrida | null {
  if (abandonou) return andou >= 0.5 ? 'comum' : null;
  if (posicao === 1 && sorte < CHANCE_DO_LENDARIO) return 'lendario';
  return posicao <= 3 || cumpriuOGp ? 'ouro' : 'comum';
}

/** Põe o baú na primeira vaga livre (null se as 4 estão cheias). */
export function guardarNaVaga(vagas: DiarioDTO['vagas'], bau: BauNaVagaDTO) {
  const livre = vagas.indexOf(null);
  return livre === -1 ? null : vagas.map((vaga, indice) => (indice === livre ? bau : vaga));
}

export type EstadoDaVaga = 'vazia' | 'fechado' | 'abrindo' | 'pronto';

export function estadoDaVaga(vaga: BauNaVagaDTO | null, agora: number): EstadoDaVaga {
  if (!vaga) return 'vazia';
  if (vaga.abreEm === null) return 'fechado';
  return agora >= vaga.abreEm ? 'pronto' : 'abrindo';
}

/** Créditos para abrir o baú agora: cada hora começada que falta tem preço. */
export function precoParaAbrir(vaga: BauNaVagaDTO, agora: number) {
  const falta = vaga.abreEm === null ? TEMPO_DO_BAU[vaga.tipo] : vaga.abreEm - agora;
  return Math.max(0, Math.ceil(falta / HORA)) * PRECO_DA_HORA;
}

/* --------------------------------- Contratos -------------------------------- */

/** Os contratos de hoje: o que se faz na pista vem de fora; o da garagem, daqui. */
export function contratosDoDia(
  hoje: string,
  naPista: Readonly<Record<string, number>>,
  diario: DiarioDTO | undefined,
): MissaoDTO[] {
  const melhorias = diario?.contratos.dia === hoje ? diario.contratos.melhorias : 0;

  return missoesDoDia(hoje).map((id: IdDaMissao) => {
    const { meta } = MISSOES[id];
    const feito = Math.min(meta, id === 'melhorar-peca' ? melhorias : (naPista[id] ?? 0));
    const cumprida = feito >= meta;
    const guardado = diario?.premios?.find((premio) => premio.id === idDoPremioDaMissao(hoje, id));
    const premio =
      guardado?.recebidoEm === null ? 'receber' : cumprida || guardado ? 'recebido' : 'falta';
    return { id, meta, feito, cumprida, premio };
  });
}

/** Conta uma melhoria de peça; se o contrato da garagem se cumpre, o prêmio fica para receber. */
export function contarMelhoria(diario: DiarioDTO, agora: number): DiarioDTO {
  const { contratos } = diario;
  const melhorias = contratos.melhorias + 1;
  const cumpriu =
    !contratos.pago &&
    missoesDoDia(contratos.dia).includes('melhorar-peca') &&
    melhorias >= MISSOES['melhorar-peca'].meta;

  return guardarPremios(
    { ...diario, contratos: { ...contratos, melhorias, pago: contratos.pago || cumpriu } },
    cumpriu ? [premioDaMissao(contratos.dia, 'melhorar-peca', agora)] : [],
  );
}

/* ----------------------------------- Tela ----------------------------------- */

export const painelDiarioSchema = z.object({
  /** A hora do servidor (ms): a tela conta o tempo a partir dela. */
  agora: z.number().int(),
  /** Quando viram o check-in, os contratos e a loja. */
  viraEm: z.number().int(),
  bauGratis: z.object({ pronto: z.boolean(), prontoEm: z.number().int() }),
  checkIn: z.object({
    /** O dia do calendário de hoje (1 a 7). */
    dia: z.number().int(),
    resgatado: z.boolean(),
    sequencia: z.number().int(),
    premios: z.array(premioDoCheckInSchema),
  }),
  contratos: z.object({
    lista: z.array(missaoSchema),
    /** O Baú do Patrocinador: pronto com os 3 cumpridos, uma vez por dia. */
    pronto: z.boolean(),
    resgatado: z.boolean(),
  }),
  /** Prêmios de missões e contratos: os que esperam o toque e os recebidos hoje. */
  premios: z.array(premioAReceberSchema),
  vagas: z.array(
    z
      .object({
        id: z.string(),
        tipo: z.enum(BAUS_DE_CORRIDA),
        estado: z.enum(['fechado', 'abrindo', 'pronto']),
        /** Quanto demora para abrir (ms). */
        demora: z.number().int(),
        abreEm: z.number().int().nullable(),
      })
      .nullable(),
  ),
  ofertas: z.array(ofertaDiariaSchema),
  /** O evento da semana: o próximo prêmio fica pronto quando `feito` chega à meta dele. */
  evento: z.object({
    id: z.enum(EVENTOS.map(({ id }) => id) as [IdDoEvento, ...IdDoEvento[]]),
    metas: z.array(z.number().int()),
    premios: z.array(premioDoEventoSchema),
    feito: z.number().int(),
    pegos: z.number().int(),
    pronto: z.boolean(),
    terminaEm: z.number().int(),
  }),
});

export type PainelDiarioDTO = z.infer<typeof painelDiarioSchema>;

/** Tudo o que a tela mostra, na hora de agora. */
export function painelDiario(
  inventario: InventarioDTO,
  naPista: Readonly<Record<string, number>>,
  momento: Momento,
): PainelDiarioDTO {
  const { agora } = momento;
  const { diario } = atualizarTimers(inventario, momento);
  const hoje = hojeDe(agora);
  const lista = contratosDoDia(hoje, naPista, diario);
  const resgatadoHoje = diario.checkIn.ultimo === hoje;
  const prontoEm = proximoBauGratis(diario);
  const { semana, feito, pegos } = eventoDeAgora(diario, agora);
  const { id, metas } = eventoDaSemana(semana);

  return {
    agora,
    viraEm: viradaDoDia(agora),
    bauGratis: { pronto: agora >= prontoEm, prontoEm },
    checkIn: {
      dia: diaDoCheckIn(diario.checkIn, resgatadoHoje),
      resgatado: resgatadoHoje,
      sequencia: diario.checkIn.sequencia,
      premios: [...PREMIOS_DO_CHECK_IN],
    },
    contratos: {
      lista,
      pronto: !diario.contratos.patrocinador && lista.every((contrato) => contrato.cumprida),
      resgatado: diario.contratos.patrocinador,
    },
    premios: diario.premios ?? [],
    vagas: diario.vagas.map((vaga) => {
      const estado = estadoDaVaga(vaga, agora);
      return !vaga || estado === 'vazia'
        ? null
        : {
            id: vaga.id,
            tipo: vaga.tipo,
            estado,
            demora: TEMPO_DO_BAU[vaga.tipo],
            abreEm: vaga.abreEm,
          };
    }),
    ofertas: diario.loja?.ofertas ?? [],
    evento: {
      id,
      metas: [...metas],
      premios: [...PREMIOS_DO_EVENTO],
      feito,
      pegos,
      pronto: feito >= (metas[pegos] ?? Infinity),
      terminaEm: fimDaSemana(semana).getTime(),
    },
  };
}

/** Quantas coisas estão prontas para pegar agora (o número no menu e na aba). */
export function prontosParaPegar(painel: PainelDiarioDTO) {
  return (
    Number(painel.bauGratis.pronto) +
    Number(!painel.checkIn.resgatado) +
    Number(painel.contratos.pronto) +
    Number(painel.evento.pronto) +
    painel.premios.filter(({ recebidoEm }) => recebidoEm === null).length +
    painel.vagas.filter((vaga) => vaga?.estado === 'pronto').length
  );
}

/** A resposta de toda ação: a carteira e o painel novos e, se abriu, o baú. */
export const respostaDiariaSchema = z.object({
  carteira: carteiraSchema,
  diario: painelDiarioSchema,
  abertura: aberturaSchema.nullable(),
  /** O prêmio do check-in resgatado agora. */
  premio: z.union([premioDoCheckInSchema, premioDoEventoSchema]).nullable(),
  /** O token que a roleta deu agora. */
  giro: giroSchema.nullable(),
  /** O que o toque em Receber pôs na conta. */
  recebido: recebidoSchema.nullable(),
});

export type RespostaDiariaDTO = z.infer<typeof respostaDiariaSchema>;

/** Quem pode abrir na hora: tudo que não está numa vaga da corrida. */
export const BAUS_DA_HORA = [
  'diario',
  'patrocinador',
  'diamante',
  'guardado',
] as const satisfies readonly Bau[];

export type BauDaHora = (typeof BAUS_DA_HORA)[number];

export const pedidoDeBauSchema = z.object({
  /** diario (o grátis), patrocinador, diamante (comprado), guardado ou vaga (o baú pronto de uma vaga). */
  tipo: z.enum([...BAUS_DA_HORA, 'vaga']),
  /** O id do baú, quando é de uma vaga. */
  id: z.string().max(40).optional(),
  /** Paga em créditos o tempo que falta. */
  pagar: z.boolean().optional(),
});

export type PedidoDeBauDTO = z.infer<typeof pedidoDeBauSchema>;
