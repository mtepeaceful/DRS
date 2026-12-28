import { recompensasDaCorridaSchema } from './recompensas.js';
import { CATEGORIAS } from './categorias.js';
import { aberturaSchema, oficinaDaCorridaSchema } from './oficina.js';
import { jornadaNaCorridaSchema } from './jornada.js';
import { z } from 'zod';
import { decisaoDaClassificacaoSchema, resultadoDaSessaoSchema } from './classificacao.js';
import {
  type CarroNaLargada,
  type Clima,
  COMPOSTOS_DA_CORRIDA,
  corridaAoVivoSchema,
  type DecisaoDaVolta,
  ESCOLHAS_DE_CLIMA,
  paraLargada,
  pneuDeLargada,
  decisaoDaVoltaSchema,
  TAMANHOS_DA_CORRIDA,
  type TamanhoDaCorrida,
  voltaDaCorridaSchema,
} from './corrida-ao-vivo.js';
import {
  type CarroNaCorrida,
  type CircuitoDaCorrida,
  type EstrategiaDTO,
  MODOS_DO_MOTOR,
} from './corrida.js';
import { decalquesParaTexto } from './decalques.js';
import { fichaComInventario, type InventarioDTO } from './economia.js';
import {
  acertoDoCarroSchema,
  ANO_PADRAO,
  type CarroMontadoDTO,
  LIMITE_DE_CARROS,
  type Montagem,
  montagemPadrao,
  regraDaEquipe,
} from './garagem.js';
import type { GridOficialDTO } from './grid-oficial.js';
import { capaceteDoCarro } from './capacete.js';
import { kitConferido } from './kit.js';
import { ehVeiculo } from './veiculos.js';
import { fimDaSemanaSchema, fimDoGpSchema, gpNaTelaSchema } from './temporada.js';

/**
 * As corridas da garagem: treino contra os carros oficiais, corrida valendo
 * pontos contra outro usuário e desafio de amigo. Aqui ficam os prêmios e
 * como o carro guardado vira um carro de corrida.
 */

export const TIPOS_DE_CORRIDA = ['treino', 'ranking', 'desafio', 'semana', 'carreira'] as const;

export type TipoDeCorrida = (typeof TIPOS_DE_CORRIDA)[number];

/** Créditos por corrida, do primeiro ao último lugar (no desafio, iguais para todos). */
export const PREMIOS: Record<TipoDeCorrida, { primeiro: number; ultimo: number }> = {
  treino: { primeiro: 40, ultimo: 10 },
  ranking: { primeiro: 120, ultimo: 30 },
  desafio: { primeiro: 20, ultimo: 20 },
  semana: { primeiro: 60, ultimo: 15 },
  carreira: { primeiro: 150, ultimo: 30 },
};

/** Corridas por dia com prêmio cheio. Depois delas, o prêmio cai para 10%. */
export const CORRIDAS_PREMIADAS_POR_DIA = 10;

/** O máximo de corridas por dia, somando todos os tipos. */
export const LIMITE_DE_CORRIDAS_POR_DIA = 60;

/**
 * A parte do prêmio pelo tamanho da corrida: as voltas corridas sobre as da
 * corrida padrão daquela pista (a curta vale ~1/3, a padrão vale tudo). Assim
 * a curta deixa de ser a melhor fazenda de créditos.
 */
export function parteDoTamanho(voltas: number, voltasDaPadrao: number) {
  if (voltasDaPadrao <= 0) return 1;
  return Math.min(1, Math.max(0.2, voltas / voltasDaPadrao));
}

/**
 * Os créditos pela posição de chegada (1 = primeiro lugar), de `total` carros.
 * `parte` é a parte do tamanho da corrida (`parteDoTamanho`), 1 na padrão.
 */
export function premioDaCorrida(
  tipo: TipoDeCorrida,
  posicao: number,
  total: number,
  corridasHoje: number,
  parte = 1,
) {
  const { primeiro, ultimo } = PREMIOS[tipo];
  const lugar = total > 1 ? (Math.min(total, Math.max(1, posicao)) - 1) / (total - 1) : 0;
  const valor = primeiro - (primeiro - ultimo) * lugar;
  // Na corrida menor arredonda para baixo: três curtas não passam de uma padrão.
  const cheio = parte >= 1 ? Math.round(valor) : Math.floor(valor * parte);

  return corridasHoje < CORRIDAS_PREMIADAS_POR_DIA ? cheio : Math.ceil(cheio / 10);
}

/** O dia da conta de corridas, no fuso de Brasília (AAAA-MM-DD). */
export function diaDaCorrida(agora: Date) {
  return new Date(agora.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** O carro guardado pronto para correr, com as evoluções do inventário do dono. */
export function carroParaCorrida(
  id: string,
  carro: CarroMontadoDTO,
  inventario: InventarioDTO | null,
  estrategia: EstrategiaDTO,
): CarroNaCorrida | null {
  const ficha = fichaComInventario(carro, inventario);
  const veiculo = carro.carro?.replace(/^carro:/, '');
  const adesivos = decalquesParaTexto(carro.decalques);
  const kit = kitConferido(veiculo, carro.kit);
  const capacete = capaceteDoCarro(carro, inventario);

  return (
    ficha && {
      id,
      nome: carro.nome,
      equipe: carro.base.equipe,
      atributos: ficha.atributos,
      montagem: ficha.montagem,
      estrategia,
      ...(carro.acerto ? { acerto: carro.acerto } : {}),
      ...(carro.pintura ? { pintura: carro.pintura } : {}),
      ...(veiculo && ehVeiculo(veiculo) ? { veiculo } : {}),
      ...(adesivos ? { adesivos } : {}),
      ...(kit ? { kit } : {}),
      ...(capacete ? { capacete } : {}),
    }
  );
}

/** O carro oficial de uma equipe, com a montagem padrão. O id começa com "oficial:". */
export function carroOficial(equipe: string, estrategia: EstrategiaDTO): CarroNaCorrida | null {
  if (!regraDaEquipe(equipe)) {
    return null;
  }

  return carroParaCorrida(
    `oficial:${equipe}`,
    {
      versao: 1,
      nome: equipe,
      base: { ano: ANO_PADRAO, equipe },
      pecas: {},
      pintura: null,
      volante: null,
    },
    null,
    estrategia,
  );
}

/** O acerto que a equipe oficial leva para a pista (altura e asa certas). */
function acertoDaPista(circuito: CircuitoDaCorrida): Montagem {
  const asa = { carga: 'carga', arrasto: 'arrasto', equilibrio: 'padrao' } as const;
  return {
    ...montagemPadrao(),
    altura: circuito.acerto.altura,
    'asa-traseira': asa[circuito.acerto.asas],
  };
}

/**
 * Os carros oficiais da largada: os pilotos do grid (2 por equipe), cada um
 * no carro da equipe, com o acerto da pista e os mecânicos da equipe. O id é
 * "oficial:" + o id do piloto. `primeiro` é o índice do 1º deles na largada
 * (a sorte do pneu de largada usa o índice).
 */
export function carrosOficiais(
  grid: GridOficialDTO,
  circuito: CircuitoDaCorrida,
  semente: number,
  clima: Clima,
  primeiro: number,
): CarroNaLargada[] {
  const montagem = acertoDaPista(circuito);
  return grid.pilotos.flatMap((piloto, posicao) => {
    const equipe = grid.equipes.find((e) => e.id === piloto.equipe);
    if (!equipe) return [];
    const doPiloto = {
      id: piloto.id,
      nome: piloto.nome,
      sigla: piloto.sigla,
      numero: piloto.numero,
      notas: piloto.notas,
    };
    return [
      paraLargada(
        {
          id: `oficial:${piloto.id}`,
          nome: piloto.nome.slice(0, 40),
          equipe: equipe.id,
          atributos: { ...equipe.atributos },
          montagem,
          estrategia: { pneus: 'medio-duro', motor: 'normal' },
        },
        pneuDeLargada(semente, primeiro + posicao, clima),
        'normal',
        { piloto: doPiloto, mecanicos: equipe.mecanicos },
      ),
    ];
  });
}

export const MODOS_DA_CORRIDA = [
  'treino',
  'valendo',
  'amigo',
  'link',
  'semana',
  'carreira',
] as const;

export type ModoDaCorrida = (typeof MODOS_DA_CORRIDA)[number];

/** O tipo guardado de cada modo: o amigo (pelo apelido ou pelo link) é desafio. */
export const TIPO_DO_MODO: Record<ModoDaCorrida, TipoDeCorrida> = {
  treino: 'treino',
  valendo: 'ranking',
  amigo: 'desafio',
  link: 'desafio',
  semana: 'semana',
  carreira: 'carreira',
};

/** Largar uma corrida ao vivo: o seu carro, a pista e como você larga. */
export const pedidoDeLargadaSchema = z.object({
  modo: z.enum(MODOS_DA_CORRIDA),
  /** A vaga da garagem com o carro que vai correr. */
  vaga: z
    .number()
    .int()
    .min(0)
    .max(LIMITE_DE_CARROS - 1),
  /** A pista (no link de desafio, vale a do link). */
  circuito: z.string().max(40),
  tamanho: z.enum(Object.keys(TAMANHOS_DA_CORRIDA) as [TamanhoDaCorrida, ...TamanhoDaCorrida[]]),
  pneu: z.enum(COMPOSTOS_DA_CORRIDA),
  motor: z.enum(MODOS_DO_MOTOR),
  /** O clima: fixo ou o da pista (sorteado pela chance de chuva real). */
  clima: z.enum(ESCOLHAS_DE_CLIMA).default('pista'),
  /** O apelido do amigo, no modo amigo. */
  apelido: z.string().max(40).optional(),
  /** O código do link, no modo link. */
  codigo: z.string().max(16).optional(),
  /** Classificação antes da corrida (só o treino pode largar sem). */
  classificacao: z.boolean().optional(),
  /** O acerto do carro (asa, altura e suspensão); sem ele, a equipe acerta. */
  acerto: acertoDoCarroSchema.optional(),
});

export type PedidoDeLargadaDTO = z.infer<typeof pedidoDeLargadaSchema>;

/** A corrida que começou: tudo para mostrar a largada e o id para pedir as voltas. */
export const largadaSchema = corridaAoVivoSchema.extend({
  id: z.string(),
  /** No modo carreira: o GP, o objetivo do chefe de equipe e o rival. */
  carreira: gpNaTelaSchema.optional(),
  /** O tipo da corrida (vem na retomada, para o cartão de corrida pausada). */
  tipo: z.enum(TIPOS_DE_CORRIDA).optional(),
});

export type LargadaDTO = z.infer<typeof largadaSchema>;

/** Como terminou a corrida para você: posição, prêmio, pontos e placar. */
export const fimDaCorridaSchema = z.object({
  /** Id da corrida guardada (corridas entre usuários), para o replay. */
  id: z.string().nullable(),
  tipo: z.enum(TIPOS_DE_CORRIDA),
  /** Sua posição de chegada (1 = venceu) e quantos carros largaram. */
  posicao: z.number().int(),
  total: z.number().int(),
  /** No treino, ganhar a corrida; contra usuário ou amigo, chegar na frente dele. */
  venceu: z.boolean(),
  creditosGanhos: z.number().int(),
  creditos: z.number().int(),
  /** Pontos de ranking que mudaram (só nas corridas valendo). */
  pontosGanhos: z.number().int().nullable(),
  /** O apelido do dono do outro carro de usuário (null no treino). */
  adversario: z.string().nullable(),
  /** Valendo sem ninguém na liga: o piloto do computador que correu contra você. */
  piloto: z.string().optional(),
  /** Você chegou a uma liga nova: o carro dela (se há) e o baú de ouro já aberto. */
  subiuDeLiga: z
    .object({
      liga: z.enum(CATEGORIAS),
      carro: z.string().nullable(),
      abertura: aberturaSchema,
    })
    .optional(),
  /** Contra amigo: vitórias de cada lado nos desafios entre os dois. */
  placar: z.object({ voce: z.number().int(), adversario: z.number().int() }).nullable(),
  /** Na sala ao vivo: a chegada de todos os jogadores, do primeiro ao último. */
  sala: z
    .array(z.object({ apelido: z.string(), posicao: z.number().int(), voce: z.boolean() }))
    .optional(),
  /** No desafio da semana: a tentativa e a melhor até agora. */
  semana: fimDaSemanaSchema.optional(),
  /** Na carreira: os pontos do GP, o objetivo e o campeonato. */
  carreira: fimDoGpSchema.optional(),
  /** Os acertos da corrida, o nível, as missões e a sequência (com conta). */
  recompensas: recompensasDaCorridaSchema.optional(),
  /** Oficina: baús ganhos e a maestria das peças. */
  oficina: oficinaDaCorridaSchema.optional(),
  /** Contratos cumpridos e o duelo com o rival do mês. */
  jornada: jornadaNaCorridaSchema.optional(),
});

export type FimDaCorridaDTO = z.infer<typeof fimDaCorridaSchema>;

export const pedidoDeVoltaSchema = z.object({ decisao: decisaoDaVoltaSchema });

export type PedidoDeVoltaDTO = z.infer<typeof pedidoDeVoltaSchema>;

export const respostaDaVoltaSchema = z.object({
  volta: voltaDaCorridaSchema,
  fim: fimDaCorridaSchema.nullable(),
});

export type RespostaDaVoltaDTO = z.infer<typeof respostaDaVoltaSchema>;

/**
 * Mudar a decisão de uma volta que já chegou e ainda não acabou na tela: o
 * boost na hora (na volta em que o carro está) ou o box e o motor na volta
 * seguinte. Só vale para as duas últimas voltas que andaram.
 */
export const mudancaDaVoltaSchema = z.object({
  volta: z.number().int().min(1).max(100),
  decisao: decisaoDaVoltaSchema.partial(),
});

export type MudancaDaVoltaDTO = z.infer<typeof mudancaDaVoltaSchema>;

/** A decisão de uma volta com a mudança por cima (o que a mudança não diz, fica como estava). */
export function juntarDecisao(
  atual: DecisaoDaVolta | null | undefined,
  mudanca: MudancaDaVoltaDTO['decisao'],
): DecisaoDaVolta {
  const base = atual ?? { box: null, motor: 'normal', boost: false };
  return {
    box: mudanca.box === undefined ? base.box : mudanca.box,
    motor: mudanca.motor ?? base.motor,
    boost: mudanca.boost ?? base.boost,
    ...(mudanca.drs !== undefined
      ? { drs: mudanca.drs }
      : base.drs !== undefined
        ? { drs: base.drs }
        : {}),
    ...((mudanca.ataque ?? base.ataque) ? { ataque: mudanca.ataque ?? base.ataque } : {}),
    ...((mudanca.defesa ?? base.defesa) ? { defesa: mudanca.defesa ?? base.defesa } : {}),
    ...((mudanca.parada ?? base.parada) ? { parada: mudanca.parada ?? base.parada } : {}),
    ...((mudanca.conserto ?? base.conserto) !== undefined
      ? { conserto: (mudanca.conserto ?? base.conserto) as boolean }
      : {}),
    // Overtake de 11 s: a hora vale a do primeiro aperto (não dá para mudar depois).
    ...((base.boost ? base.overtakeEm : (mudanca.overtakeEm ?? base.overtakeEm)) !== undefined
      ? {
          overtakeEm: (base.boost
            ? base.overtakeEm
            : (mudanca.overtakeEm ?? base.overtakeEm)) as number,
        }
      : {}),
  };
}

/** As voltas refeitas, a partir da volta mudada. */
export const respostaDaMudancaSchema = z.object({ voltas: z.array(voltaDaCorridaSchema) });

export type RespostaDaMudancaDTO = z.infer<typeof respostaDaMudancaSchema>;

/** Pular para o fim: as voltas que faltavam (no piloto automático) e o resultado. */
export const respostaDoFimSchema = z.object({
  voltas: z.array(voltaDaCorridaSchema),
  fim: fimDaCorridaSchema,
});

export type RespostaDoFimDTO = z.infer<typeof respostaDoFimSchema>;

/** Pontos de quem corre valendo (a conta inteira fica em carros.ts: nunca cai de liga). */
export const PONTOS_DA_VITORIA = 30;
export const PONTOS_DA_DERROTA = 20;

/** O adversário é sorteado entre quem tem pontos e nota parecidos. */
export const FAIXA_DE_PONTOS = 150;
export const FAIXA_DE_NOTA = 8;

export const DIVISOES = [
  { id: 'kart', nome: 'Kart', minimo: 0 },
  { id: 'f4', nome: 'F4', minimo: 300 },
  { id: 'f3', nome: 'F3', minimo: 600 },
  { id: 'f2', nome: 'F2', minimo: 1000 },
  { id: 'f1', nome: 'F1', minimo: 1500 },
] as const;

export type Divisao = (typeof DIVISOES)[number];

export function divisaoDosPontos(pontos: number): Divisao {
  return [...DIVISOES].reverse().find((divisao) => pontos >= divisao.minimo) ?? DIVISOES[0];
}

/** Quanto falta para a próxima divisão (null na F1). */
export function proximaDivisao(pontos: number) {
  const proxima = DIVISOES.find((divisao) => divisao.minimo > pontos);

  return proxima ? { divisao: proxima, faltam: proxima.minimo - pontos } : null;
}

/** Uma corrida guardada, aberta para qualquer um ver o replay. */
export const corridaGuardadaSchema = z.object({
  id: z.string(),
  tipo: z.enum(['ranking', 'desafio']),
  criadaEm: z.string(),
  /** Apelido de quem largou a corrida (null se a conta foi excluída). */
  piloto: z.string().nullable(),
  adversario: z.string().nullable(),
  /** A corrida inteira, volta a volta (quem largou é o `voce`; o outro usuário, o `rival`). */
  corrida: corridaAoVivoSchema,
  /** Pontos que o piloto ganhou ou perdeu (só no ranking). */
  pontos: z.number().int().nullable(),
});

export type CorridaGuardadaDTO = z.infer<typeof corridaGuardadaSchema>;

/** Uma linha do histórico de corridas do perfil, do ponto de vista do dono. */
export const corridaNoHistoricoSchema = z.object({
  id: z.string(),
  tipo: z.enum(['ranking', 'desafio']),
  criadaEm: z.string(),
  circuito: z.string(),
  /** O apelido do outro lado. */
  contra: z.string().nullable(),
  venceu: z.boolean(),
  /** Quem largou foi o dono do perfil (no ranking, só ele ganha ou perde pontos). */
  largou: z.boolean(),
  pontos: z.number().int().nullable(),
});

export type CorridaNoHistoricoDTO = z.infer<typeof corridaNoHistoricoSchema>;

export const pilotoNoRankingSchema = z.object({
  apelido: z.string(),
  pontos: z.number().int(),
  vitorias: z.number().int(),
  corridas: z.number().int(),
});

export type PilotoNoRankingDTO = z.infer<typeof pilotoNoRankingSchema>;

export const rankingSchema = z.object({ pilotos: z.array(pilotoNoRankingSchema) });

export const TAMANHO_DO_RANKING = 100;

/** Desafios entre a mesma dupla que pagam créditos por dia. */
export const DESAFIOS_PREMIADOS_POR_DUPLA = 3;

/** Por quantos dias um link de desafio vale. */
export const DIAS_DO_LINK_DE_DESAFIO = 7;

/** Criar um link de desafio: o seu carro, a pista e como você larga. */
export const pedidoDeDesafioSchema = pedidoDeLargadaSchema.pick({
  vaga: true,
  circuito: true,
  pneu: true,
  motor: true,
});

export type PedidoDeDesafioDTO = z.infer<typeof pedidoDeDesafioSchema>;

/** Um link de desafio, aberto para quem tem o código. */
export const desafioSchema = z.object({
  codigo: z.string(),
  criador: z.string(),
  circuito: z.string(),
  carro: z.object({ nome: z.string(), equipe: z.string(), nota: z.number().int() }),
  expiraEm: z.string(),
});

export type DesafioDTO = z.infer<typeof desafioSchema>;

/** Antes de cada sessão da classificação: a sua escolha (null = a equipe decide). */
export const pedidoDaClassificacaoSchema = z.object({
  decisao: decisaoDaClassificacaoSchema.nullable(),
});

export type PedidoDaClassificacaoDTO = z.infer<typeof pedidoDaClassificacaoSchema>;

/** O resultado da sessão; depois do Q3, a nova largada (o grid da classificação). */
export const respostaDaClassificacaoSchema = z.object({
  sessao: resultadoDaSessaoSchema,
  largada: voltaDaCorridaSchema.nullable(),
});

export type RespostaDaClassificacaoDTO = z.infer<typeof respostaDaClassificacaoSchema>;

/** A sua reação às luzes: em segundos depois de apagar, ou queimou (apertou antes). */
export const pedidoDaReacaoSchema = z.object({
  reacao: z.number().min(0).max(10).nullable(),
  queimou: z.boolean().default(false),
});

export type PedidoDaReacaoDTO = z.infer<typeof pedidoDaReacaoSchema>;

export const respostaDaReacaoSchema = z.object({
  /** A reação que valeu (null = não apertou: largada média). */
  reacao: z.number().nullable(),
  queimou: z.boolean(),
  /** Segundos ganhos na 1ª volta (negativo = perdidos). */
  ganho: z.number(),
});

export type RespostaDaReacaoDTO = z.infer<typeof respostaDaReacaoSchema>;
