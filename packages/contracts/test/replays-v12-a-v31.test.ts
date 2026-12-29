import { describe, expect, it } from 'vitest';
import { corridasDaVersao, VERSOES_REALISTAS } from './apoio/corridas-por-versao.js';
import { REPLAYS_V12_A_V31 } from './fixtures/replays-v12-a-v31.js';

/**
 * Regressão dos replays: as corridas guardadas das versões 12 a 31 têm de
 * refazer exatamente iguais. Se um destes quebrar, a mudança no motor precisa
 * de uma versão nova, e não de um hash novo.
 */
describe('replays das versões 12 a 31', () => {
  it.each(VERSOES_REALISTAS)(
    'a versão %i (e a da sala, a seguinte) refaz igual',
    (versao) => {
      const guardadas = Object.entries(REPLAYS_V12_A_V31).filter(([nome]) =>
        nome.startsWith(`v${versao}-`),
      );
      expect(guardadas).toHaveLength(12);
      expect(corridasDaVersao(versao)).toEqual(Object.fromEntries(guardadas));
    },
    60_000,
  );

  it('cada versão muda alguma corrida em relação à anterior', () => {
    const daVersao = (versao: number) =>
      Object.entries(REPLAYS_V12_A_V31)
        .filter(([nome]) => nome.startsWith(`v${versao}-`))
        .map(([, valor]) => valor);
    VERSOES_REALISTAS.slice(1).forEach((versao, indice) => {
      const anterior = VERSOES_REALISTAS[indice];
      expect(daVersao(versao), `versão ${versao}`).not.toEqual(daVersao(anterior ?? 0));
    });
  });
});
