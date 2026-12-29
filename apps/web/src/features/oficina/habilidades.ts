import type { AtributoDoPiloto, IdDaHabilidade } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';

/** O nome e o que cada habilidade faz na corrida, em uma linha. */
export const HABILIDADES_NA_TELA: Record<
  IdDaHabilidade,
  {
    nome: string;
    faz: Record<Idioma, string>;
    /** Quando são vários efeitos: um por linha, no cartão do token. */
    efeitos?: Record<Idioma, readonly string[]>;
    icone: string;
  }
> = {
  'rain-master': {
    nome: 'Rain Master',
    faz: {
      pt: 'Completo: volta rápida, largada, ataque, controle e chuva',
      en: 'Complete: fast laps, starts, attack, control and rain',
    },
    efeitos: {
      pt: [
        'Voa na chuva',
        'Mais rápido com pneu novo ou bateria cheia',
        'Dispara nas 3 primeiras voltas',
        'Passa mais fácil',
        'Erra bem menos',
      ],
      en: [
        'Flies in the rain',
        'Faster on fresh tyres or a full battery',
        'Shoots off in the first 3 laps',
        'Passes more easily',
        'Far fewer mistakes',
      ],
    },
    icone: 'M12 2.5c3.6 4.7 6 7.9 6 11.3a6 6 0 0 1-12 0c0-3.4 2.4-6.6 6-11.3Z',
  },
  'late-braker': {
    nome: 'Late Braker',
    faz: {
      pt: 'Freia mais tarde e passa mais fácil',
      en: 'Brakes later and passes more easily',
    },
    icone:
      'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2ZM19 2h4v9h-4z',
  },
  'tyre-whisperer': {
    nome: 'Tyre Whisperer',
    faz: {
      pt: 'O pneu dura mais e perde menos no fim',
      en: 'Tyres last longer and fade less at the end',
    },
    icone:
      'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4.4a5.6 5.6 0 1 1 0 11.2 5.6 5.6 0 0 1 0-11.2Z',
  },
  'quali-ace': {
    nome: 'Quali Ace',
    faz: {
      pt: 'Mais rápido com pneu novo ou bateria cheia',
      en: 'Faster on fresh tyres or a full battery',
    },
    icone: 'M13.6 1.8 4.5 13.6h6l-1.2 8.6 9.2-12.3h-6.2z',
  },
  'iron-defense': {
    nome: 'Iron Defense',
    faz: {
      pt: 'Fica bem mais difícil passar você',
      en: 'Much harder to overtake',
    },
    icone: 'M12 2 4 5v6.2c0 5 3.3 8.8 8 10.8 4.7-2 8-5.8 8-10.8V5z',
  },
  'rocket-start': {
    nome: 'Rocket Start',
    faz: { pt: 'Mais rápido nas 3 primeiras voltas', en: 'Faster in the first 3 laps' },
    icone:
      'M12 1.5c3.4 2.6 5 6 5 9.6l2.6 3.4v4L15.4 17H8.6l-4.2 1.5v-4L7 11.1c0-3.6 1.6-7 5-9.6Zm0 6.1a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM9.5 18.5h5L12 23z',
  },
  divebomb: {
    nome: 'Divebomb',
    faz: { pt: 'Se joga por dentro e passa mais fácil', en: 'Dives inside and passes more easily' },
    icone: 'M3 3h5v8.5a4 4 0 0 0 4 4h2.5V11l7.5 7-7.5 6v-4H12a8.5 8.5 0 0 1-9-8.5z',
  },
  'safe-hands': {
    nome: 'Safe Hands',
    faz: { pt: 'Quase não erra', en: 'Hardly ever makes a mistake' },
    icone: 'M9.5 20 2 12.4l3-3 4.5 4.6L19 4.3l3 3z',
  },
  'smooth-driver': {
    nome: 'Smooth Driver',
    faz: { pt: 'Gasta menos pneu', en: 'Wears the tyres less' },
    icone:
      'M2 9c3.5-4 6.5-4 10 0s6.5 4 10 0v4c-3.5 4-6.5 4-10 0s-6.5-4-10 0zM2 17c3.5-4 6.5-4 10 0s6.5 4 10 0v3c-3.5 4-6.5 4-10 0s-6.5-4-10 0z',
  },
  'full-send': {
    nome: 'Full Send',
    faz: { pt: 'O motor em Ataque rende mais', en: 'Attack mode gives you more' },
    icone: 'M2 4l9 8-9 8zM12 4l10 8-10 8z',
  },
  'strong-finish': {
    nome: 'Strong Finish',
    faz: { pt: 'Mais rápido no fim da corrida', en: 'Faster at the end of the race' },
    icone:
      'M4 2h2.5v20H4zM8 3h12v11H8zm3 0v3.7h3V3zm6 0v3.7h3V3zm-9 3.7v3.6h3V6.7zm6 0v3.6h3V6.7zm-3 3.6V14h3v-3.7zm6 0V14h3v-3.7z',
  },
  'front-runner': {
    nome: 'Front Runner',
    faz: { pt: 'Mais rápido entre os 3 primeiros', en: 'Faster when in the top 3' },
    icone: 'M8 7h8v15H8zM1 13h6v9H1zM17 16h6v6h-6zM12 0l1.6 3H16l-2 1.8.7 2.2h-5.4l.7-2.2L8 3h2.4z',
  },
  comeback: {
    nome: 'Comeback',
    faz: { pt: 'Mais rápido do 10º para trás', en: 'Faster from 10th place back' },
    icone: 'M12 2l9 9h-5v5H8v-5H3zM8 18h8v4H8z',
  },
  professor: {
    nome: 'Professor',
    faz: {
      pt: 'Poupa pneu e bateria e erra menos',
      en: 'Saves tyres and battery, fewer mistakes',
    },
    icone: 'M12 3 0 9l12 6 9-4.5V17h3V9zM5 13.5V18c4 3.5 10 3.5 14 0v-4.5L12 17z',
  },
  relentless: {
    nome: 'Relentless',
    faz: {
      pt: 'Mais rápido sempre, e mais ainda em Ataque',
      en: 'Always faster, even more in Attack mode',
    },
    icone:
      'M12 1c1 4 6 6.5 6 13a6 6 0 0 1-12 0c0-2.5 1-4.2 2.2-5.6.3 1.6 1 2.6 2 3.1C9.8 7.6 10.2 4 12 1Z',
  },
};

/** Os atributos do piloto na tela: o nome e o que melhora. */
export const ATRIBUTOS_NA_TELA: Record<
  Idioma,
  Record<AtributoDoPiloto, { nome: string; faz: string }>
> = {
  pt: {
    pace: { nome: 'Ritmo', faz: 'Mais rápido em toda a volta' },
    braking: { nome: 'Frenagem', faz: 'Freia mais tarde e trava menos' },
    control: { nome: 'Controle', faz: 'Segue o traçado e erra menos' },
    overtaking: { nome: 'Ultrapassagem', faz: 'Passa e se defende melhor' },
    tyreManagement: { nome: 'Pneus', faz: 'Gasta menos pneu' },
    wetWeather: { nome: 'Chuva', faz: 'Segura melhor no molhado' },
  },
  en: {
    pace: { nome: 'Pace', faz: 'Faster all lap long' },
    braking: { nome: 'Braking', faz: 'Brakes later, locks up less' },
    control: { nome: 'Control', faz: 'Holds the line, fewer mistakes' },
    overtaking: { nome: 'Overtaking', faz: 'Attacks and defends better' },
    tyreManagement: { nome: 'Tyres', faz: 'Wears the tyres less' },
    wetWeather: { nome: 'Rain', faz: 'More grip in the wet' },
  },
};
