import { type AcabamentoDaSuaPintura, ehSuaPintura, suaPinturaDeTexto } from '@drs/contracts';
import { equipePorId } from '../montagem/catalogo';
import { modeloDoVeiculo } from './modelos';
import { coresDeFabrica } from './sua-pintura';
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

/** As cores de uma pintura da garagem (id especial ou "sua pintura"), em qualquer carro. */
export function paletaDaPintura(pintura: string | null | undefined): Paleta | null {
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
  if (!tinta || !primaria) return null;
  return {
    primaria,
    secundaria: secundaria ?? tinta.acento,
    detalhes: DETALHES,
    acabamento: tinta.acabamento ?? 'padrao',
  };
}

/** As cores de um carro: as da pintura da garagem, as do veículo especial ou as da equipe. */
export function paletaDoCarro(carro: {
  equipe: string;
  pintura?: string | null | undefined;
  veiculo?: string | null | undefined;
}): Paleta {
  const equipe = equipePorId(carro.equipe);
  const especial = carro.veiculo ? modeloDoVeiculo(carro.veiculo) : undefined;
  const deFabrica = especial ? coresDeFabrica(especial) : null;
  return (
    paletaDaPintura(carro.pintura) ?? {
      primaria: deFabrica?.primaria ?? equipe?.cor ?? '#e10600',
      secundaria: deFabrica?.secundaria ?? equipe?.corSecundaria ?? '#f2f2f2',
      detalhes: DETALHES,
      acabamento: 'padrao',
    }
  );
}
