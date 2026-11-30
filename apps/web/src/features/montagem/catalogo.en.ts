import type { Atributo, IdDaCategoria } from './catalogo';

export const ATRIBUTOS_EN: Record<Atributo, string> = {
  reta: 'Straight-line speed',
  curva: 'Cornering',
  tracao: 'Traction',
  confiabilidade: 'Reliability',
};

export const CATEGORIAS_EN: Record<IdDaCategoria, string> = {
  'asa-dianteira': 'Front wing',
  'asa-traseira': 'Rear wing',
  assoalho: 'Floor',
  motor: 'Power unit',
  suspensao: 'Suspension',
  pneus: 'Tyres',
  patrocinio: 'Sponsor',
};

export const FABRICANTES_EN: Record<string, string> = {
  'Honda, em parceria de fábrica': 'Honda, as a works partner',
};

/** Nome e descrição de cada peça em inglês, pela chave `categoria:peça`. */
export const PECAS_EN: Record<string, { nome: string; descricao: string }> = {
  'asa-dianteira:padrao': {
    nome: 'Standard',
    descricao: 'The balanced design from the start of the season.',
  },
  'asa-dianteira:carga': {
    nome: 'High downforce',
    descricao: 'Two elements that keep the front planted in slow corners.',
  },
  'asa-dianteira:arrasto': {
    nome: 'Low drag',
    descricao: 'Slimmer, for tracks with long straights.',
  },
  'asa-dianteira:evolucao': {
    nome: 'Three-element upgrade',
    descricao: 'More downforce with almost no loss of speed. Needs a top wind tunnel.',
  },
  'asa-traseira:padrao': {
    nome: 'Standard',
    descricao: 'Medium downforce, works on almost every track.',
  },
  'asa-traseira:arrasto': {
    nome: 'Low downforce',
    descricao: 'Shallow profile for high-speed circuits.',
  },
  'asa-traseira:carga': {
    nome: 'High downforce',
    descricao: 'Deep profile for tight tracks and street circuits.',
  },
  'asa-traseira:evolucao': {
    nome: 'Twin profile',
    descricao: 'A second, lower plane helps the diffuser pull the air.',
  },
  'assoalho:padrao': {
    nome: 'Standard',
    descricao: 'Underfloor channels in the original design.',
  },
  'assoalho:canais': {
    nome: 'Revised channels',
    descricao: 'More ground effect with extra fences at the floor inlet.',
  },
  'assoalho:borda': {
    nome: 'Sculpted edge',
    descricao: 'Seals the air under the car, but is sensitive to kerbs.',
  },
  'motor:padrao': {
    nome: 'Base specification',
    descricao: 'The engine homologated at the start of the year.',
  },
  'motor:durabilidade': {
    nome: 'Durability package',
    descricao: 'Less power, less chance of a failure.',
  },
  'motor:mapa': {
    nome: 'Aggressive energy map',
    descricao: 'Uses more battery on the straights, with more wear.',
  },
  'motor:evolucao': {
    nome: 'Factory upgrade',
    descricao: 'New engine parts, delivered first to the team that builds it.',
  },
  'suspensao:padrao': {
    nome: 'Standard push-rod',
    descricao: 'Easy to set up and to repair.',
  },
  'suspensao:macia': {
    nome: 'Soft setup',
    descricao: 'Rides kerbs and bumps better.',
  },
  'suspensao:pull-rod': {
    nome: 'Rear pull-rod',
    descricao: 'Lower weight and more room for air to reach the diffuser.',
  },
  'suspensao:anti-mergulho': {
    nome: 'Anti-dive geometry',
    descricao: 'The car holds its ride height under braking and the floor works better.',
  },
  'pneus:medio': {
    nome: 'Medium',
    descricao: 'Yellow stripe. The middle ground between grip and life.',
  },
  'pneus:macio': {
    nome: 'Soft',
    descricao: 'Red stripe. More grip, wears out fast.',
  },
  'pneus:duro': {
    nome: 'Hard',
    descricao: 'White stripe. Lasts the whole race, with less grip.',
  },
  'patrocinio:nenhum': {
    nome: 'No sponsor',
    descricao: 'A clean car, in the team colours only.',
  },
  'patrocinio:box-box-cafe': {
    nome: 'Box Box Café',
    descricao: 'A neighbourhood coffee shop that will back any team.',
  },
  'patrocinio:zebra-telecom': {
    nome: 'Zebra Telecom',
    descricao: 'A growing carrier that wants to be seen in the midfield.',
  },
  'patrocinio:apice-bank': {
    nome: 'Ápice Bank',
    descricao: 'A big bank that only signs with teams fighting for wins.',
  },
};
