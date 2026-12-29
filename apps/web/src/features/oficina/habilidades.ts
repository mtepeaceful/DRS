import type { AtributoDoPiloto, IdDaHabilidade } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';

/** O nome e o que cada habilidade faz na corrida, em uma linha. */
export const HABILIDADES_NA_TELA: Record<
  IdDaHabilidade,
  { nome: string; faz: Record<Idioma, string>; icone: string }
> = {
  'rain-master': {
    nome: 'Rain Master',
    faz: {
      pt: 'Voa na chuva: escorrega e erra bem menos',
      en: 'Flies in the rain: far fewer slides and mistakes',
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
