// O perfil da superfície: asfalto, água na pista e pintura do chão.
import { comAjustes } from './juntar';
import type { AjustesPorCircuito, Condicao, PerfilDaSuperficie } from './tipos';

const fabrica = ({ chuva }: Condicao): PerfilDaSuperficie => ({
  reflexoSeco: 0.12,
  reflexoMolhado: 2.3,
  // Na largada com chuva a textura do asfalto já vem escura: o shader escurece menos.
  escurecerMolhado: chuva ? 0.18 : 0.42,
  asperezaMolhada: 0.32,
  pocas: { comeca: 0.58, cheia: 0.72, aspereza: 0.03, escurecer: 0.45 },
  borracha: 0.16,
  freadas: 0.35,
  remendos: 0.2,
  trincas: 0.45,
  corDaFaixaDeEscape: chuva ? '#1d4a33' : '#2c6b47',
});

/** O que cada circuito tem de seu (só o que muda da fábrica). */
export const SUPERFICIE_POR_CIRCUITO: AjustesPorCircuito<PerfilDaSuperficie> = {};

export const superficieDe = (condicao: Condicao) =>
  comAjustes(fabrica(condicao), SUPERFICIE_POR_CIRCUITO, condicao);
