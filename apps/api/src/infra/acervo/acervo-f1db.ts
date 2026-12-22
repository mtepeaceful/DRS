import type {
  Acervo,
  AcervoDaEquipe,
  AcervoDoCircuito,
  AcervoDoPiloto,
  Recordes,
} from '../../application/ports/acervo.js';
import type { CarreiraNaF1, PilotoDaF1 } from '../../application/ports/fonte-da-historia.js';
import type {
  EquipeDaHistoria,
  NumerosDaEquipe,
} from '../../application/ports/fonte-das-equipes.js';
import type { Circuito, VitoriaNoCircuito } from '../../application/ports/fonte-dos-circuitos.js';
import circuitosJson from './dados/circuitos.json' with { type: 'json' };
import equipesJson from './dados/equipes.json' with { type: 'json' };
import pilotosJson from './dados/pilotos.json' with { type: 'json' };
import recordesJson from './dados/recordes.json' with { type: 'json' };

/** Quem não tem par no F1DB vem só com os dados básicos (e o outro lado, nulo). */
type PilotoGuardado = PilotoDaF1 &
  ((AcervoDoPiloto & { carreira: CarreiraNaF1 }) | { carreira: null });
type EquipeGuardada = EquipeDaHistoria &
  ((AcervoDaEquipe & { numeros: NumerosDaEquipe }) | { numeros: null });
type CircuitoGuardado = Circuito & {
  pista: AcervoDoCircuito | null;
  vencedores: VitoriaNoCircuito[];
};

const pilotos = pilotosJson as unknown as PilotoGuardado[];
const equipes = equipesJson as unknown as EquipeGuardada[];
const circuitos = circuitosJson as unknown as CircuitoGuardado[];

function porId<Item extends { id: string }>(itens: Item[]) {
  return new Map(itens.map((item) => [item.id, item]));
}

/**
 * O F1DB (https://github.com/f1db/f1db, CC BY 4.0) nos ids da Jolpica, gerado
 * por scripts/importar-f1db.mjs. Fica em memória: são poucas centenas de KB.
 */
export class AcervoF1db implements Acervo {
  private readonly pilotos = porId(pilotos);
  private readonly equipes = porId(equipes);
  private readonly circuitos = porId(circuitos);

  piloto(id: string): AcervoDoPiloto | null {
    const piloto = this.pilotos.get(id);

    if (!piloto?.carreira) {
      return null;
    }

    const { voltasRapidas, grandChelem, falecimento, pilotoDoDia, parentes, companheiros } = piloto;

    return { voltasRapidas, grandChelem, falecimento, pilotoDoDia, parentes, companheiros };
  }

  equipe(id: string): AcervoDaEquipe | null {
    const equipe = this.equipes.get(id);

    return equipe?.numeros
      ? {
          voltasRapidas: equipe.voltasRapidas,
          carros: equipe.carros,
          linhagem: equipe.linhagem,
        }
      : null;
  }

  circuito(id: string): AcervoDoCircuito | null {
    return this.circuitos.get(id)?.pista ?? null;
  }

  recordes(): Recordes {
    return recordesJson as unknown as Recordes;
  }

  listarPilotos(): PilotoDaF1[] {
    return pilotos.map(({ id, nome, pais, nascimento, wikipedia }) => ({
      id,
      nome,
      pais,
      nascimento,
      wikipedia,
    }));
  }

  listarEquipes(): EquipeDaHistoria[] {
    return equipes.map(({ id, nome, pais, wikipedia }) => ({ id, nome, pais, wikipedia }));
  }

  listarCircuitos(): Circuito[] {
    return circuitos.map(({ id, nome, cidade, pais, latitude, longitude, wikipedia }) => ({
      id,
      nome,
      cidade,
      pais,
      latitude,
      longitude,
      wikipedia,
    }));
  }

  carreira(id: string): CarreiraNaF1 | null {
    return this.pilotos.get(id)?.carreira ?? null;
  }

  numerosDaEquipe(id: string): NumerosDaEquipe | null {
    return this.equipes.get(id)?.numeros ?? null;
  }

  vencedores(id: string): VitoriaNoCircuito[] | null {
    const circuito = this.circuitos.get(id);

    return circuito?.pista ? circuito.vencedores : null;
  }
}
