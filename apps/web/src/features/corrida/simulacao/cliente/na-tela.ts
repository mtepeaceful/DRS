import type { ModificadoresDoPiloto, VehicleSpec } from '@drs/contracts';
import { boxDaEquipe } from '../../ao-vivo/box';
import type { PosicaoNaTela } from '../../ao-vivo/relogio';
import { porteDaProva } from '../../ao-vivo/veiculo2d';
import { METROS_POR_UNIDADE } from '../../pista';
import type { CarroNaSimulacao } from '../contrato/snapshot';
import { SimulacaoDaTela } from './simulacao-da-tela';

export interface CorridaDaSimulacao {
  circuito: string;
  tempoDaVolta: number;
  pitCompleto?: boolean | undefined;
  /** As equipes na ordem dos boxes. */
  equipes: readonly string[];
  carros: readonly {
    equipe: string;
    veiculo?: VehicleSpec | undefined;
    modificadores?: ModificadoresDoPiloto | undefined;
  }[];
}

/** Abre a simulação desta corrida; null se a pista não tem traçado. */
export function abrirSimulacao({
  circuito,
  tempoDaVolta,
  pitCompleto,
  equipes,
  carros,
}: CorridaDaSimulacao) {
  // O porte vem nas unidades do desenho.
  const { comprimento, largura } = porteDaProva(carros);
  try {
    return new SimulacaoDaTela({
      circuito,
      tempoDaVolta,
      pitCompleto,
      vagas: carros.map(({ equipe }) => boxDaEquipe(equipes, equipe)),
      porte: {
        comprimento: comprimento * METROS_POR_UNIDADE,
        largura: largura * METROS_POR_UNIDADE,
      },
      marchaUnica: carros[0]?.veiculo?.categoria === 'KART',
      pilotos: carros.map(({ modificadores }) => modificadores ?? null),
    });
  } catch {
    return null;
  }
}

/** A posição do motor da corrida com o lugar que a física deu ao carro. */
export function posicaoSimulada(
  posicao: PosicaoNaTela,
  carro: CarroNaSimulacao,
  comprimento: number,
): PosicaoNaTela {
  const { lateralOffset, giro } = carro;
  return {
    ...posicao,
    noBox: false,
    progresso: carro.distancia / comprimento,
    naSimulacao: { lateralOffset, giro },
  };
}
