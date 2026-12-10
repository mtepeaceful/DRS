import type { EventoDaCorrida, ModoDoMotor, PlanoDePneus } from '@drs/contracts';

/** Textos da corrida usados em mais de uma tela. */
export const TEXTOS_DA_CORRIDA = {
  pt: {
    pneus: {
      'macio-duro': { nome: 'Macio → duro', descricao: '1 parada. Larga rápido e segura no fim.' },
      'medio-duro': { nome: 'Médio → duro', descricao: '1 parada. O plano mais seguro.' },
      'duro-medio': {
        nome: 'Duro → médio',
        descricao: '1 parada. Começa devagar e ataca no fim.',
      },
      'macio-medio-macio': {
        nome: 'Macio → médio → macio',
        descricao: '2 paradas. Sempre com pneu bom, mas perde tempo nos boxes.',
      },
    } satisfies Record<PlanoDePneus, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Econômico', descricao: 'Mais lento, poupa bateria e quebra menos.' },
      normal: { nome: 'Normal', descricao: 'O equilíbrio.' },
      ataque: {
        nome: 'Ataque',
        descricao: 'Mais rápido, mas gasta a bateria e arrisca quebrar.',
      },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    composto: { macio: 'macio', medio: 'médio', duro: 'duro' },
    evento: (evento: EventoDaCorrida, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} larga na frente.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passa ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} para nos boxes e põe pneu ${evento.composto === 'medio' ? 'médio' : (evento.composto ?? '')}.`;
        case 'bateria':
          return `A bateria de ${nome(evento.carro)} acabou: ele perde tempo até o fim.`;
        case 'quebra':
          return `${nome(evento.carro)} quebra e abandona.`;
        case 'chuva':
          return 'Começa a chover. Tração passa a valer mais.';
        case 'volta-mais-rapida':
          return `Volta mais rápida: ${nome(evento.carro)}, ${evento.tempo?.toFixed(3) ?? ''} s.`;
      }
    },
    volta: (volta: number, total: number) => `Volta ${Math.min(volta, total)} de ${total}`,
    largada: 'Largada',
  },
  en: {
    pneus: {
      'macio-duro': { nome: 'Soft → hard', descricao: '1 stop. Fast start, holds on at the end.' },
      'medio-duro': { nome: 'Medium → hard', descricao: '1 stop. The safest plan.' },
      'duro-medio': { nome: 'Hard → medium', descricao: '1 stop. Slow start, attacks at the end.' },
      'macio-medio-macio': {
        nome: 'Soft → medium → soft',
        descricao: '2 stops. Always on good tyres, but loses time in the pits.',
      },
    } satisfies Record<PlanoDePneus, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Economy', descricao: 'Slower, saves the battery and breaks less.' },
      normal: { nome: 'Normal', descricao: 'The balance.' },
      ataque: { nome: 'Attack', descricao: 'Faster, but drains the battery and risks breaking.' },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    composto: { macio: 'soft', medio: 'medium', duro: 'hard' },
    evento: (evento: EventoDaCorrida, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} starts in front.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passes ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} pits for ${({ macio: 'soft', medio: 'medium', duro: 'hard' } as const)[evento.composto ?? 'duro']} tyres.`;
        case 'bateria':
          return `${nome(evento.carro)} is out of battery and loses time until the end.`;
        case 'quebra':
          return `${nome(evento.carro)} breaks down and retires.`;
        case 'chuva':
          return 'Rain starts. Traction now matters more.';
        case 'volta-mais-rapida':
          return `Fastest lap: ${nome(evento.carro)}, ${evento.tempo?.toFixed(3) ?? ''} s.`;
      }
    },
    volta: (volta: number, total: number) => `Lap ${Math.min(volta, total)} of ${total}`,
    largada: 'Start',
  },
};
