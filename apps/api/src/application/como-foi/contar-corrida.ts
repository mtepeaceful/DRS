import { type CompostoDaCorrida, COMPOSTOS_OFICIAIS, type CorridaContadaDTO } from '@drs/contracts';
import type { CorridaBruta } from '../ports/fonte-da-corrida-contada.js';
import { lerDirecaoDeProva } from './ler-direcao-de-prova.js';

const TAMANHO_DO_RANKING = 5;
/** Acima disso o carro estava parado com a prova interrompida, não numa troca. */
const PIT_LANE_MAXIMO_EM_S = 120;

type Piloto = CorridaContadaDTO['pilotos'][number];

function compostoDe(nome: string): CompostoDaCorrida {
  return COMPOSTOS_OFICIAIS.find((composto) => composto === nome) ?? 'UNKNOWN';
}

function faixa(valores: number[]) {
  return { min: Math.min(...valores), max: Math.max(...valores) };
}

/** Cada troca de jogo precisa cair numa parada (com uma volta de folga). */
function stintsConferem(stints: NonNullable<Piloto['stints']>, paradas: Piloto['paradas']) {
  return (
    stints.length > 0 &&
    stints.every((stint, i) => {
      const anterior = stints[i - 1];

      return (
        stint.ate >= stint.de &&
        (!anterior ||
          (stint.de === anterior.ate + 1 &&
            paradas.some(({ volta }) => Math.abs(volta - anterior.ate) <= 1)))
      );
    })
  );
}

function melhorDeCada<Marca extends { numero: number }>(
  marcas: Marca[],
  melhor: (a: Marca, b: Marca) => number,
) {
  const vistos = new Set<number>();

  return marcas.toSorted(melhor).filter(({ numero }) => {
    const novo = !vistos.has(numero);
    vistos.add(numero);

    return novo;
  });
}

export function contarCorrida(bruta: CorridaBruta): CorridaContadaDTO {
  const porNumero = new Map(bruta.pilotos.map((piloto) => [piloto.numero, piloto]));

  const pilotos = bruta.resultado.flatMap((linha): Piloto[] => {
    const piloto = porNumero.get(linha.numero);

    if (!piloto) {
      return [];
    }

    const paradas = bruta.paradas
      .filter(
        ({ numero, volta }) =>
          // Quem recolhe o carro ao box para abandonar não fez uma parada.
          numero === linha.numero && (linha.situacao !== 'abandonou' || volta < linha.voltas),
      )
      .map(({ volta, parado, noPitLane }) => ({
        volta,
        parado: noPitLane !== null && noPitLane > PIT_LANE_MAXIMO_EM_S ? null : parado,
        noPitLane: noPitLane !== null && noPitLane > PIT_LANE_MAXIMO_EM_S ? null : noPitLane,
      }))
      .toSorted((a, b) => a.volta - b.volta);
    const stints = bruta.stints
      .filter(({ numero }) => numero === linha.numero)
      .toSorted((a, b) => a.ordem - b.ordem)
      .map(({ composto, de, ate, idade }) => ({ composto: compostoDe(composto), de, ate, idade }));

    return [
      {
        ...piloto,
        posicao: linha.posicao,
        situacao: linha.situacao,
        voltas: linha.voltas,
        stints: stintsConferem(stints, paradas) ? stints : null,
        paradas,
      },
    ];
  });

  const setores = [0, 1, 2].flatMap((indice) => {
    const melhor = bruta.voltas
      .flatMap(({ numero, volta, setores: tempos }) => {
        const tempo = tempos[indice];

        return tempo ? [{ setor: indice + 1, numero, volta, tempo }] : [];
      })
      .toSorted((a, b) => a.tempo - b.tempo)[0];

    return melhor ? [melhor] : [];
  });

  return {
    voltas: Math.max(0, ...bruta.resultado.map(({ voltas }) => voltas)),
    pilotos: pilotos.toSorted(
      (a, b) => (a.posicao ?? 99) - (b.posicao ?? 99) || b.voltas - a.voltas,
    ),
    ...lerDirecaoDeProva(bruta.mensagens),
    clima:
      bruta.clima.length > 0
        ? {
            ar: faixa(bruta.clima.map(({ ar }) => ar)),
            pista: faixa(bruta.clima.map(({ pista }) => pista)),
            umidade: faixa(bruta.clima.map(({ umidade }) => umidade)),
            ventoMaximo: Math.max(...bruta.clima.map(({ vento }) => vento)),
            choveu: bruta.clima.some(({ chovendo }) => chovendo),
          }
        : null,
    velocidades: melhorDeCada(
      bruta.voltas.flatMap(({ numero, volta, velocidade }) =>
        velocidade ? [{ numero, volta, kmh: velocidade }] : [],
      ),
      (a, b) => b.kmh - a.kmh,
    ).slice(0, TAMANHO_DO_RANKING),
    setores,
  };
}
