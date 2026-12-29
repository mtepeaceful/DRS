import { z } from 'zod';
import type { InventarioDTO } from './economia.js';
import { pilotoDe, TOKEN_INICIAL } from './tokens.js';
import { VEICULOS, type VeiculoId } from './veiculos.js';

/**
 * O capacete de quem pilota. É só visual. O texto é o nome de um capacete dos
 * baús (`galaxia`, do cosmético `capacete:galaxia`) ou de um piloto (`norris`);
 * os desenhos ficam no site (features/garagem/piloto).
 */
export const textoDoCapaceteSchema = z
  .string()
  .max(40)
  .regex(/^[a-z0-9_-]+$/, { error: 'Capacete inválido.' });

/**
 * O capacete que o carro do jogador leva: o escolhido por ele ou o do piloto da
 * roleta que está em uso. Sem nenhum dos dois é null, e a tela mostra o do
 * piloto oficial do carro. Nos carros de coleção, só o escolhido troca o de
 * quem corria com ele.
 */
export function capaceteDoCarro(
  carro: { carro?: string | undefined; capacete?: string | undefined },
  inventario: Pick<InventarioDTO, 'piloto'> | null | undefined,
): string | null {
  if (carro.capacete) return carro.capacete;
  const veiculo = carro.carro?.replace(/^carro:/, '');
  const deEpoca = veiculo && VEICULOS[veiculo as VeiculoId]?.categoria === 'F1';
  const { emUso } = pilotoDe(inventario);
  // O Novato não tem capacete próprio.
  return deEpoca || !emUso || emUso === TOKEN_INICIAL ? null : emUso;
}
