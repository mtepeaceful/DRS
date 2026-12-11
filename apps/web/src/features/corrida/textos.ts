import type {
  Composto,
  EscolhaDeClima,
  EventoAoVivo,
  ModoDoMotor,
  TamanhoDaCorrida,
} from '@drs/contracts';

const COMPOSTO_PT: Record<Composto, string> = {
  macio: 'macio',
  medio: 'médio',
  duro: 'duro',
  intermediario: 'intermediário',
  chuva: 'de chuva',
};

const COMPOSTO_EN: Record<Composto, string> = {
  macio: 'soft',
  medio: 'medium',
  duro: 'hard',
  intermediario: 'intermediate',
  chuva: 'wet',
};

/** Textos da corrida usados em mais de uma tela. */
export const TEXTOS_DA_CORRIDA = {
  pt: {
    pneus: {
      macio: { nome: 'Macio', descricao: 'O mais rápido, mas gasta logo. Pede parada cedo.' },
      medio: { nome: 'Médio', descricao: 'Equilibrado. O mais usado na largada.' },
      duro: { nome: 'Duro', descricao: 'Mais lento, mas aguenta quase a corrida toda.' },
      intermediario: {
        nome: 'Intermediário',
        descricao: 'Para chuva leve. No seco é lento e derrete.',
      },
      chuva: { nome: 'Chuva', descricao: 'Para chuva forte. Fora dela, lento e gasta rápido.' },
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
    composto: {
      macio: 'macio',
      medio: 'médio',
      duro: 'duro',
      intermediario: 'intermediário',
      chuva: 'de chuva',
    } satisfies Record<Composto, string>,
    clima: {
      pista: { nome: 'Clima da pista', descricao: 'Sorteado pela chance real de chuva.' },
      seco: { nome: 'Seco', descricao: 'Pista seca a corrida toda.' },
      leve: { nome: 'Chuva leve', descricao: 'Intermediário é o pneu certo.' },
      forte: { nome: 'Chuva forte', descricao: 'Só o pneu de chuva aguenta.' },
    } satisfies Record<EscolhaDeClima, { nome: string; descricao: string }>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} larga na pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passa ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} para no box e põe pneu ${COMPOSTO_PT[evento.composto ?? 'duro']}${evento.lenta ? ': parada lenta, pneu preso' : ''}${evento.espera ? `, esperou ${evento.espera.toFixed(1)} s o colega` : ''}.`;
        case 'bateria':
          return `${nome(evento.carro)} fica sem bateria e perde tempo até o fim.`;
        case 'quebra':
          return `${nome(evento.carro)} quebra e abandona.`;
        case 'chuva':
          return evento.clima === 'forte'
            ? 'Chuva forte! Hora do pneu de chuva.'
            : 'Começa a chover. Hora do intermediário.';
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
      intermediario: {
        nome: 'Intermediate',
        descricao: 'For light rain. Slow on a dry track and melts.',
      },
      chuva: { nome: 'Wet', descricao: 'For heavy rain. Slow and wears fast anywhere else.' },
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
    composto: {
      macio: 'soft',
      medio: 'medium',
      duro: 'hard',
      intermediario: 'intermediate',
      chuva: 'wet',
    } satisfies Record<Composto, string>,
    clima: {
      pista: { nome: 'Track weather', descricao: 'Drawn from the real chance of rain.' },
      seco: { nome: 'Dry', descricao: 'Dry track all race.' },
      leve: { nome: 'Light rain', descricao: 'Intermediates are the right tyre.' },
      forte: { nome: 'Heavy rain', descricao: 'Only wet tyres cope.' },
    } satisfies Record<EscolhaDeClima, { nome: string; descricao: string }>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} starts on pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passes ${nome(evento.alvo)}.`;
        case 'parada':
          return `${nome(evento.carro)} pits for ${COMPOSTO_EN[evento.composto ?? 'duro']} tyres${evento.lenta ? ': slow stop, stuck wheel' : ''}${evento.espera ? `, waited ${evento.espera.toFixed(1)} s for the team-mate` : ''}.`;
        case 'bateria':
          return `${nome(evento.carro)} is out of battery and loses time until the end.`;
        case 'quebra':
          return `${nome(evento.carro)} breaks down and retires.`;
        case 'chuva':
          return evento.clima === 'forte'
            ? 'Heavy rain! Time for wet tyres.'
            : 'It starts to rain. Time for intermediates.';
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

/** As cores dos pneus, como na TV: macio vermelho, médio amarelo, duro branco, intermediário verde e chuva azul. */
export const COR_DO_PNEU: Record<Composto, string> = {
  macio: '#ff3b30',
  medio: '#ffd60a',
  duro: '#f2f2f2',
  intermediario: '#34c759',
  chuva: '#0a84ff',
};
