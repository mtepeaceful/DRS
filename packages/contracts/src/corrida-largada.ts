import type { Clima } from './corrida-clima.js';
import type { CarroNaLargada } from './corrida-formatos.js';
import { misturar } from './corrida-interno.js';
import { type Composto, pneuDoClima } from './corrida-regras.js';
import { type CarroNaCorrida, type ModoDoMotor, sorteador } from './corrida.js';
import type { PilotoNaCorrida } from './grid-oficial.js';

/**
 * A largada da corrida ao vivo: o carro pronto, o pneu e a reação às luzes.
 */

/** O pneu da largada pelos jogos que sobraram: o desgaste inicial (%) e o quanto gasta por volta. */
export function pneuDaLargada(jogos: number | undefined): { desgaste: number; gasto: number } {
  if (jogos === undefined || jogos === 1) return { desgaste: 0, gasto: 1 };
  if (jogos <= 0) return { desgaste: 15, gasto: 1 };
  return { desgaste: 0, gasto: jogos === 2 ? 0.88 : 0.8 };
}

/** Reação abaixo disto é antecipação: largada queimada. */
export const REACAO_MINIMA = 0.1;

/** A punição da largada queimada, somada ao tempo no fim da corrida. */
export const PUNICAO_DA_LARGADA = 5;

/** Até aqui (s) depois de apagarem as luzes, quem joga acertou a largada. */
export const JANELA_DA_LARGADA = 0.6;

/** O que a largada certa ganha na 1ª volta (s). */
export const GANHO_DA_LARGADA = 0.3;

/**
 * O efeito da reação às luzes: até 0,6 s ganha 0,3 s; mais devagar perde aos
 * poucos, até 0,5 s; antes de 0,1 s, queimou. Os outros pilotos e as corridas
 * antigas (`facil` falso) seguem a regra de antes: até 0,3 s ganhos abaixo de
 * 0,2 s, nada entre 0,2 e 0,35 s, até 0,5 s perdidos depois disso.
 */
export function efeitoDaReacao(
  reacao: number | null,
  facil = true,
): { ganho: number; queimou: boolean } {
  if (reacao === null) return { ganho: 0, queimou: false };
  if (reacao < REACAO_MINIMA) return { ganho: 0, queimou: true };
  if (facil) {
    if (reacao <= JANELA_DA_LARGADA) return { ganho: GANHO_DA_LARGADA, queimou: false };
    const perdeu = Math.round((reacao - JANELA_DA_LARGADA) * 1000) / 1000;
    return { ganho: -Math.min(0.5, perdeu), queimou: false };
  }
  if (reacao < 0.2)
    return { ganho: Math.round(((0.2 - reacao) / 0.1) * 0.3 * 1000) / 1000, queimou: false };
  if (reacao <= 0.35) return { ganho: 0, queimou: false };
  return { ganho: -Math.min(0.5, Math.round((reacao - 0.35) * 1000) / 1000), queimou: false };
}

/** A sorte da classificação e das luzes (mesma semente da corrida, outros canais). */
export function sorteDaSemente(semente: number, ...partes: number[]) {
  return sorteador(misturar(semente, ...partes));
}

/** Um carro de corrida (da garagem ou oficial) pronto para a largada ao vivo. */
export function paraLargada(
  carro: CarroNaCorrida,
  pneu: Composto,
  motor: ModoDoMotor,
  extras: { piloto?: PilotoNaCorrida | undefined; mecanicos?: number | undefined } = {},
): CarroNaLargada {
  return {
    id: carro.id,
    nome: carro.nome,
    equipe: carro.equipe,
    atributos: carro.atributos,
    ...(carro.montagem ? { montagem: carro.montagem } : {}),
    pneu,
    motor,
    ...(carro.acerto ? { acerto: carro.acerto } : {}),
    ...(extras.piloto ? { piloto: extras.piloto } : {}),
    ...(extras.mecanicos === undefined ? {} : { mecanicos: extras.mecanicos }),
    ...(carro.pintura ? { pintura: carro.pintura } : {}),
    ...(carro.veiculo ? { veiculo: carro.veiculo } : {}),
    ...(carro.adesivos ? { adesivos: carro.adesivos } : {}),
    ...(carro.kit ? { kit: carro.kit } : {}),
    ...(carro.capacete ? { capacete: carro.capacete } : {}),
    ...(carro.traje ? { traje: carro.traje } : {}),
    ...(carro.modificadores ? { modificadores: carro.modificadores } : {}),
  };
}

/** O pneu de largada de um carro automático: no seco, quase sempre médio; na chuva, o certo. */
export function pneuDeLargada(semente: number, indice: number, clima: Clima = 'seco'): Composto {
  const certo = pneuDoClima(clima);
  if (certo) return certo;
  const sorte = sorteador(misturar(semente, indice, 7))();
  return sorte < 0.25 ? 'macio' : sorte < 0.85 ? 'medio' : 'duro';
}
