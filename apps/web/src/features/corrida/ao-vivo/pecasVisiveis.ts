import type { AcertoDoCarro } from '@drs/contracts';

/**
 * Peças que aparecem no carro (proposta 4 do design): o desenho muda com a
 * montagem, para dar para ver o acerto na pista. Asa de -1 (baixa, Monza) a
 * 1 (alta, Mônaco); sidepod -1 (fino, rebaixo), 0 ou 1 (largo, refrigeração).
 */
export interface PecasVisiveis {
  asaTraseira: number;
  asaDianteira: number;
  sidepod: -1 | 0 | 1;
}

const ASA: Record<string, number> = { arrasto: -1, padrao: 0, evolucao: 0.5, carga: 1 };
const SIDEPOD: Record<string, -1 | 0 | 1> = { rebaixo: -1, padrao: 0, refrigeracao: 1 };

const limitar = (valor: number) => Math.min(1, Math.max(-1, valor));

/** As peças visíveis pela montagem e pelo acerto (a asa do acerto vai de 1 a 5). */
export function pecasVisiveis(
  montagem:
    | {
        readonly 'asa-traseira'?: string;
        readonly 'asa-dianteira'?: string;
        readonly laterais?: string;
      }
    | undefined,
  acerto?: AcertoDoCarro,
): PecasVisiveis {
  const doAcerto = acerto ? (acerto.asa - 3) / 2 : 0;
  return {
    asaTraseira: limitar((ASA[montagem?.['asa-traseira'] ?? 'padrao'] ?? 0) + doAcerto * 0.6),
    asaDianteira: limitar((ASA[montagem?.['asa-dianteira'] ?? 'padrao'] ?? 0) + doAcerto * 0.4),
    sidepod: SIDEPOD[montagem?.laterais ?? 'padrao'] ?? 0,
  };
}

/** A asa ativa de 2026 abre nas retas: rápido e sem frear. */
export const KMH_DA_ASA_ABERTA = 255;
