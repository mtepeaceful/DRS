import type { IdDaMissao, TipoDeConquista } from '@drs/contracts';

/** Os nomes dos acertos e das missões, nos dois idiomas. */
export const NOMES_DAS_CONQUISTAS = {
  pt: {
    ultrapassagem: 'Ultrapassagem',
    'drs-perfeito': 'Na hora certa',
    'box-rapido': 'Box rápido',
    'volta-mais-rapida': 'Volta mais rápida',
    'largada-boa': 'Largada boa',
    posicoes: 'Posições ganhas',
  },
  en: {
    ultrapassagem: 'Overtake',
    'drs-perfeito': 'Perfect timing',
    'box-rapido': 'Fast pit stop',
    'volta-mais-rapida': 'Fastest lap',
    'largada-boa': 'Great start',
    posicoes: 'Places gained',
  },
} satisfies Record<'pt' | 'en', Record<TipoDeConquista, string>>;

export const NOMES_DAS_MISSOES = {
  pt: {
    ultrapassagens: (meta: number) => `Faça ${meta} ultrapassagens`,
    'drs-perfeito': (meta: number) =>
      `Passe ${meta} vezes no Overtake (ou no DRS, nas corridas antigas)`,
    'box-rapido': () => 'Faça um box rápido',
    posicoes: (meta: number) => `Ganhe ${meta} posições`,
    'top-10': () => 'Termine no top 10',
    podio: () => 'Suba no pódio',
    corridas: (meta: number) => `Corra ${meta} corridas`,
  },
  en: {
    ultrapassagens: (meta: number) => `Make ${meta} overtakes`,
    'drs-perfeito': (meta: number) => `Pass ${meta} times with Overtake (or DRS, in older races)`,
    'box-rapido': () => 'Make a fast pit stop',
    posicoes: (meta: number) => `Gain ${meta} places`,
    'top-10': () => 'Finish in the top 10',
    podio: () => 'Finish on the podium',
    corridas: (meta: number) => `Run ${meta} races`,
  },
} satisfies Record<'pt' | 'en', Record<IdDaMissao, (meta: number) => string>>;
