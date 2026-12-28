import {
  CONTRATOS_ATIVOS,
  type ContratoDTO,
  contratoCumprido,
  contratosIniciais,
  DIVISAO_INICIAL,
  MINIMO_DE_DUELOS,
  PREMIO_DO_RIVAL,
  type ResultadoParaContrato,
  type RivalDTO,
  sortearContrato,
  TROCAS_POR_DIA,
  type VoltaDaCorrida,
} from '@drs/contracts';
import type { JornadaGuardada } from '../ports/corrida-repository.js';

/** Duelos guardados do rival do mês (os mais novos). */
const DUELOS_GUARDADOS = 10;
/** Meses anteriores guardados. */
const MESES_GUARDADOS = 6;

/** A jornada de quem nunca correu: o Kart liberado e 3 contratos. */
export function jornadaNova(usuarioId: string, hoje: string): JornadaGuardada {
  return {
    divisao: DIVISAO_INICIAL,
    contratos: {
      ativos: contratosIniciais(`${usuarioId}:${hoje}`),
      dia: hoje,
      trocas: 0,
      cumpridos: 0,
    },
    rival: null,
  };
}

/** Trocas de contrato que ainda dá para fazer hoje. */
export function trocasRestantes(jornada: JornadaGuardada, hoje: string) {
  return jornada.contratos.dia === hoje
    ? Math.max(0, TROCAS_POR_DIA - jornada.contratos.trocas)
    : TROCAS_POR_DIA;
}

/** Troca um contrato por outro sorteado (uma vez por dia). */
export function trocarContrato(
  jornada: JornadaGuardada,
  id: string,
  hoje: string,
  semente: string,
): JornadaGuardada | null {
  if (trocasRestantes(jornada, hoje) <= 0) return null;
  const indice = jornada.contratos.ativos.findIndex((contrato) => contrato.id === id);
  if (indice < 0) return null;
  const fora = jornada.contratos.ativos.map((contrato) => contrato.tipo);
  const novo = sortearContrato(semente, fora);
  const ativos = [...jornada.contratos.ativos];
  ativos[indice] = novo;
  const trocas = jornada.contratos.dia === hoje ? jornada.contratos.trocas + 1 : 1;
  return { ...jornada, contratos: { ...jornada.contratos, ativos, dia: hoje, trocas } };
}

/** O resultado da corrida para conferir os contratos. */
export function resultadoParaContrato(
  historico: readonly VoltaDaCorrida[],
  chegada: readonly number[],
  grid: readonly number[],
  circuito: string,
  rival: number | null,
): ResultadoParaContrato {
  const ultima = historico.at(-1);
  const eventos = historico.flatMap((volta) => volta.eventos);
  const posicao = chegada.indexOf(0) + 1;
  return {
    posicao,
    largou: grid.indexOf(0) + 1 || posicao,
    circuito,
    choveu: historico.some((volta) => volta.chuva),
    voltaMaisRapida: Boolean(
      ultima?.eventos.some((evento) => evento.tipo === 'volta-mais-rapida' && evento.carro === 0),
    ),
    ultrapassagens: eventos.filter(
      (evento) => evento.tipo === 'ultrapassagem' && evento.carro === 0,
    ).length,
    paradas: eventos.filter((evento) => evento.tipo === 'parada' && evento.carro === 0).length,
    abandonou: (ultima?.carros[0]?.tempo ?? null) === null,
    frenteDoRival: rival === null || rival < 0 ? null : chegada.indexOf(0) < chegada.indexOf(rival),
    carros: chegada.length,
  };
}

/** Confere os contratos: os cumpridos pagam e dão lugar a outros. */
export function conferirContratos(
  jornada: JornadaGuardada,
  resultado: ResultadoParaContrato,
  semente: string,
) {
  const cumpridos: ContratoDTO[] = [];
  const ativos: ContratoDTO[] = [];
  for (const contrato of jornada.contratos.ativos) {
    if (contratoCumprido(contrato, resultado)) cumpridos.push(contrato);
    else ativos.push(contrato);
  }
  for (let k = 0; ativos.length < CONTRATOS_ATIVOS && k < 20; k += 1) {
    ativos.push(
      sortearContrato(
        `${semente}:${k}`,
        ativos.map((contrato) => contrato.tipo),
      ),
    );
  }
  return {
    jornada: {
      ...jornada,
      contratos: {
        ...jornada.contratos,
        ativos,
        cumpridos: jornada.contratos.cumpridos + cumpridos.length,
      },
    },
    cumpridos,
    creditos: cumpridos.reduce((soma, contrato) => soma + contrato.creditos, 0),
  };
}

/**
 * Vira o mês do rival: o placar do mês que acabou vai para os anteriores (e
 * paga o prêmio se você venceu com duelos suficientes). Amigo continua o
 * mesmo; piloto do grid é sorteado de novo (null aqui). `fechar`: antes da hora.
 */
export function virarMesDoRival(rival: RivalDTO | null, temporada: string, fechar = false) {
  if (!rival || (rival.temporada === temporada && !fechar)) {
    return { rival, premio: 0, anteriores: rival?.anteriores ?? [] };
  }
  const duelos = rival.vitorias + rival.derrotas;
  const premio =
    duelos >= MINIMO_DE_DUELOS && rival.vitorias > rival.derrotas ? PREMIO_DO_RIVAL : 0;
  // Trocado antes da hora sem nenhum duelo: não há o que guardar.
  if (duelos === 0 && rival.temporada === temporada) {
    return { rival: null, premio, anteriores: rival.anteriores };
  }
  const anteriores = [
    {
      temporada: rival.temporada,
      nome: rival.nome,
      vitorias: rival.vitorias,
      derrotas: rival.derrotas,
      premio,
    },
    ...rival.anteriores,
  ].slice(0, MESES_GUARDADOS);
  if (rival.tipo === 'amigo') {
    return {
      rival: { ...rival, temporada, vitorias: 0, derrotas: 0, duelos: [], anteriores },
      premio,
      anteriores,
    };
  }
  return { rival: null, premio, anteriores };
}

/** Um rival novo do mês (piloto do grid ou amigo), com o histórico dos meses anteriores. */
export function rivalNovo(
  dados: Pick<RivalDTO, 'id' | 'nome' | 'equipe' | 'tipo'>,
  temporada: string,
  anteriores: RivalDTO['anteriores'] = [],
): RivalDTO {
  return { ...dados, temporada, vitorias: 0, derrotas: 0, duelos: [], anteriores };
}

/** Soma um duelo contra o rival. */
export function somarDuelo(
  rival: RivalDTO,
  duelo: { quando: string; circuito: string; voce: number; ele: number },
): RivalDTO {
  const venceu = duelo.voce < duelo.ele;
  return {
    ...rival,
    vitorias: rival.vitorias + (venceu ? 1 : 0),
    derrotas: rival.derrotas + (venceu ? 0 : 1),
    duelos: [duelo, ...rival.duelos].slice(0, DUELOS_GUARDADOS),
  };
}
