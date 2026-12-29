// O perfil da superfície: asfalto, água na pista e pintura do chão.
import { comAjustes } from './juntar';
import type { AjustesPorCircuito, Condicao, PerfilDaSuperficie } from './tipos';

const fabrica = ({ marca, hora, fotos }: Condicao): PerfilDaSuperficie => {
  const areia = marca === 'deserto' || marca === 'dunas';
  const noite = hora === 'noite';
  return {
    refletancia: 0.072,
    grao: 0.45,
    brilhoDoSol: 0.6,
    brilhoMolhado: noite ? (fotos ? 0.22 : 0.5) : 1,
    reflexoSeco: 0.6,
    reflexoMolhado: 0.42,
    // Nos níveis leves poucos refletores (ou nenhum) iluminam: escurecer mais apagaria a pista.
    escurecerMolhado: noite && !fotos ? 0.12 : 0.45,
    asperezaMolhada: 0.32,
    pocas: { comeca: 0.58, cheia: 0.7, aspereza: 0.03, escurecer: 0.3 },
    borracha: 0.3,
    freadas: 0.4,
    remendos: 0.16,
    areaDeRemendos: 0.1,
    trincas: 0.4,
    pedacosDeBorracha: 0.5,
    poeira: areia ? 0.5 : 0.18,
    corDaPoeira: areia ? '#b99a6b' : '#8d8577',
    corDaFaixaDeEscape: '#2c6b47',
    coresDoEscape: ['#2f5fa8', '#b8322c'],
  };
};

/** Asfalto novo: escuro, inteiro, quase sem remendo. */
const NOVO = { refletancia: 0.06, areaDeRemendos: 0.03, trincas: 0.12 };
/** Asfalto velho: claro, remendado e trincado. */
const GASTO = { refletancia: 0.086, areaDeRemendos: 0.16, remendos: 0.2, trincas: 0.6 };
/** Rua aberta ao trânsito no resto do ano. */
const DE_RUA = { areaDeRemendos: 0.2, trincas: 0.5, pedacosDeBorracha: 0.65 };

/** O que cada circuito tem de seu (só o que muda da fábrica). */
export const SUPERFICIE_POR_CIRCUITO: AjustesPorCircuito<PerfilDaSuperficie> = {
  albert_park: { refletancia: 0.065, areaDeRemendos: 0.06, trincas: 0.25 },
  americas: { ...GASTO, refletancia: 0.079, remendos: 0.24 },
  bahrain: { ...GASTO, refletancia: 0.088, areaDeRemendos: 0.06, poeira: 0.6 },
  baku: { ...DE_RUA, refletancia: 0.069, poeira: 0.3 },
  catalunya: {
    refletancia: 0.1,
    trincas: 0.4,
    borracha: 0.46,
    freadas: 0.6,
    corDaFaixaDeEscape: '#3f6f4c',
    coresDoEscape: ['#3b4d6b', '#7d3a35'],
  },
  hungaroring: { refletancia: 0.079, poeira: 0.35 },
  interlagos: { refletancia: 0.09, areaDeRemendos: 0.14, pocas: { comeca: 0.54, cheia: 0.67 } },
  jeddah: { ...NOVO, refletancia: 0.066, poeira: 0.35, corDaPoeira: '#b99a6b' },
  losail: { ...NOVO, refletancia: 0.067, corDaFaixaDeEscape: '#6b1f3a' },
  madring: { ...NOVO, pedacosDeBorracha: 0.3 },
  marina_bay: { ...DE_RUA, refletancia: 0.069, pocas: { comeca: 0.55, cheia: 0.68 } },
  miami: { ...NOVO, refletancia: 0.063, corDaFaixaDeEscape: '#17868c' },
  monaco: { ...DE_RUA, refletancia: 0.067, poeira: 0.05 },
  monza: { ...NOVO, refletancia: 0.065 },
  red_bull_ring: { refletancia: 0.074, trincas: 0.3 },
  rodriguez: { refletancia: 0.07, poeira: 0.35 },
  shanghai: { refletancia: 0.074, areaDeRemendos: 0.14 },
  silverstone: { refletancia: 0.1, trincas: 0.35 },
  spa: { refletancia: 0.082, pocas: { comeca: 0.54, cheia: 0.67 } },
  suzuka: { refletancia: 0.079, areaDeRemendos: 0.12, pocas: { comeca: 0.56, cheia: 0.69 } },
  vegas: { ...DE_RUA, ...NOVO, poeira: 0.25 },
  villeneuve: { refletancia: 0.065, areaDeRemendos: 0.05 },
  yas_marina: {
    refletancia: 0.09,
    poeira: 0.3,
    corDaPoeira: '#b99a6b',
    corDaFaixaDeEscape: '#23609b',
  },
  zandvoort: { refletancia: 0.074, poeira: 0.45 },
};

export const superficieDe = (condicao: Condicao) =>
  comAjustes(fabrica(condicao), SUPERFICIE_POR_CIRCUITO, condicao);
