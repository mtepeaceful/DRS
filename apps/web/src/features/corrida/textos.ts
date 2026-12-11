import type { Composto, EventoAoVivo, ModoDoMotor, TamanhoDaCorrida } from '@drs/contracts';

/** Textos da corrida usados em mais de uma tela. */
export const TEXTOS_DA_CORRIDA = {
  pt: {
    pneus: {
      macio: { nome: 'Macio', descricao: 'O mais rápido, mas gasta logo. Pede parada cedo.' },
      medio: { nome: 'Médio', descricao: 'Equilibrado. O mais usado na largada.' },
      duro: { nome: 'Duro', descricao: 'Mais lento, mas aguenta quase a corrida toda.' },
    } satisfies Record<Composto, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Econômico', descricao: 'Mais lento, poupa bateria e quebra menos.' },
      normal: { nome: 'Normal', descricao: 'O equilíbrio.' },
      ataque: {
        nome: 'Ataque',
        descricao: 'Mais rápido, mas gasta a bateria e arrisca quebrar.',
      },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    tamanhos: {
      normal: { nome: 'Normal', descricao: '12 voltas, uns 2 minutos.' },
      longa: { nome: 'Longa', descricao: '24 voltas, uns 4 minutos.' },
    } satisfies Record<TamanhoDaCorrida, { nome: string; descricao: string }>,
    composto: { macio: 'macio', medio: 'médio', duro: 'duro' } satisfies Record<Composto, string>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} larga na pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passa ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} para no box e põe pneu ${evento.composto === 'medio' ? 'médio' : (evento.composto ?? '')}.`;
        case 'bateria':
          return `${nome(evento.carro)} fica sem bateria e perde tempo até o fim.`;
        case 'quebra':
          return `${nome(evento.carro)} quebra e abandona.`;
        case 'chuva':
          return 'Começa a chover. Tração passa a valer mais.';
        case 'volta-mais-rapida':
          return `Volta mais rápida: ${nome(evento.carro)}, ${evento.tempo?.toFixed(3) ?? ''} s.`;
        case 'boost':
          return `${nome(evento.carro)} usa o boost de ultrapassagem.`;
      }
    },
    volta: (volta: number, total: number) => `Volta ${Math.min(volta, total)} de ${total}`,
    largada: 'Largada',
    oficial: 'Oficial',
    voce: 'Você',
  },
  en: {
    pneus: {
      macio: { nome: 'Soft', descricao: 'The fastest, but wears out early. Needs an early stop.' },
      medio: { nome: 'Medium', descricao: 'Balanced. The usual choice at the start.' },
      duro: { nome: 'Hard', descricao: 'Slower, but lasts almost the whole race.' },
    } satisfies Record<Composto, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Economy', descricao: 'Slower, saves the battery and breaks less.' },
      normal: { nome: 'Normal', descricao: 'The balance.' },
      ataque: { nome: 'Attack', descricao: 'Faster, but drains the battery and risks breaking.' },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    tamanhos: {
      normal: { nome: 'Normal', descricao: '12 laps, about 2 minutes.' },
      longa: { nome: 'Long', descricao: '24 laps, about 4 minutes.' },
    } satisfies Record<TamanhoDaCorrida, { nome: string; descricao: string }>,
    composto: { macio: 'soft', medio: 'medium', duro: 'hard' } satisfies Record<Composto, string>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} starts on pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passes ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} pits for ${({ macio: 'soft', medio: 'medium', duro: 'hard' } as const)[evento.composto ?? 'duro']} tyres.`;
        case 'bateria':
          return `${nome(evento.carro)} is out of battery and loses time until the end.`;
        case 'quebra':
          return `${nome(evento.carro)} breaks down and retires.`;
        case 'chuva':
          return 'It starts to rain. Traction matters more now.';
        case 'volta-mais-rapida':
          return `Fastest lap: ${nome(evento.carro)}, ${evento.tempo?.toFixed(3) ?? ''} s.`;
        case 'boost':
          return `${nome(evento.carro)} uses the overtaking boost.`;
      }
    },
    volta: (volta: number, total: number) => `Lap ${Math.min(volta, total)} of ${total}`,
    largada: 'Start',
    oficial: 'Official',
    voce: 'You',
  },
};

/** As cores dos pneus, como na TV: macio vermelho, médio amarelo e duro branco. */
export const COR_DO_PNEU: Record<Composto, string> = {
  macio: '#ff3b30',
  medio: '#ffd60a',
  duro: '#f2f2f2',
};
