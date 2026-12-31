import { z } from 'zod';

/**
 * O traje do piloto: macacão, luvas e cintos ganhos nos baús. Só visual. Vai num
 * texto só, `macacao,luva,cinto`, com o lugar vazio para o que é o de sempre.
 */
export const PECAS_DO_TRAJE = ['macacao', 'luva', 'cinto'] as const;

export type PecaDoTraje = (typeof PECAS_DO_TRAJE)[number];
export type Traje = Partial<Record<PecaDoTraje, string>>;

export const textoDoTrajeSchema = z
  .string()
  .max(60)
  .regex(/^[a-z0-9-]*,[a-z0-9-]*,[a-z0-9-]*$/, { error: 'Traje inválido.' });

export function trajeDeTexto(texto: string | null | undefined): Traje {
  const nomes = (texto ?? '').split(',');
  return Object.fromEntries(
    PECAS_DO_TRAJE.flatMap((peca, i) => (nomes[i] ? [[peca, nomes[i]]] : [])),
  );
}

/** null quando é tudo o de sempre. */
export function trajeParaTexto(traje: Traje) {
  const texto = PECAS_DO_TRAJE.map((peca) => traje[peca] ?? '').join(',');
  return texto === ',,' ? null : texto;
}
