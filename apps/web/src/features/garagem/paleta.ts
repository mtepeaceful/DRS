import { type AcabamentoDaSuaPintura, ehSuaPintura, suaPinturaDeTexto } from '@drs/contracts';
import { equipePorId } from '../montagem/catalogo';
import { tintaPorId } from './tintas';

/**
 * As cores de um carro, iguais para o 3D e o 2D e para qualquer categoria:
 * MAT_BODY_PRIMARY, MAT_BODY_SECONDARY e MAT_TRIM no modelo, corpo, faixa e
 * detalhes no desenho de cima.
 */
export interface Paleta {
  primaria: string;
  secundaria: string;
  detalhes: string;
  acabamento: AcabamentoDaSuaPintura;
}

const DETALHES = '#16161a';

/**
 * As cores de uma pintura da garagem (id especial ou "sua pintura"). Com a
 * equipe, uma pintura especial de outra equipe não vale: devolve null.
 */
export function paletaDaPintura(
  pintura: string | null | undefined,
  equipe?: string,
): Paleta | null {
  if (!pintura) return null;
  if (ehSuaPintura(pintura)) {
    const sua = suaPinturaDeTexto(pintura);
    return (
      sua && {
        primaria: sua.principal,
        secundaria: sua.secundaria,
        detalhes: sua.detalhes,
        acabamento: sua.acabamento,
      }
    );
  }
  const tinta = tintaPorId(pintura);
  const [primaria, secundaria] = tinta?.amostra ?? [];
  if (!tinta || !primaria || (equipe !== undefined && tinta.equipe !== equipe)) return null;
  return {
    primaria,
    secundaria: secundaria ?? tinta.acento,
    detalhes: DETALHES,
    acabamento: tinta.acabamento ?? 'padrao',
  };
}

/** As cores de um carro: as da pintura da garagem ou, sem uma, as da equipe. */
export function paletaDoCarro(carro: {
  equipe: string;
  pintura?: string | null | undefined;
}): Paleta {
  const equipe = equipePorId(carro.equipe);
  return (
    paletaDaPintura(carro.pintura, carro.equipe) ?? {
      primaria: equipe?.cor ?? '#e10600',
      secundaria: equipe?.corSecundaria ?? '#f2f2f2',
      detalhes: DETALHES,
      acabamento: 'padrao',
    }
  );
}
