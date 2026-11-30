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
  // ---------- cores sólidas ----------
  {
    id: 'mercedes-malasia-2026',
    equipe: 'mercedes',
    modelo: 'w17',
    nome: { pt: 'Verde Petronas', en: 'Petronas Green' },
    corrida: { pt: 'GP da Malásia', en: 'Malaysian GP' },
    data: '2026-10-04',
    historia: {
      pt: 'O prata deu lugar ao verde da Petronas, a patrocinadora malaia, na volta da F1 a Sepang depois de nove anos.',
      en: 'The silver gave way to the green of Petronas, the Malaysian sponsor, as F1 returned to Sepang after nine years.',
    },
    cores: [
      ['#849294', '#009b8d'],
      ['#00a29b', '#d9dfe1'],
    ],
    acento: '#00a19b',
    amostra: ['#009b8d', '#0b0b0b'],
  },
  {
    id: 'mercedes-austin-2026',
    equipe: 'mercedes',
    modelo: 'w17',
    nome: { pt: 'Azul MANUFAKTUR', en: 'MANUFAKTUR Blue' },
    corrida: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    data: '2026-10-25',
    historia: {
      pt: 'Feita com o MANUFAKTUR, o programa de personalização da Mercedes: o prata virou um azul metálico em Austin.',
      en: 'Made with MANUFAKTUR, Mercedes’ personalisation programme: the silver became a metallic blue in Austin.',
    },
    cores: [['#849294', '#1d4f9c']],
    acabamento: 'metalico',
    acento: '#3d7bdc',
    amostra: ['#1d4f9c', '#00a29b'],
  },
  {
    id: 'mclaren-silverstone-2026',
    equipe: 'mclaren',
    modelo: 'mcl40',
    nome: { pt: 'Branca M2B', en: 'M2B White' },
    corrida: { pt: 'GP da Inglaterra', en: 'British GP' },
    data: '2026-07-05',
    historia: {
      pt: 'Branca, como o M2B, o primeiro carro da McLaren, que marcou o primeiro ponto da equipe na Inglaterra em 1966.',
      en: 'White, like the M2B, McLaren’s first car, which scored the team’s first point in Britain in 1966.',
    },
    cores: [
      ['#ff6400', '#f1f1ee'],
      ['#095164', '#f1f1ee'],
      ['#222053', '#1d5c3c'],
    ],
    logos: '#141414',
    logosAlvo: 'vermelhos',
    acento: '#2e8b57',
    amostra: ['#f1f1ee', '#1d5c3c'],
  },
  {
    id: 'aston-martin-austin-2026',
    equipe: 'aston-martin',
    modelo: 'amr26',
    nome: { pt: 'Cognizant', en: 'Cognizant' },
    corrida: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    data: '2026-10-25',
    historia: {
      pt: 'Tons de azul ao lado do verde da Aston Martin, para os cinco anos de parceria com a Cognizant.',
      en: 'Shades of blue beside Aston Martin green, for five years of partnership with Cognizant.',
    },
    cores: [
      ['#016563', '#016563'],
      ['#181818', '#14286b'],
      ['#cde35a', '#3f8cff'],
    ],
    desenho: [
      {
        tipo: 'faixa',
        cor: '#1f56d6',
        vista: 'lado',
        area: { x: [-2.0, 1.2], y: [0.08, 0.36] },
      },
      {
        tipo: 'listras',
        cores: ['#1f56d6', '#00000000', '#00000000', '#00000000'],
        largura: 0.05,
        angulo: -18,
        vista: 'cima',
        area: { x: [-1.8, 1.5] },
      },
    ],
    acento: '#3f8cff',
    amostra: ['#016563', '#14286b'],
  },
  {
    id: 'aston-martin-las-vegas-2026',
    equipe: 'aston-martin',
    modelo: 'amr26',
    nome: { pt: 'CoreWeave', en: 'CoreWeave' },
    corrida: { pt: 'GP de Las Vegas', en: 'Las Vegas GP' },
    data: '2026-11-21',
    historia: {
      pt: 'Preto e branco no lugar do verde, com curvas que lembram o ar passando pelo carro. Feita com a CoreWeave.',
      en: 'Black and white instead of green, with curves that recall air flowing over the car. Made with CoreWeave.',
    },
    cores: [
      ['#016563', '#f2f2f2'],
      ['#cde35a', '#f2f2f2'],
      ['#181818', '#101010'],
    ],
    logos: '#101010',
    desenho: [
      {
        tipo: 'ondas',
        cores: ['#101010'],
        quantidade: 16,
        grossura: 0.016,
        area: { x: [-2.0, 1.4], y: [0.15, 0.9] },
      },
    ],
    acento: '#e8e8e8',
    amostra: ['#f2f2f2', '#101010'],
  },
  {
    id: 'racing-bulls-miami-2026',
    equipe: 'racing-bulls',
    modelo: 'vcarb03',
    nome: { pt: 'Summer Edition', en: 'Summer Edition' },
    corrida: { pt: 'GP de Miami', en: 'Miami GP' },
    data: '2026-05-03',
    historia: {
      pt: 'Amarelo de sol de verão e preto, inspirada na lata da Red Bull Summer Edition, para o fim de semana em Miami.',
      en: 'Summer-sun yellow and black, inspired by the Red Bull Summer Edition can, for the Miami weekend.',
    },
    cores: [
      ['#f3f5f9', '#ffd21f'],
      ['#1634cc', '#121212'],
    ],
    acento: '#ffd21f',
    amostra: ['#ffd21f', '#121212'],
  },
  {
    id: 'audi-monaco-2026',
    equipe: 'audi',
    modelo: 'r26',
    nome: { pt: 'Nuvolari', en: 'Nuvolari' },
    corrida: { pt: 'GP de Mônaco', en: 'Monaco GP' },
    data: '2026-06-07',
    historia: {
      pt: 'O amarelo de Tazio Nuvolari, ídolo da Auto Union, no lugar do vermelho atrás do sidepod e nos anéis.',
      en: 'The yellow of Tazio Nuvolari, the Auto Union hero, in place of the red behind the sidepod and on the rings.',
    },
    cores: [['#e74501', '#ffc72c']],
    logos: '#ffc72c',
    logosAlvo: 'vermelhos',
    numero: '#ffc72c',
    acento: '#ffc72c',
    amostra: ['#e6e3e6', '#ffc72c'],
  },
  {
    id: 'williams-madri-2026',
    equipe: 'williams',
    modelo: 'fw48',
    nome: { pt: 'FW07C', en: 'FW07C' },
    corrida: { pt: 'GP da Espanha', en: 'Spanish GP' },
    data: '2026-09-13',
    historia: {
      pt: 'Branco, verde e azul-marinho do FW07C, campeão de 1981, o último Williams a correr em Madri.',
      en: 'The white, green and navy of the FW07C, the 1981 champion and the last Williams to race in Madrid.',
    },
    cores: [
      ['#2342e0', '#f4f4f2'],
      ['#41b6e7', '#1f7a46'],
    ],
    desenho: [
      { tipo: 'faixa', cor: '#13224a', vista: 'lado', area: { x: [-2.8, 2.8], y: [0, 0.3] } },
      { tipo: 'faixa', cor: '#1f7a46', vista: 'lado', area: { x: [-2.8, 2.8], y: [0.3, 0.38] } },
    ],
    acento: '#2f9e5c',
    amostra: ['#f4f4f2', '#1f7a46'],
  },
  // ---------- acabamentos ----------
  {
    id: 'mclaren-monaco-2026',
    equipe: 'mclaren',
    modelo: 'mcl40',
    nome: { pt: '1000 GPs', en: '1000 GPs' },
    corrida: { pt: 'GP de Mônaco', en: 'Monaco GP' },
    data: '2026-06-07',
    historia: {
      pt: 'Papaya metálico e antracite, com um 1000 no sidepod: a milésima corrida da McLaren, 60 anos depois da estreia em Mônaco.',
      en: 'Metallic papaya and anthracite with a 1000 on the sidepod: McLaren’s thousandth race, 60 years after its Monaco debut.',
    },
    cores: [
      ['#ff6400', '#ff7417'],
      ['#080808', '#2a2c31'],
      ['#095164', '#2a2c31'],
      ['#222053', '#2a2c31'],
    ],
    acabamento: 'metalico',
    desenho: [
      {
        tipo: 'texto',
        texto: '1000',
        cor: '#ff7417',
        italico: true,
        vista: 'lado',
        area: { x: [-0.05, 0.75], y: [0.16, 0.36] },
      },
    ],
    acento: '#ff7417',
    amostra: ['#ff7417', '#2a2c31'],
  },
  {
    id: 'williams-las-vegas-2026',
    equipe: 'williams',
    modelo: 'fw48',
    nome: { pt: 'Cromada', en: 'Chrome' },
    corrida: { pt: 'GP de Las Vegas', en: 'Las Vegas GP' },
    data: '2026-11-21',
    historia: {
      pt: 'Azul cromado com faixas de arco-íris no sidepod e na tampa do motor, feita com a Atlassian para as luzes de Las Vegas.',
      en: 'Blue chrome with rainbow stripes on the sidepod and engine cover, made with Atlassian for the Las Vegas lights.',
    },
    cores: [
      ['#2342e0', '#4f78e8'],
      ['#41b6e7', '#9fd8ff'],
    ],
    acabamento: 'cromado',
    desenho: [
      { tipo: 'arco-iris', vista: 'lado', area: { x: [-1.5, 0.3], y: [0.4, 0.47] } },
      { tipo: 'arco-iris', vista: 'cima', area: { x: [-1.8, -0.2], z: [-0.05, 0.05] } },
    ],
    acento: '#6d8cff',
    amostra: ['#4f78e8', '#ff3b6b'],
  },
  {
    id: 'aston-martin-monaco-2026',
    equipe: 'aston-martin',
    modelo: 'amr26',
    nome: { pt: 'Da rocha à pista', en: 'From Rock to Racetrack' },
    corrida: { pt: 'GP de Mônaco', en: 'Monaco GP' },
    data: '2026-06-07',
    historia: {
      pt: 'Envelopamento iridescente em ouro, cobre e alumínio, com hexágonos que levam ao verde. Feita com a mineradora Maaden.',
      en: 'An iridescent wrap in gold, copper and aluminium, with hexagons fading into the green. Made with the miner Maaden.',
    },
    cores: [
      ['#016563', '#b8894a'],
      ['#cde35a', '#d8b878'],
    ],
    acabamento: 'iridescente',
    desenho: [
      {
        tipo: 'hexagonos',
        cores: ['#016563', '#0f3d33', '#181818'],
        tamanho: 0.13,
        preenchidos: 0.3,
        area: { x: [-2.2, -0.6] },
      },
    ],
    acento: '#d0a560',
    amostra: ['#b8894a', '#016563'],
  },
  {
    id: 'cadillac-las-vegas-2026',
    equipe: 'cadillac',
    modelo: 'mac26',
    nome: { pt: 'Placa de circuito', en: 'Circuit Board' },
    corrida: { pt: 'GP de Las Vegas', en: 'Las Vegas GP' },
    data: '2026-11-21',
    historia: {
      pt: 'Iridescente, com uma rede fina de linhas de arco-íris, como se a tinta tivesse sido raspada até a fiação de dentro.',
      en: 'Iridescent, with a fine web of rainbow lines, as if the paint had been scraped back to the wiring underneath.',
    },
    cores: [],
    cinzas: ['#0a0a0c', '#d9dde6'],
    acabamento: 'iridescente',
    rodas: '#c9d2ff',
    desenho: [
      {
        tipo: 'circuito',
        cores: ['#ff4f8b', '#ffb13b', '#5be37d', '#3cb6ff', '#8f6bff'],
        densidade: 260,
      },
    ],
    acento: '#9fb4ff',
    amostra: ['#d9dde6', '#8f6bff'],
  },
  {
    id: 'audi-singapura-2026',
    equipe: 'audi',
    modelo: 'r26',
    nome: { pt: 'Peranakan', en: 'Peranakan' },
    corrida: { pt: 'GP de Singapura', en: 'Singapore GP' },
    data: '2026-10-11',
    historia: {
      pt: 'Cinza titânio com azul e roxo, e os motivos dos azulejos peranakan no sidepod e na asa traseira.',
      en: 'Titanium grey with blue and purple, and the motifs of Peranakan tiles on the sidepod and rear wing.',
    },
    cores: [
      ['#95969c', '#8a8f97'],
      ['#e6e3e6', '#8a8f97'],
      ['#e74501', '#5a3fd1'],
    ],
    logos: '#5a3fd1',
    logosAlvo: 'vermelhos',
    acabamento: 'metalico',
    desenho: [
      {
        tipo: 'rosetas',
        cores: ['#2f5bd8', '#7b4fe0', '#c9cfe0'],
        tamanho: 0.14,
        vista: 'lado',
        area: { x: [-1.25, 0.1], y: [0.12, 0.62] },
      },
    ],
    acento: '#7b6cf0',
    amostra: ['#8a8f97', '#5a3fd1'],
  },
  {
    id: 'ferrari-monza-2026',
    equipe: 'ferrari',
    modelo: 'sf26',
    nome: { pt: 'Schumacher F310', en: 'Schumacher F310' },
    corrida: { pt: 'GP da Itália', en: 'Italian GP' },
    data: '2026-09-06',
    historia: {
      pt: 'Toda vermelha como a F310, para os 30 anos da chegada de Michael Schumacher, com sete estrelas no bico e rodas douradas.',
      en: 'All red like the F310, for 30 years since Michael Schumacher arrived, with seven stars on the nose and gold wheels.',
    },
    cores: [
      ['#ad0404', '#c40808'],
      ['#f8faf7', '#c40808'],
    ],
    rodas: '#c9a24a',
    desenho: [
      {
        tipo: 'estrelas',
        cor: '#ffffff',
        quantidade: 7,
        tamanho: 0.07,
        arranjo: 'fila',
        vista: 'cima',
        area: { x: [1.55, 2.35], z: [-0.07, 0.07] },
      },
    ],
    acento: '#e01010',
    amostra: ['#c40808', '#c9a24a'],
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
