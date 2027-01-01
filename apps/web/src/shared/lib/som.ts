import { useSyncExternalStore } from 'react';

/**
 * Os sons das recompensas (receber prêmio, subir de nível, abrir baú), feitos na
 * hora pelo navegador: nenhum arquivo para baixar. Não têm relação com o som da
 * corrida. Quem prefere silêncio desliga no alto-falante e a escolha fica guardada.
 */

const CHAVE = 'drs:som-dos-premios';
const ouvintes = new Set<() => void>();

function lerEscolha() {
  try {
    return localStorage.getItem(CHAVE) !== 'desligado';
  } catch {
    return true;
  }
}

let ligado = typeof window === 'undefined' || lerEscolha();
let contexto: AudioContext | null = null;
let saida: GainNode | null = null;

export function somLigado() {
  return ligado;
}

export function trocarSom() {
  ligado = !ligado;
  try {
    localStorage.setItem(CHAVE, ligado ? 'ligado' : 'desligado');
  } catch {
    // Sem armazenamento: vale até fechar a página.
  }
  for (const avisar of ouvintes) avisar();
  if (ligado) tocarMoedas(1);
}

export function useSom() {
  return useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => ouvintes.delete(avisar);
    },
    somLigado,
    () => true,
  );
}

/** Prepara o áudio e passa a hora de agora. Sem áudio (ou bloqueado), fica quieto. */
function tocar(fazer: (audio: AudioContext, destino: AudioNode, agora: number) => void) {
  if (!ligado || typeof AudioContext === 'undefined') return;
  try {
    if (!contexto || !saida) {
      contexto = new AudioContext();
      saida = contexto.createGain();
      saida.gain.value = 0.5;
      // Vários sons juntos não estouram.
      saida.connect(contexto.createDynamicsCompressor()).connect(contexto.destination);
    }
    if (contexto.state === 'suspended') void contexto.resume();
    fazer(contexto, saida, contexto.currentTime + 0.01);
  } catch {
    // Sem som: a animação continua.
  }
}

interface Nota {
  frequencia: number;
  /** Quando toca, em segundos a partir do começo. */
  em: number;
  dura: number;
  volume: number;
  tipo?: OscillatorType;
  /** Para onde a nota escorrega. */
  ate?: number;
}

function nota(
  audio: AudioContext,
  destino: AudioNode,
  agora: number,
  { frequencia, em, dura, volume, tipo = 'triangle', ate }: Nota,
) {
  const comeca = agora + em;
  const oscilador = audio.createOscillator();
  const ganho = audio.createGain();
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(frequencia, comeca);
  if (ate) oscilador.frequency.exponentialRampToValueAtTime(ate, comeca + dura);
  ganho.gain.setValueAtTime(0.0001, comeca);
  ganho.gain.exponentialRampToValueAtTime(volume, comeca + 0.008);
  ganho.gain.exponentialRampToValueAtTime(0.0001, comeca + dura);
  oscilador.connect(ganho).connect(destino);
  oscilador.start(comeca);
  oscilador.stop(comeca + dura + 0.02);
}

/** Um sopro de ruído filtrado: o estouro do baú e o brilho. */
function sopro(
  audio: AudioContext,
  destino: AudioNode,
  agora: number,
  {
    em,
    dura,
    volume,
    de,
    ate,
    cresce = false,
  }: { em: number; dura: number; volume: number; de: number; ate: number; cresce?: boolean },
) {
  const amostras = audio.createBuffer(1, Math.ceil(audio.sampleRate * dura), audio.sampleRate);
  const canal = amostras.getChannelData(0);
  for (let k = 0; k < canal.length; k += 1) canal[k] = Math.random() * 2 - 1;
  const fonte = audio.createBufferSource();
  const filtro = audio.createBiquadFilter();
  const ganho = audio.createGain();
  const comeca = agora + em;
  fonte.buffer = amostras;
  filtro.type = 'bandpass';
  filtro.Q.value = 0.8;
  filtro.frequency.setValueAtTime(de, comeca);
  filtro.frequency.exponentialRampToValueAtTime(ate, comeca + dura);
  ganho.gain.setValueAtTime(cresce ? 0.0001 : volume, comeca);
  ganho.gain.exponentialRampToValueAtTime(cresce ? volume : 0.0001, comeca + dura);
  fonte.connect(filtro).connect(ganho).connect(destino);
  fonte.start(comeca);
}

/** A escala que sempre soa bem (pentatônica maior), subindo. */
const ESCALA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

function tom(semitons: number, base = 523.25) {
  return base * 2 ** (semitons / 12);
}

/** Moedas caindo no bolso: cada recebida em seguida (`combo`) soa mais aguda. */
export function tocarMoedas(combo = 1, quantas = 7) {
  tocar((audio, destino, agora) => {
    const sobe = Math.min(combo - 1, 6) * 2;
    nota(audio, destino, agora, {
      frequencia: 150,
      ate: 55,
      em: 0,
      dura: 0.18,
      volume: 0.5,
      tipo: 'sine',
    });
    for (let k = 0; k < quantas; k += 1) {
      const frequencia = tom((ESCALA[k % ESCALA.length] ?? 0) + sobe, 784);
      nota(audio, destino, agora, { frequencia, em: k * 0.055, dura: 0.22, volume: 0.16 });
      nota(audio, destino, agora, {
        frequencia: frequencia * 2.76,
        em: k * 0.055,
        dura: 0.1,
        volume: 0.045,
        tipo: 'sine',
      });
    }
    const fim = quantas * 0.055 + 0.04;
    for (const semitons of [0, 4, 7, 12]) {
      nota(audio, destino, agora, {
        frequencia: tom(semitons + sobe),
        em: fim,
        dura: 0.7,
        volume: 0.09,
      });
    }
    sopro(audio, destino, agora, { em: fim, dura: 0.4, volume: 0.05, de: 5000, ate: 9000 });
  });
}

/** A fanfarra do nível novo. */
export function tocarNivel(espera = 0) {
  tocar((audio, destino, agora) => {
    [0, 4, 7, 12].forEach((semitons, k) =>
      nota(audio, destino, agora, {
        frequencia: tom(semitons, 392),
        em: espera + k * 0.11,
        dura: 0.2,
        volume: 0.13,
        tipo: 'sawtooth',
      }),
    );
    for (const semitons of [12, 16, 19, 24]) {
      nota(audio, destino, agora, {
        frequencia: tom(semitons, 392),
        em: espera + 0.46,
        dura: 1.1,
        volume: 0.08,
      });
    }
    sopro(audio, destino, agora, {
      em: espera + 0.46,
      dura: 0.8,
      volume: 0.09,
      de: 3000,
      ate: 9000,
    });
  });
}

/** O baú treme: um ronco que cresce até abrir. */
export function tocarTremor(dura = 0.8) {
  tocar((audio, destino, agora) => {
    sopro(audio, destino, agora, { em: 0, dura, volume: 0.22, de: 120, ate: 1400, cresce: true });
    nota(audio, destino, agora, {
      frequencia: 70,
      ate: 240,
      em: 0,
      dura,
      volume: 0.2,
      tipo: 'sawtooth',
    });
  });
}

/** O item aparece: quanto mais raro (0 a 4), maior o estouro e mais longo o acorde. */
export function tocarRevelacao(raridade: number) {
  tocar((audio, destino, agora) => {
    const forca = Math.max(0, Math.min(4, raridade));
    nota(audio, destino, agora, {
      frequencia: 180,
      ate: 45,
      em: 0,
      dura: 0.18 + forca * 0.06,
      volume: 0.3 + forca * 0.08,
      tipo: 'sine',
    });
    const notas = [0, 7, 12, 16, 19, 24].slice(0, 2 + forca);
    notas.forEach((semitons, k) =>
      nota(audio, destino, agora, {
        frequencia: tom(semitons + forca * 2),
        em: k * 0.05,
        dura: 0.25 + forca * 0.28,
        volume: 0.12,
      }),
    );
    if (forca >= 2) {
      sopro(audio, destino, agora, {
        em: 0.02,
        dura: 0.3 + forca * 0.2,
        volume: 0.05 + forca * 0.02,
        de: 2500,
        ate: 9000,
      });
    }
  });
}

/** Um toque leve no celular, junto com o som. */
export function vibrar(padrao: number[]) {
  if (!ligado || typeof navigator === 'undefined') return;
  navigator.vibrate?.(padrao);
}
