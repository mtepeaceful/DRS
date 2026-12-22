import type { Acervo } from '../ports/acervo.js';
import type { FonteDaHistoria } from '../ports/fonte-da-historia.js';
import type { FonteDasEquipes } from '../ports/fonte-das-equipes.js';
import type { FonteDosCircuitos } from '../ports/fonte-dos-circuitos.js';

/** Quanto a página espera a fonte externa antes de seguir só com a lista própria. */
const ESPERA_EM_MS = 1_500;
/** Depois de uma falha, a fonte externa descansa antes da próxima tentativa. */
const DESCANSO_EM_MS = 10 * 60_000;

interface Opcoes {
  espera?: number;
  agora?: () => number;
}

/**
 * A lista que mora no repositório responde sempre. A da fonte externa só
 * acrescenta quem ainda não está aqui (um estreante, por exemplo): se ela
 * demora ou falha, a página abre do mesmo jeito.
 */
export function comListaPropria<Item extends { id: string }>(
  propria: Item[],
  buscar: () => Promise<Item[]>,
  { espera = ESPERA_EM_MS, agora = Date.now }: Opcoes = {},
): () => Promise<Item[]> {
  const conhecidos = new Set(propria.map((item) => item.id));
  let completa: Item[] | null = null;
  let tentarDepoisDe = Number.NEGATIVE_INFINITY;

  return async () => {
    if (agora() >= tentarDepoisDe) {
      tentarDepoisDe = agora() + DESCANSO_EM_MS;
      const busca = buscar()
        .then((lista) => {
          completa = [...propria, ...lista.filter((item) => !conhecidos.has(item.id))];
        })
        .catch(() => undefined);

      if (!completa) {
        let relogio: NodeJS.Timeout | undefined;
        const limite = new Promise<void>((resolver) => {
          relogio = setTimeout(resolver, espera);
        });
        await Promise.race([busca, limite]);
        clearTimeout(relogio);
      }
    }

    return completa ?? propria;
  };
}

/** A resposta da fonte externa ou, se ela falhar, a guardada no acervo. */
async function ouDoAcervo<Valor>(buscar: () => Promise<Valor>, guardado: () => Valor | null) {
  try {
    return await buscar();
  } catch (erro) {
    const reserva = guardado();

    if (reserva === null) {
      throw erro;
    }

    return reserva;
  }
}

export function historiaComAcervo(fonte: FonteDaHistoria, acervo: Acervo): FonteDaHistoria {
  return {
    buscarCampeoes: (anos) => fonte.buscarCampeoes(anos),
    buscarTemporada: (ano) => fonte.buscarTemporada(ano),
    listarPilotos: comListaPropria(acervo.listarPilotos(), () => fonte.listarPilotos()),
    buscarCarreira: (id) =>
      ouDoAcervo(
        () => fonte.buscarCarreira(id),
        () => acervo.carreira(id),
      ),
  };
}

export function equipesComAcervo(fonte: FonteDasEquipes, acervo: Acervo): FonteDasEquipes {
  return {
    listar: comListaPropria(acervo.listarEquipes(), () => fonte.listar()),
    numeros: (id) =>
      ouDoAcervo(
        () => fonte.numeros(id),
        () => acervo.numerosDaEquipe(id),
      ),
  };
}

export function circuitosComAcervo(fonte: FonteDosCircuitos, acervo: Acervo): FonteDosCircuitos {
  return {
    listar: comListaPropria(acervo.listarCircuitos(), () => fonte.listar()),
    vencedores: (id) =>
      ouDoAcervo(
        () => fonte.vencedores(id),
        () => acervo.vencedores(id),
      ),
  };
}
