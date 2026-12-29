import type { VoltaDaCorrida } from '@drs/contracts';
import { type Acontecimento, acontecimentosDaVolta } from '../ao-vivo/acontecimentos';
import { melhoresMomentos, type TipoDeMomento, tipoDoMomento } from '../ao-vivo/melhoresMomentos';
import {
  ARRANQUE,
  type MapaDaVolta,
  ordemNaTela,
  posicaoNoRelogio,
  tempoEm,
} from '../ao-vivo/relogio';

/**
 * O diretor do replay: escolhe o que mostrar (os trechos da corrida) e de onde (a câmera de
 * cada plano), como numa transmissão. Só conta: não conhece a cena, e o mesmo trecho dá
 * sempre os mesmos cortes.
 */

export type CameraDoReplay = 'beira' | 'drone' | 'capacete' | 'tcam' | 'chase';

export interface Trecho {
  /** De quando até quando, no relógio da corrida (s). */
  de: number;
  ate: number;
  /** A hora do lance (sem ela, é só a corrida andando). */
  instante?: number;
  carro: number;
  alvo?: number;
  volta: number;
  tipo: TipoDeMomento | 'erro' | 'dano' | 'largada' | 'chegada' | 'ao-vivo';
}

export interface Plano {
  de: number;
  ate: number;
  camera: CameraDoReplay;
}

export interface CorridaDoReplay {
  voltas: readonly VoltaDaCorrida[];
  tempoDaVolta: number;
  mapa?: MapaDaVolta | undefined;
}

/** Quanto se vê antes e depois do lance (s). */
const ANTES = 6;
const DEPOIS = 4;
/** O replay pedido no meio da corrida: os últimos segundos, ou o seu último lance até ali. */
const ULTIMOS = 12;
const LANCE_RECENTE = 45;
const LANCES_NO_FIM = 4;

const onde = ({ voltas, tempoDaVolta, mapa }: CorridaDoReplay, carro: number, t: number) =>
  posicaoNoRelogio(voltas, carro, t, tempoDaVolta, mapa).progresso;

/** A hora em que `carro` passou `alvo` de vez nesta volta (null: não dá para achar). */
export function horaDaUltrapassagem(
  corrida: CorridaDoReplay,
  volta: number,
  carro: number,
  alvo: number,
) {
  const de = tempoEm(corrida.voltas, carro, volta - 1);
  const ate = tempoEm(corrida.voltas, carro, volta);
  if (de === null || ate === null) return null;
  const naFrente = (t: number) => onde(corrida, carro, t) - onde(corrida, alvo, t);
  // De trás para a frente: vale a última troca, a que ficou.
  if (naFrente(ate) <= 0) return null;
  for (let t = ate; t > de; t -= 0.5) {
    if (naFrente(t - 0.5) > 0) continue;
    let a = t - 0.5;
    let b = t;
    for (let k = 0; k < 12; k += 1) {
      const m = (a + b) / 2;
      if (naFrente(m) > 0) b = m;
      else a = m;
    }
    return b;
  }
  return null;
}

function trechoDoLance(
  instante: number,
  volta: number,
  tipo: Trecho['tipo'],
  carro: number,
  alvo?: number,
): Trecho {
  return {
    de: Math.max(-ARRANQUE, instante - ANTES),
    ate: instante + DEPOIS,
    instante,
    carro,
    ...(alvo === undefined ? {} : { alvo }),
    volta,
    tipo,
  };
}

/** Quem está na frente em `t`. */
function liderEm(corrida: CorridaDoReplay, t: number) {
  const { voltas, tempoDaVolta, mapa } = corrida;
  const posicoes = (voltas[0]?.carros ?? []).map((_, carro) =>
    posicaoNoRelogio(voltas, carro, t, tempoDaVolta, mapa),
  );
  return ordemNaTela(posicoes)[0] ?? 0;
}

/** O pedaço da corrida que mostra um acontecimento (null: não dá para ver nada nele). */
export function trechoDoAcontecimento(
  corrida: CorridaDoReplay,
  { evento, volta, em }: Acontecimento,
): Trecho | null {
  const tipo =
    evento.tipo === 'erro' || evento.tipo === 'dano' ? evento.tipo : tipoDoMomento(evento);
  if (!tipo || tipo === 'volta-mais-rapida' || tipo === 'punicao') return null;
  const { carro, alvo } = evento;
  if (tipo === 'ultrapassagem') {
    if (carro === undefined || alvo === undefined) return null;
    const hora = horaDaUltrapassagem(corrida, volta, carro, alvo);
    return hora === null ? null : trechoDoLance(hora, volta, tipo, carro, alvo);
  }
  if (carro === undefined) return trechoDoLance(em, volta, tipo, liderEm(corrida, em));
  // A bandeira mostra o que a causou.
  if (tipo === 'safety-car' || tipo === 'vsc' || tipo === 'bandeira-vermelha') {
    const causa = acontecimentosDaVolta(corrida, volta).find(
      ({ evento: outro }) =>
        outro.carro === carro && ['batida', 'quebra', 'furo', 'dano'].includes(outro.tipo),
    );
    return trechoDoLance(causa?.em ?? em, volta, tipo, carro);
  }
  const toque = corrida.voltas[volta]?.eventos.find(
    (outro) => outro.tipo === 'toque' && (outro.carro === carro || outro.alvo === carro),
  );
  const outro = alvo ?? (toque?.carro === carro ? toque.alvo : toque?.carro);
  return trechoDoLance(em, volta, tipo, carro, outro);
}

const SO_LANCES = new Set<TipoDeMomento>(['ultrapassagem', 'batida', 'quebra', 'furo', 'toque']);

/** Os lances com hora certa, em ordem de corrida. `naCena`: os carros que o 3D tem. */
function lances(
  corrida: CorridaDoReplay,
  voce: number,
  naCena: (carro: number) => boolean,
  limite: number,
) {
  const lista: Trecho[] = [];
  for (const { tipo, volta, carro, evento } of melhoresMomentos(corrida.voltas, voce, limite)) {
    if (!SO_LANCES.has(tipo) || carro === undefined || !naCena(carro)) continue;
    const quando = acontecimentosDaVolta(corrida, volta).find((item) => item.evento === evento);
    const trecho = quando && trechoDoAcontecimento(corrida, quando);
    if (trecho) lista.push(trecho);
  }
  return lista.sort((a, b) => a.de - b.de);
}

/** O replay pedido durante a corrida: o último lance do carro em foco, ou os últimos segundos. */
export function trechoAoVivo(corrida: CorridaDoReplay, foco: number, agora: number): Trecho {
  const ultimo = lances(corrida, foco, (carro) => carro === foco, 60)
    // A volta que está na tela já veio inteira do motor: o que ainda não aconteceu não conta.
    .findLast((t) => t.instante !== undefined && t.instante + 1 < agora);
  if (ultimo?.instante !== undefined && agora - ultimo.instante < LANCE_RECENTE)
    return { ...ultimo, ate: Math.min(agora, ultimo.ate) };
  return {
    de: Math.max(-ARRANQUE, agora - ULTIMOS),
    ate: agora,
    carro: foco,
    volta: Math.max(1, Math.floor(onde(corrida, foco, agora)) + 1),
    tipo: 'ao-vivo',
  };
}

/** Os melhores momentos no fim: a largada, os lances e a sua chegada. */
export function trechosDaCorrida(
  corrida: CorridaDoReplay,
  voce: number,
  naCena: (carro: number) => boolean = () => true,
): Trecho[] {
  const { voltas } = corrida;
  const trechos: Trecho[] = [
    { de: -ARRANQUE, ate: 8, carro: voce, volta: 1, tipo: 'largada' },
    ...lances(corrida, voce, naCena, 12)
      // Os seus primeiro; o resto completa.
      .sort((a, b) => Number(ehSeu(b, voce)) - Number(ehSeu(a, voce)))
      .slice(0, LANCES_NO_FIM)
      .sort((a, b) => a.de - b.de),
  ];
  const ultima = voltas.length - 1;
  // Quem abandonou vê a chegada do vencedor.
  const chega = [voce, ...(voltas.at(-1)?.ordem ?? [])].find(
    (carro) => naCena(carro) && tempoEm(voltas, carro, ultima) !== null,
  );
  const fim = chega === undefined ? null : tempoEm(voltas, chega, ultima);
  if (chega !== undefined && fim !== null && ultima > 0)
    trechos.push(trechoDoLance(fim, ultima, 'chegada', chega));
  // Dois lances colados: o de depois começa onde o de antes acabou.
  return trechos
    .map((t, i) => ({ ...t, de: Math.max(t.de, trechos[i - 1]?.ate ?? -Infinity) }))
    .filter((t) => t.ate - t.de > 2);
}
const ehSeu = (t: Trecho, voce: number) => t.carro === voce || t.alvo === voce;

/** As câmeras de cada trecho, sem repetir duas seguidas. `vez` varia de um trecho para o outro. */
export function roteiro(trecho: Trecho, vez: number, temTcam = true): Plano[] {
  const { de, ate, instante } = trecho;
  const preso: CameraDoReplay = temTcam ? 'tcam' : 'chase';
  const par = vez % 2 === 0;
  if (instante === undefined) {
    const ordem: CameraDoReplay[] = par
      ? ['drone', preso, 'beira', 'capacete']
      : ['beira', 'capacete', 'drone', preso];
    const quantos = Math.max(1, Math.min(ordem.length, Math.round((ate - de) / 3)));
    const dura = (ate - de) / quantos;
    return ordem
      .slice(0, quantos)
      .map((camera, k) => ({ de: de + k * dura, ate: de + (k + 1) * dura, camera }));
  }
  // O lance inteiro num plano só, de fora do carro: é onde se entende o que aconteceu.
  const planos: Plano[] = [
    { de, ate: instante - 2.4, camera: par ? 'capacete' : preso },
    { de: instante - 2.4, ate: instante + 1.8, camera: par ? 'beira' : 'drone' },
    { de: instante + 1.8, ate, camera: par ? 'drone' : 'chase' },
  ];
  return planos
    .map((p) => ({ ...p, de: Math.max(p.de, de), ate: Math.min(p.ate, ate) }))
    .filter((p) => p.ate - p.de > 0.4)
    .map((p, k, lista) => ({ ...p, de: k ? (lista[k - 1]?.ate ?? p.de) : de }));
}

const CAMERA_LENTA = 0.4;
/** Quanto a corrida anda por segundo de tela: câmera lenta em volta do lance. */
export function ritmoDoReplay({ instante }: Trecho, t: number) {
  if (instante === undefined) return 1;
  const longe = Math.max(0, Math.abs(t - instante) - 0.5);
  const k = Math.min(1, longe / 0.8);
  return CAMERA_LENTA + (1 - CAMERA_LENTA) * k * k * (3 - 2 * k);
}
