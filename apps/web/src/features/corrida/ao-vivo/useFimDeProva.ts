import { useIdioma, useTextos } from '../../../shared/i18n/idioma';
import { NOME_DA_PECA, TEXTOS_DA_CORRIDA } from '../textos';
import type { FimDeProva } from './causa';
import { TEXTOS_DOS_MOMENTOS } from './textosDosMomentos';

type Nome = (indice?: number) => string;

/** A saída da corrida em palavras: o que foi, por quê e o que muda na próxima. */
export function useFimDeProva(fim: FimDeProva | null, nome: Nome) {
  const t = useTextos(TEXTOS_DOS_MOMENTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const idioma = useIdioma();
  if (!fim) return null;
  return {
    titulo: t.titulo(fim),
    causa: t.causa(fim, {
      pneu: tc.composto,
      peca: fim.peca ? NOME_DA_PECA[idioma][fim.peca] : null,
      nome,
    }),
    dica: t.dica(fim),
  };
}
