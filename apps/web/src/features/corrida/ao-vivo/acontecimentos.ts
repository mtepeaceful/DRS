import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';
import { ARRANQUE, type MapaDaVolta, posicaoNoRelogio, tempoEm } from './relogio';

/**
 * A hora certa de cada coisa. O motor entrega a volta inteira de uma vez, com tudo o que vai
 * acontecer nela; aqui sai em que segundo da corrida cada evento acontece, para a tela só
 * contar (faixa, rádio, bandeira, "Fora") quando o carro chega lá.
 */

export interface TemposDaCorrida {
  voltas: readonly VoltaDaCorrida[];
  tempoDaVolta: number;
  mapa?: MapaDaVolta | undefined;
}

export interface Acontecimento {
  id: string;
  evento: EventoAoVivo;
  /** A volta de quem fez o evento e o relógio da corrida (s) em que acontece. */
  volta: number;
  em: number;
}

/** A direção de prova leva um instante para chamar a bandeira (s). */
const ATE_A_BANDEIRA = 3;
/** Uma amarela que começou no fim da volta do líder ainda aparece por este tempo (s). */
const RESTO_DA_AMARELA = 25;

type Deslizes = NonNullable<VoltaDaCorrida['carros'][number]['deslizes']>;

/** A batida, a quebra e o pneu desfeito: o carro não volta. */
export const tiraDaCorrida = ({ tipo, forte }: EventoAoVivo) =>
  tipo === 'batida' || tipo === 'quebra' || (tipo === 'furo' && Boolean(forte));

const tipoEm = (lista: Deslizes | undefined, tipos: readonly string[]) =>
  lista?.findLast((d) => tipos.includes(d.tipo))?.em;

/** Quando a volta `numero` começa para o líder. */
function comecoDaVolta({ voltas }: TemposDaCorrida, numero: number) {
  if (numero <= 0) return -ARRANQUE;
  const tempos = (voltas[numero - 1]?.carros ?? []).flatMap(({ tempo }) =>
    tempo === null ? [] : [tempo],
  );
  return tempos.length ? Math.min(...tempos) : 0;
}

/** Num toque o motor não diz a hora: vale o momento em que os dois passam mais perto. */
function horaDoToque(corrida: TemposDaCorrida, numero: number, a: number, b: number) {
  const { voltas, tempoDaVolta, mapa } = corrida;
  const de = Math.max(tempoEm(voltas, a, numero - 1) ?? 0, tempoEm(voltas, b, numero - 1) ?? 0);
  let hora = de;
  let menor = Infinity;
  for (let k = 1; k < 24; k += 1) {
    const t = de + (tempoDaVolta * k) / 24;
    const d = Math.abs(
      posicaoNoRelogio(voltas, a, t, tempoDaVolta, mapa).progresso -
        posicaoNoRelogio(voltas, b, t, tempoDaVolta, mapa).progresso,
    );
    if (d < menor) {
      menor = d;
      hora = t;
    }
  }
  return hora;
}

function horaDoEvento(
  corrida: TemposDaCorrida,
  numero: number,
  evento: EventoAoVivo,
  incidente: (carro: number) => number | undefined,
): number {
  const { voltas, tempoDaVolta } = corrida;
  const volta = voltas[numero];
  const k = evento.carro ?? -1;
  const carro = volta?.carros[k];
  const lider = comecoDaVolta(corrida, numero);
  const comeco = tempoEm(voltas, k, numero - 1) ?? lider;
  const fim = carro?.tempo ?? comeco + tempoDaVolta;
  const erros = carro?.deslizes;
  switch (evento.tipo) {
    case 'batida':
    case 'quebra':
      // Corridas antigas: o carro some no meio da volta.
      return tipoEm(erros, ['batida', 'parou']) ?? comeco + tempoDaVolta / 2;
    case 'furo':
      return evento.forte
        ? (tipoEm(erros, ['batida', 'parou']) ?? comeco + tempoDaVolta / 2)
        : comeco;
    case 'erro':
      return tipoEm(erros, ['rodada']) ?? comeco + (evento.onde ?? 0.5) * tempoDaVolta;
    case 'dano':
      return tipoEm(erros, ['muro']) ?? comeco + (evento.onde ?? 0.5) * tempoDaVolta;
    case 'toque': {
      const { alvo = -1 } = evento;
      const bateu = [k, alvo].map((c) => tipoEm(volta?.carros[c]?.deslizes, ['batida']));
      return bateu.find((em) => em !== undefined) ?? horaDoToque(corrida, numero, k, alvo);
    }
    case 'ultrapassagem':
    case 'tentativa': {
      const { setor } = evento;
      if (setor === undefined) return fim;
      return setor === 3
        ? fim
        : (carro?.parciais?.[setor - 1] ?? comeco + (fim - comeco) * (setor / 3));
    }
    case 'overtake':
      return carro?.overtake?.[0] ?? comeco;
    case 'parada':
      return comeco + (carro?.box ?? 0);
    case 'peca':
    case 'bateria':
    case 'combustivel':
      return incidente(k) ?? fim;
    case 'volta-mais-rapida':
    case 'punicao':
      return Math.max(...(volta?.carros ?? []).map(({ tempo }) => tempo ?? 0));
    case 'drs-habilitado':
    case 'drs-desabilitado':
      return comecoDaVolta(corrida, numero + 1);
    case 'bandeira-azul':
    case 'boost':
    case 'drs':
    case 'largada-queimada':
      return comeco;
    case 'vsc':
    case 'safety-car':
    case 'bandeira-vermelha':
      return incidente(k) === undefined ? lider : (incidente(k) ?? lider) + ATE_A_BANDEIRA;
    default:
      return lider;
  }
}

interface Guardada {
  antes: VoltaDaCorrida | undefined;
  lista: Acontecimento[];
}
const GUARDADAS = new WeakMap<VoltaDaCorrida, Guardada>();

/** Os eventos de uma volta com a hora de cada um, na ordem do motor. */
export function acontecimentosDaVolta(corrida: TemposDaCorrida, numero: number): Acontecimento[] {
  const volta = corrida.voltas[numero];
  if (!volta) return [];
  const antes = corrida.voltas[numero - 1];
  const guardada = GUARDADAS.get(volta);
  if (guardada && guardada.antes === antes) return guardada.lista;
  const incidentes = new Map<number, number>();
  const incidente = (carro: number) => incidentes.get(carro);
  for (const evento of volta.eventos) {
    if (evento.carro === undefined) continue;
    const { tipo } = evento;
    if (tiraDaCorrida(evento) || tipo === 'erro' || tipo === 'dano')
      incidentes.set(evento.carro, horaDoEvento(corrida, numero, evento, incidente));
  }
  const lista = volta.eventos.map((evento, ordem) => ({
    id: `${numero}-${evento.tipo}-${ordem}`,
    evento,
    volta: numero,
    em: horaDoEvento(corrida, numero, evento, incidente),
  }));
  GUARDADAS.set(volta, { antes, lista });
  return lista;
}

/** Tudo o que já aconteceu até `t`, em ordem de relógio. */
export function acontecimentosAte(corrida: TemposDaCorrida, t: number): Acontecimento[] {
  return corrida.voltas
    .flatMap((_, numero) => acontecimentosDaVolta(corrida, numero))
    .filter(({ em }) => em <= t)
    .sort((a, b) => a.em - b.em);
}

/** O fim da linha de um carro (null: ainda não bateu nem quebrou no que se sabe). */
export function abandonoDe(corrida: TemposDaCorrida, carro: number): Acontecimento | null {
  const { voltas } = corrida;
  if (voltas.at(-1)?.carros[carro]?.tempo !== null) return null;
  const numero = voltas.findIndex((volta) => volta.carros[carro]?.tempo === null);
  return (
    acontecimentosDaVolta(corrida, numero).findLast(
      ({ evento }) => evento.carro === carro && tiraDaCorrida(evento),
    ) ?? null
  );
}

const PEDE_AMARELA = new Set<EventoAoVivo['tipo']>(['erro', 'dano', 'batida', 'quebra', 'furo']);
const inicioDaAmarela = (corrida: TemposDaCorrida, numero: number) => {
  const horas = acontecimentosDaVolta(corrida, numero).flatMap(({ evento, em }) =>
    PEDE_AMARELA.has(evento.tipo) &&
    evento.situacao !== 'box' &&
    (evento.tipo !== 'furo' || evento.forte)
      ? [em]
      : [],
  );
  return horas.length ? Math.min(...horas) : -Infinity;
};
/** A hora em que chamaram a neutralização que vale na volta `numero`. */
function chamadaDaNeutralizacao(corrida: TemposDaCorrida, numero: number) {
  for (let v = numero; v >= Math.max(0, numero - 8); v -= 1) {
    const chamada = acontecimentosDaVolta(corrida, v).find(({ evento }) =>
      ['vsc', 'safety-car', 'bandeira-vermelha'].includes(evento.tipo),
    );
    if (chamada) return chamada.em;
  }
  return -Infinity;
}

/**
 * A bandeira da pista em `t`, com o líder na volta `numero`: a do motor vale para a volta
 * inteira, mas só aparece depois do incidente que a chamou.
 */
export function bandeiraEm(corrida: TemposDaCorrida, numero: number, t: number) {
  const volta = corrida.voltas[numero];
  const antes = corrida.voltas[numero - 1];
  const bandeira = volta?.bandeira;
  const verde = { bandeira: bandeira && ('verde' as const), trecho: undefined };
  if (bandeira === 'amarela' && t >= inicioDaAmarela(corrida, numero))
    return { bandeira, trecho: volta?.trecho };
  if (bandeira === 'vsc' || bandeira === 'sc' || bandeira === 'vermelha')
    return t >= chamadaDaNeutralizacao(corrida, numero)
      ? { bandeira, trecho: volta?.trecho }
      : verde;
  // O carro de trás bateu quando o líder já tinha aberto a volta seguinte.
  if (antes?.bandeira === 'amarela') {
    const em = inicioDaAmarela(corrida, numero - 1);
    if (em > comecoDaVolta(corrida, numero) && t >= em && t < em + RESTO_DA_AMARELA)
      return { bandeira: 'amarela' as const, trecho: antes.trecho };
  }
  return verde;
}
