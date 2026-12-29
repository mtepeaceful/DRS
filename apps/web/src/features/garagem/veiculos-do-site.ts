import { type VehicleSpec, type VeiculoId, VEICULO_PADRAO, VEICULOS } from '@drs/contracts';
import { MODELOS_ESPECIAIS } from './modelos';
import type { MapaDeMateriais } from './papeis';

/**
 * De que veículo é cada modelo 3D do site, e o que falta arrumar num arquivo que
 * veio cru do Sketchfab. Fica fora de veiculo3d.ts para as páginas saberem a
 * ficha do carro sem carregar o three.js.
 */
export interface Receita {
  veiculo: VeiculoId;
  /** Só nos modelos que não passaram por scripts/preparar-modelos.mjs. */
  importado?: Importacao;
}

export interface Importacao {
  /** Para onde a frente do carro aponta no arquivo. */
  frente: '+x' | '-x' | '+z' | '-z';
  /** O nome do nó de cada roda no arquivo, em qualquer ordem. */
  rodas: readonly [string, string, string, string];
  /** Nome do material no arquivo → nome padrão. Os que já são MAT_* não precisam. */
  materiais?: MapaDeMateriais;
}

/** Os 11 carros de 2026 têm a mesma ficha; os outros dizem a sua em modelos.ts. */
const RECEITAS: Record<string, Receita> = Object.fromEntries(
  Object.entries(MODELOS_ESPECIAIS).map(([modelo, veiculo]) => [modelo, { veiculo }]),
);

export function receitaDo(modelo: string): Receita {
  return RECEITAS[modelo] ?? { veiculo: VEICULO_PADRAO };
}

export function veiculoDoModelo(modelo: string): VehicleSpec {
  return VEICULOS[receitaDo(modelo).veiculo];
}
