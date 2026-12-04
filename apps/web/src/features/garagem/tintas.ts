import type { ModeloDoSite } from './modelos';

/**
 * Pinturas especiais que as equipes usaram em corridas de 2026. Cada uma é
 * aplicada por cima do carro baixado, sem trocar a malha nem baixar nada:
 * o shader troca as cores da pintura, recolore os logos, muda o acabamento e
 * projeta um desenho na carroceria (veja tinta.ts e desenhos.ts). Fica fora
 * de tinta.ts para as páginas listarem as pinturas sem carregar o three.js.
 * São redesenhos nossos a partir das fotos de cada corrida, não as artes
 * oficiais.
 */

/** Um trecho do carro em metros: x do bico (+2,8) à asa traseira (-2,8). */
export interface Area {
  x: readonly [number, number];
  /** Altura, na vista de lado (0 é o chão). */
  y?: readonly [number, number];
  /** Largura, na vista de cima (0 é o meio do carro). */
  z?: readonly [number, number];
}

interface Base {
  area?: Area;
  /** Só de lado ou só de cima; sem isso, nas duas vistas. */
  vista?: 'lado' | 'cima';
}

/** Uma camada do desenho projetado na carroceria. */
export type Camada = Base &
  (
    | {
        tipo: 'estilhacos';
        cores: readonly string[];
        densidade: number;
        tamanho: readonly [number, number];
      }
    | {
        tipo: 'estrelas';
        cor: string;
        quantidade: number;
        tamanho: number;
        arranjo?: 'grade' | 'fila';
      }
    | { tipo: 'listras'; cores: readonly string[]; largura: number; angulo?: number }
    | { tipo: 'hexagonos'; cores: readonly string[]; tamanho: number; preenchidos: number }
    | { tipo: 'circuito'; cores: readonly string[]; densidade: number }
    | { tipo: 'planta'; cor: string; densidade: number }
    | { tipo: 'union-jack' }
    | { tipo: 'pinceladas'; cor: string; quantidade: number }
    | { tipo: 'bordado'; cor: string; tamanho: number }
    | { tipo: 'faixa'; cor: string }
    | { tipo: 'texto'; texto: string; cor: string; italico?: boolean }
    | { tipo: 'ondas'; cores: readonly string[]; quantidade: number; grossura: number }
    | { tipo: 'arco-iris' }
    | { tipo: 'xadrez'; cores: readonly [string, string]; tamanho: number }
    | { tipo: 'rosetas'; cores: readonly string[]; tamanho: number }
  );

export type Acabamento = 'metalico' | 'acetinado' | 'fosco' | 'cromado' | 'iridescente';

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
   * Só as partes trocadas recebem o desenho e o acabamento; para desenhar
   * sobre uma cor que fica, troque a cor por ela mesma. Até 6 trocas.
   */
  cores: readonly (readonly [string, string])[];
  /**
   * Preto, branco e cinzas da pintura viram um degradê entre estas duas
   * cores (a escura e a clara). Serve para os carros com a pintura desenhada
   * em preto e branco fino (Cadillac e Haas), em que a cor exata se perde.
   */
  cinzas?: readonly [string, string];
  /** Logos escuros e vermelhos do carro passam a esta cor. */
  logos?: string;
  /** Só os logos vermelhos (ou só os escuros) mudam de cor. */
  logosAlvo?: 'escuros' | 'vermelhos';
  /** O número do carro passa a esta cor. */
  numero?: string;
  /** Redesenha o número e o nome do piloto (só nos carros que têm o molde). */
  piloto?: { numero: string; nome: string; sobrenome: string };
  /** Asa dianteira e traseira nesta cor (as partes pintadas). */
  asas?: string;
  /** Cubos das rodas nesta cor, metálicos. */
  rodas?: string;
  acabamento?: Acabamento;
  /** Camadas projetadas na carroceria, de baixo para cima. */
  desenho?: readonly Camada[];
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
    piloto: { numero: '5', nome: 'GABRIEL', sobrenome: 'BORTOLETO' },
    asas: '#050505',
    desenho: [
      // Estilhaços esparsos no carro todo e um campo denso no sidepod.
      {
        tipo: 'estilhacos',
        cores: ['#d6b36c', '#b8925a', '#e3c98d', '#9c7b4b'],
        densidade: 10,
        tamanho: [0.03, 0.1],
      },
      {
        tipo: 'estilhacos',
        cores: ['#d6b36c', '#b8925a', '#e3c98d', '#9c7b4b'],
        densidade: 34,
        tamanho: [0.04, 0.13],
        area: { x: [-1.3, 0.9], y: [0.12, 0.78], z: [-0.9, 0.9] },
      },
    ],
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
