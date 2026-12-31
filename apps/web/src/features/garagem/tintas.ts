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

export type Acabamento =
  'metalico' | 'acetinado' | 'fosco' | 'cromado' | 'iridescente' | 'perolado' | 'diamantado';

/**
 * O brilho de cada acabamento: metal, aspereza e verniz (a camada de resina
 * por cima da tinta). O fosco e o acetinado de verdade não levam verniz.
 */
export const ACABAMENTOS: Record<Acabamento, { metal: number; aspereza: number; verniz: number }> =
  {
    metalico: { metal: 0.55, aspereza: 0.28, verniz: 1 },
    acetinado: { metal: 0.25, aspereza: 0.5, verniz: 0.12 },
    fosco: { metal: 0, aspereza: 0.85, verniz: 0 },
    cromado: { metal: 1, aspereza: 0.1, verniz: 0.4 },
    iridescente: { metal: 0.6, aspereza: 0.22, verniz: 0.75 },
    // O do VIP: brilho de pérola, a cor muda só um pouco com o ângulo.
    perolado: { metal: 0.35, aspereza: 0.18, verniz: 1 },
    diamantado: { metal: 0.85, aspereza: 0.08, verniz: 1 },
  };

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
  /** O carro todo nesta cor, sem os patrocinadores nem o número que vieram nele. */
  lisa?: string;
  /** O carbono à vista na carenagem passa a esta cor, para a pintura não ficar com pedaços pretos. */
  carbono?: string;
  /**
   * Carros de coleção: cada tom da textura vai para a cor de fábrica mais
   * parecida (principal, segunda) e dali para a nova (principal, segunda, detalhes).
   */
  tons?: { de: readonly [string, string]; para: readonly [string, string, string] };
  /** Assoalho e suspensão vêm na textura da pintura: o que é escuro e não está à vista não muda. */
  guardaEscuro?: boolean;
  /** Fora do carro dela: o desenho é ajustado ao comprimento e à altura deste. */
  adaptada?: boolean;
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
      ['#c4c6ca', '#173a2c'],
      ['#ec1d1f', '#173a2c'],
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
    cores: [['#ec1d1f', '#ffc72c']],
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
      ['#c4c6ca', '#8a8f97'],
      ['#e6e3e6', '#8a8f97'],
      ['#ec1d1f', '#5a3fd1'],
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
  // ---------- desenhos ----------
  {
    id: 'cadillac-miami-2026',
    equipe: 'cadillac',
    modelo: 'mac26',
    nome: { pt: 'Americana', en: 'Americana' },
    corrida: { pt: 'GP de Miami', en: 'Miami GP' },
    data: '2026-05-03',
    historia: {
      pt: 'A primeira corrida em casa: preto e branco de sempre, 50 estrelas na asa dianteira e USA em vermelho, branco e azul na traseira.',
      en: 'The first home race: the usual black and white, 50 stars on the front wing and USA in red, white and blue at the back.',
    },
    cores: [],
    cinzas: ['#050505', '#ffffff'],
    desenho: [
      {
        tipo: 'estrelas',
        cor: '#ffffff',
        quantidade: 50,
        tamanho: 0.045,
        arranjo: 'grade',
        vista: 'cima',
        area: { x: [1.7, 2.45], z: [-0.95, 0.95] },
      },
      {
        tipo: 'listras',
        cores: ['#b22234', '#ffffff'],
        largura: 0.045,
        angulo: -12,
        vista: 'lado',
        area: { x: [-1.7, -0.7], y: [0.62, 0.95] },
      },
      {
        tipo: 'texto',
        texto: 'USA',
        cor: '#b22234',
        vista: 'lado',
        area: { x: [-2.75, -2.15], y: [0.62, 0.92] },
      },
    ],
    acento: '#d03a4a',
    amostra: ['#050505', '#b22234'],
  },
  {
    id: 'cadillac-silverstone-2026',
    equipe: 'cadillac',
    modelo: 'mac26',
    nome: { pt: '250 anos dos EUA', en: 'USA 250' },
    corrida: { pt: 'GP da Inglaterra', en: 'British GP' },
    data: '2026-07-05',
    historia: {
      pt: 'No fim de semana de 4 de julho, os 250 anos da independência americana: vermelho, branco e azul, com estrelas e listras.',
      en: 'On the Fourth of July weekend, 250 years of American independence: red, white and blue, with stars and stripes.',
    },
    cores: [],
    cinzas: ['#0b2a66', '#f6f6f6'],
    desenho: [
      {
        tipo: 'estrelas',
        cor: '#ffffff',
        quantidade: 50,
        tamanho: 0.05,
        arranjo: 'grade',
        vista: 'cima',
        area: { x: [1.7, 2.45], z: [-0.95, 0.95] },
      },
      {
        tipo: 'listras',
        cores: ['#b22234', '#f6f6f6'],
        largura: 0.06,
        vista: 'lado',
        area: { x: [-1.9, -0.4], y: [0.5, 1.0] },
      },
      {
        tipo: 'listras',
        cores: ['#b22234', '#f6f6f6'],
        largura: 0.06,
        angulo: 90,
        vista: 'cima',
        area: { x: [-1.9, -0.4], z: [-0.5, 0.5] },
      },
    ],
    acento: '#3c6fd6',
    amostra: ['#0b2a66', '#b22234'],
  },
  {
    id: 'cadillac-austin-2026',
    equipe: 'cadillac',
    modelo: 'mac26',
    nome: { pt: 'Caubói', en: 'Cowboy' },
    corrida: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    data: '2026-10-25',
    historia: {
      pt: 'Bordado branco de caubói sobre preto brilhante, feito com o estúdio de design da GM em homenagem ao Velho Oeste.',
      en: 'White cowboy embroidery on gloss black, made with GM Design Studios as a tribute to the American West.',
    },
    cores: [],
    cinzas: ['#050505', '#141414'],
    desenho: [
      {
        tipo: 'bordado',
        cor: '#f2f2f2',
        tamanho: 0.2,
        area: { x: [-2.0, 1.2], y: [0.12, 1.0] },
      },
    ],
    acento: '#e6e6e6',
    amostra: ['#0c0c0c', '#f2f2f2'],
  },
  {
    id: 'williams-silverstone-2026',
    equipe: 'williams',
    modelo: 'fw48',
    nome: { pt: 'Union Jack', en: 'Union Jack' },
    corrida: { pt: 'GP da Inglaterra', en: 'British GP' },
    data: '2026-07-05',
    historia: {
      pt: 'A bandeira britânica no bico e na lateral do chassi, para a corrida em casa da Williams em Silverstone.',
      en: 'The Union Jack on the nose and the side of the chassis, for Williams’ home race at Silverstone.',
    },
    cores: [['#2342e0', '#1f3fd0']],
    desenho: [
      { tipo: 'union-jack', vista: 'cima', area: { x: [1.0, 2.2], z: [-0.22, 0.22] } },
      { tipo: 'union-jack', vista: 'lado', area: { x: [0.35, 1.35], y: [0.22, 0.62] } },
    ],
    acento: '#c8102e',
    amostra: ['#012169', '#c8102e'],
  },
  {
    id: 'ferrari-austin-2026',
    equipe: 'ferrari',
    modelo: 'sf26',
    nome: { pt: 'Planta HP', en: 'HP Blueprint' },
    corrida: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    data: '2026-10-25',
    historia: {
      pt: 'Os desenhos técnicos do carro, como numa planta, impressos na carroceria com a HP: o caminho da ideia até a pista.',
      en: 'The car’s technical drawings, like a blueprint, printed on the bodywork with HP: the path from idea to track.',
    },
    cores: [
      ['#ad0404', '#ad0404'],
      ['#f8faf7', '#f8faf7'],
    ],
    desenho: [{ tipo: 'planta', cor: '#f4d9d9', densidade: 26 }],
    acento: '#ff3b3b',
    amostra: ['#ad0404', '#f4d9d9'],
  },
  {
    id: 'racing-bulls-japao-2026',
    equipe: 'racing-bulls',
    modelo: 'vcarb03',
    nome: { pt: 'Caligrafia', en: 'Calligraphy' },
    corrida: { pt: 'GP do Japão', en: 'Japanese GP' },
    data: '2026-03-29',
    historia: {
      pt: 'Branco, vermelho e prata da época das cerejeiras, com pinceladas da calígrafa Bisen Aoyagi correndo pelo carro.',
      en: 'The white, red and silver of cherry blossom season, with brush strokes by calligrapher Bisen Aoyagi running across the car.',
    },
    cores: [
      ['#f3f5f9', '#f6f4f2'],
      ['#1634cc', '#c8102e'],
    ],
    desenho: [
      {
        tipo: 'pinceladas',
        cor: '#1b1b1b',
        quantidade: 26,
        area: { x: [-2.0, 1.6], y: [0.12, 0.95] },
      },
      {
        tipo: 'pinceladas',
        cor: '#c8102e',
        quantidade: 12,
        area: { x: [-1.8, 1.2], y: [0.15, 0.9] },
      },
    ],
    acento: '#e0435a',
    amostra: ['#f6f4f2', '#c8102e'],
  },
  {
    id: 'racing-bulls-barcelona-2026',
    equipe: 'racing-bulls',
    modelo: 'vcarb03',
    nome: { pt: 'VCARB FC', en: 'VCARB FC' },
    corrida: { pt: 'GP de Barcelona', en: 'Barcelona GP' },
    data: '2026-06-14',
    historia: {
      pt: 'Uma camisa de futebol sobre rodas, para a Copa do Mundo: listras, a bandeira quadriculada e três estrelas.',
      en: 'A football shirt on wheels, for the World Cup: stripes, the chequered flag and three stars.',
    },
    cores: [
      ['#f3f5f9', '#f3f5f9'],
      ['#1634cc', '#0c1f5c'],
    ],
    desenho: [
      {
        tipo: 'listras',
        cores: ['#0c1f5c', '#f3f5f9'],
        largura: 0.09,
        angulo: 90,
        vista: 'lado',
        area: { x: [-1.3, 0.2], y: [0.15, 0.72] },
      },
      {
        tipo: 'xadrez',
        cores: ['#111111', '#f3f5f9'],
        tamanho: 0.045,
        vista: 'lado',
        area: { x: [0.25, 0.7], y: [0.35, 0.53] },
      },
      {
        tipo: 'estrelas',
        cor: '#d9b45a',
        quantidade: 3,
        tamanho: 0.09,
        arranjo: 'fila',
        vista: 'cima',
        area: { x: [-1.4, -0.9], z: [-0.06, 0.06] },
      },
    ],
    acento: '#3c64e0',
    amostra: ['#0c1f5c', '#f3f5f9'],
  },
  {
    id: 'haas-japao-2026',
    equipe: 'haas',
    modelo: 'vf26',
    nome: { pt: 'Toho', en: 'Toho' },
    corrida: { pt: 'GP do Japão', en: 'Japanese GP' },
    data: '2026-03-29',
    historia: {
      pt: 'De volta ao branco, preto e vermelho, para a parceria com o estúdio Toho. O monstro da tampa do motor ficou de fora daqui.',
      en: 'Back to white, black and red, for the partnership with the Toho studio. The monster on the engine cover is left out here.',
    },
    cores: [['#a90005', '#d10a14']],
    cinzas: ['#070707', '#f6f6f6'],
    desenho: [
      {
        tipo: 'pinceladas',
        cor: '#d10a14',
        quantidade: 9,
        area: { x: [-1.9, -0.2], y: [0.35, 1.0], z: [-0.55, 0.55] },
      },
    ],
    acento: '#e5212b',
    amostra: ['#f4f4f4', '#d10a14'],
  },
  {
    id: 'haas-austin-2026',
    equipe: 'haas',
    modelo: 'vf26',
    nome: { pt: 'Minus Zero', en: 'Minus Zero' },
    corrida: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    data: '2026-10-25',
    historia: {
      pt: 'Respingos de azul-gelo para a estreia de Godzilla Minus Zero nos cinemas americanos. O monstro também fica de fora daqui.',
      en: 'Splashes of icy blue for the US release of Godzilla Minus Zero. The monster is left out here too.',
    },
    cores: [],
    cinzas: ['#050a10', '#dff4ff'],
    desenho: [
      {
        tipo: 'estilhacos',
        cores: ['#8fd8ff', '#5cc3f5', '#c9efff'],
        densidade: 26,
        tamanho: [0.04, 0.14],
        area: { x: [-2.2, 1.6] },
      },
    ],
    acento: '#7fd0ff',
    amostra: ['#dff4ff', '#5cc3f5'],
  },
];

/**
 * A pintura secreta "Tributo": vermelho e branco como a McLaren de 1988, com
 * as três faixas do capacete (amarelo, verde e azul) na lateral. Sem nome,
 * logo ou patrocinador: é uma homenagem desenhada aqui. Fica fora da lista
 * das pinturas da temporada e só aparece na garagem depois de achada.
 */
export const TINTA_TRIBUTO: Tinta = {
  id: 'tributo-senna',
  equipe: 'mclaren',
  modelo: 'mcl40',
  nome: { pt: 'Pintura do Senna', en: 'Senna livery' },
  corrida: { pt: 'Pintura secreta', en: 'Secret livery' },
  data: '1988-10-30',
  historia: {
    pt: 'Vermelho e branco como o carro do primeiro título, em 1988, e as cores do capacete na lateral. Uma homenagem ao Ayrton Senna.',
    en: 'Red and white like the car of the first title, in 1988, with the helmet colours down the side. A tribute to Ayrton Senna.',
  },
  cores: [],
  lisa: '#f4f4f2',
  carbono: '#f4f4f2',
  asas: '#d0021b',
  rodas: '#d9b24a',
  acabamento: 'metalico',
  desenho: [
    // Vermelho na tampa do motor, no bico e na faixa de baixo; branco no meio.
    { tipo: 'faixa', cor: '#d0021b', vista: 'lado', area: { x: [-2.8, -0.35], y: [0.62, 1.4] } },
    { tipo: 'faixa', cor: '#d0021b', vista: 'cima', area: { x: [-2.8, -0.35] } },
    { tipo: 'faixa', cor: '#d0021b', vista: 'lado', area: { x: [-2.8, 2.8], y: [0, 0.27] } },
    { tipo: 'faixa', cor: '#d0021b', vista: 'lado', area: { x: [2.0, 2.8] } },
    { tipo: 'faixa', cor: '#d0021b', vista: 'cima', area: { x: [2.0, 2.8] } },
    // As faixas do capacete.
    { tipo: 'faixa', cor: '#009c3b', vista: 'lado', area: { x: [-1.7, 1.5], y: [0.51, 0.55] } },
    { tipo: 'faixa', cor: '#ffd400', vista: 'lado', area: { x: [-1.7, 1.5], y: [0.47, 0.51] } },
    { tipo: 'faixa', cor: '#1d3f9e', vista: 'lado', area: { x: [-1.7, 1.5], y: [0.43, 0.47] } },
    {
      tipo: 'texto',
      texto: '12',
      cor: '#ffffff',
      vista: 'lado',
      italico: true,
      area: { x: [-1.35, -0.75], y: [0.66, 0.92] },
    },
  ],
  acento: '#ffd400',
  amostra: ['#d0021b', '#f4f4f2', '#ffd400'],
};

/** Os apelidos da pintura secreta no link (?pintura=senna). */
export const APELIDOS_DO_TRIBUTO = new Set(['senna', 'tributo', TINTA_TRIBUTO.id]);

export function tintaPorId(id: string | null | undefined) {
  if (id && APELIDOS_DO_TRIBUTO.has(id)) return TINTA_TRIBUTO;
  return TINTAS.find((tinta) => tinta.id === id);
}

/** As pinturas especiais de uma equipe da montagem, da mais nova para a mais antiga. */
export function tintasDaEquipe(equipe: string) {
  return TINTAS.filter((tinta) => tinta.equipe === equipe).sort((a, b) =>
    b.data.localeCompare(a.data),
  );
}
