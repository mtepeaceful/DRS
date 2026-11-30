import type { ModeloDoSite } from './modelos';

/**
 * Pinturas especiais que as equipes usaram em corridas de 2026. Cada uma é
 * aplicada por cima do carro baixado, sem trocar a malha nem baixar nada:
 * o shader troca as cores da pintura, recolore os logos e projeta um desenho
 * na carroceria (veja tinta.ts). Fica fora de tinta.ts para as páginas
 * listarem as pinturas sem carregar o three.js.
 */
export interface Tinta {
  id: string;
  /** O id da equipe na montagem (catalogo.ts). */
  equipe: string;
  modelo: ModeloDoSite;
  nome: { pt: string; en: string };
  corrida: { pt: string; en: string };
  /** Data da corrida (AAAA-MM-DD). */
  data: string;
  historia: { pt: string; en: string };
  /**
   * Trocas de cor na textura de pintura: [cor que está no modelo, cor nova].
   * A primeira cor nova é a do corpo do carro, onde entra o desenho.
   */
  cores: readonly (readonly [string, string])[];
  /** Logos escuros e vermelhos do carro passam a esta cor. */
  logos?: string;
  /** O número do carro passa a esta cor. */
  numero?: string;
  /** Asa dianteira e traseira em preto, como carbono sem pintura. */
  asasPretas?: boolean;
  /** Estilhaços projetados na carroceria. */
  desenho?: { cores: readonly string[]; quantidade: number; tamanho: readonly [number, number] };
  /** A cor de destaque da página enquanto a pintura está no carro. */
  acento: string;
  /** Cores da bolinha que representa a pintura na lista. */
  amostra: readonly string[];
}

export const TINTAS: readonly Tinta[] = [
  {
    id: 'audi-sao-paulo-2026',
    equipe: 'audi',
    modelo: 'r26',
    nome: { pt: 'Piso Paulista', en: 'Piso Paulista' },
    corrida: { pt: 'GP de São Paulo', en: 'São Paulo GP' },
    data: '2026-11-08',
    historia: {
      pt: 'Verde-escuro e dourado, com o desenho das calçadas de São Paulo. Feita pela Revolut para a corrida em casa do Gabriel Bortoleto, em Interlagos.',
      en: 'Dark green and gold, with the pattern of São Paulo’s pavements. Designed by Revolut for Gabriel Bortoleto’s home race at Interlagos.',
    },
    cores: [
      ['#95969c', '#173a2c'],
      ['#e74501', '#173a2c'],
    ],
    logos: '#f2f2f2',
    numero: '#d6b36c',
    asasPretas: true,
    desenho: {
      cores: ['#d6b36c', '#b8925a', '#e3c98d', '#9c7b4b'],
      quantidade: 150,
      tamanho: [0.03, 0.12],
    },
    acento: '#c8a464',
    amostra: ['#173a2c', '#d6b36c'],
  },
];

export function tintaPorId(id: string | null | undefined) {
  return TINTAS.find((tinta) => tinta.id === id);
}

/** As pinturas especiais de uma equipe da montagem, da mais nova para a mais antiga. */
export function tintasDaEquipe(equipe: string) {
  return TINTAS.filter((tinta) => tinta.equipe === equipe).sort((a, b) =>
    b.data.localeCompare(a.data),
  );
}
