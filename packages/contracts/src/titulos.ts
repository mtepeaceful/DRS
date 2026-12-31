import { z } from 'zod';
import { COSMETICO_DO_SENNA, cosmeticoPorId } from './cosmeticos.js';
import { type InventarioDTO, NIVEL_MAXIMO_DA_PECA } from './economia.js';
import { pilotoDe } from './tokens.js';

/**
 * Os títulos e as bordas do perfil: quase todos vêm com o nível do jogador, e
 * alguns com um feito. Só aparência: nada aqui muda o carro.
 */

export const TITULOS = [
  { id: 'novato', nivel: 1 },
  { id: 'promessa', nivel: 5 },
  { id: 'titular', nivel: 10 },
  { id: 'estrela', nivel: 15 },
  { id: 'vip', feito: 'vip' },
  { id: 'vip-lenda', feito: 'vip-6' },
  { id: 'campeao', nivel: 20 },
  { id: 'lenda', nivel: 30 },
  { id: 'colecionador', feito: 'dez-visuais' },
  { id: 'mecanico', feito: 'peca-no-maximo' },
  { id: 'rei-da-chuva', feito: 'token-do-senna' },
] as const;

export const BORDAS = [
  { id: 'simples', nivel: 1 },
  { id: 'bronze', nivel: 5 },
  { id: 'prata', nivel: 10 },
  { id: 'ouro', nivel: 15 },
  { id: 'vip', feito: 'vip' },
  { id: 'vip-animada', feito: 'vip-3' },
  { id: 'vip-lenda', feito: 'vip-6' },
  { id: 'diamante', nivel: 25 },
  { id: 'senna', feito: 'pintura-do-senna' },
] as const;

export type IdDoTitulo = (typeof TITULOS)[number]['id'];
export type IdDaBorda = (typeof BORDAS)[number]['id'];
export type Feito = Extract<
  (typeof TITULOS)[number] | (typeof BORDAS)[number],
  { feito: string }
>['feito'];

const idsDosTitulos = TITULOS.map(({ id }) => id) as [IdDoTitulo, ...IdDoTitulo[]];
const idsDasBordas = BORDAS.map(({ id }) => id) as [IdDaBorda, ...IdDaBorda[]];

export const visualDoPerfilSchema = z.object({
  titulo: z.enum(idsDosTitulos),
  borda: z.enum(idsDasBordas),
});

export type VisualDoPerfilDTO = z.infer<typeof visualDoPerfilSchema>;

/** Visuais ganhos para o título de colecionador. */
export const VISUAIS_DO_COLECIONADOR = 10;

function cumpriu(feito: Feito, inventario: InventarioDTO) {
  const colecao = inventario.colecao ?? {};

  switch (feito) {
    case 'dez-visuais':
      return Object.keys(colecao).filter(cosmeticoPorId).length >= VISUAIS_DO_COLECIONADOR;
    case 'peca-no-maximo':
      return Object.values(inventario.pecas).includes(NIVEL_MAXIMO_DA_PECA);
    case 'token-do-senna':
      return 'senna' in pilotoDe(inventario).tokens;
    case 'pintura-do-senna':
      return (colecao[COSMETICO_DO_SENNA] ?? 0) > 0;
    case 'vip':
      return (inventario.vip ?? 0) >= 1;
    case 'vip-3':
      return (inventario.vip ?? 0) >= 3;
    case 'vip-6':
      return (inventario.vip ?? 0) >= 6;
  }
}

/** O título ou a borda já é da pessoa. */
export function liberado(
  item: (typeof TITULOS)[number] | (typeof BORDAS)[number],
  nivel: number,
  inventario: InventarioDTO,
) {
  return 'nivel' in item ? nivel >= item.nivel : cumpriu(item.feito, inventario);
}

/** O que o perfil mostra: o escolhido ou, sem escolha, o melhor do nível. */
export function visualDoPerfil(inventario: InventarioDTO, nivel: number): VisualDoPerfilDTO {
  const escolhido = visualDoPerfilSchema.safeParse(inventario.visual);
  if (escolhido.success) return escolhido.data;

  return {
    titulo: TITULOS.findLast((item) => 'nivel' in item && nivel >= item.nivel)?.id ?? 'novato',
    borda: BORDAS.findLast((item) => 'nivel' in item && nivel >= item.nivel)?.id ?? 'simples',
  };
}

/** A escolha vale: o título e a borda já são da pessoa. */
export function podeUsarVisual(
  { titulo, borda }: VisualDoPerfilDTO,
  nivel: number,
  inventario: InventarioDTO,
) {
  return [TITULOS.find(({ id }) => id === titulo), BORDAS.find(({ id }) => id === borda)].every(
    (item) => item !== undefined && liberado(item, nivel, inventario),
  );
}

/** O melhor título e a melhor borda de um nível do VIP. */
export function visualDoVip(nivel: number): VisualDoPerfilDTO {
  if (nivel >= 6) return { titulo: 'vip-lenda', borda: 'vip-lenda' };
  return { titulo: 'vip', borda: nivel >= 3 ? 'vip-animada' : 'vip' };
}
