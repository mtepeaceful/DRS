import type { Atributo, IdDaCategoria } from './catalogo';

export const ATRIBUTOS_EN: Record<Atributo, string> = {
  reta: 'Straight-line speed',
  curva: 'Cornering',
  tracao: 'Traction',
  frenagem: 'Braking',
  energia: 'Energy',
  confiabilidade: 'Reliability',
};

export const CATEGORIAS_EN: Record<IdDaCategoria, string> = {
  'asa-dianteira': 'Front wing',
  'asa-traseira': 'Rear wing',
  assoalho: 'Floor',
  laterais: 'Sidepods',
  'suspensao-dianteira': 'Front suspension',
  'suspensao-traseira': 'Rear suspension',
  freios: 'Brakes',
  cambio: 'Gearbox',
  pneus: 'Tyres',
  motor: 'Combustion engine',
  bateria: 'Battery and ERS',
  ecu: 'ECU module',
  altura: 'Ride height',
  'balanco-de-freio': 'Brake bias',
  diferencial: 'Differential',
  rodas: 'Wheels',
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
  'motor:evolucao': {
    nome: 'Factory upgrade',
    descricao: 'New engine parts, delivered first to the team that builds it.',
  },
  'laterais:padrao': {
    nome: 'Team design',
    descricao: 'The air inlets from the start of the year.',
  },
  'laterais:refrigeracao': {
    nome: 'Bigger air inlets',
    descricao: 'A cooler engine and battery on hot tracks, with a little more drag.',
  },
  'laterais:rebaixo': {
    nome: 'Wide undercut',
    descricao: 'A deep channel on top of the sidepod sends clean air to the rear, but runs hotter.',
  },
  'suspensao-dianteira:padrao': {
    nome: 'Standard push-rod',
    descricao: 'Easy to set up and to repair.',
  },
  'suspensao-dianteira:macia': {
    nome: 'Soft setup',
    descricao: 'Rides kerbs and bumps better.',
  },
  'suspensao-dianteira:pull-rod': {
    nome: 'Front pull-rod',
    descricao: 'Lower arms clean up the air that flows to the sidepods.',
  },
  'suspensao-dianteira:anti-mergulho': {
    nome: 'Anti-dive geometry',
    descricao: 'The car holds its ride height under braking and the floor works better.',
  },
  'suspensao-traseira:padrao': {
    nome: 'Standard push-rod',
    descricao: 'The layout used by almost the whole grid.',
  },
  'suspensao-traseira:dura': {
    nome: 'Stiff setup',
    descricao: 'The rear moves less in fast corners, but spins up on the exit.',
  },
  'suspensao-traseira:pull-rod': {
    nome: 'Rear pull-rod',
    descricao: 'Lower weight and more room for air to reach the diffuser.',
  },
  'freios:padrao': {
    nome: 'Standard carbon discs',
    descricao: 'The brakes homologated for the season.',
  },
  'freios:ventilados': {
    nome: 'Extra-ventilated discs',
    descricao: 'More holes and bigger ducts keep the brakes cool, with a little more drag.',
  },
  'freios:pincas': {
    nome: 'Light six-piston calipers',
    descricao: 'Brake harder and later, but wear out faster.',
  },
  'freios:brake-by-wire': {
    nome: 'Refined rear brake-by-wire',
    descricao: 'Harvests more energy for the battery on every stop.',
  },
  'cambio:padrao': {
    nome: 'Season ratios',
    descricao: 'The eight gears chosen at the start of the year.',
  },
  'cambio:curtas': {
    nome: 'Short ratios',
    descricao: 'Stronger out of slow corners, hits the limiter sooner on the straights.',
  },
  'cambio:longas': {
    nome: 'Long ratios',
    descricao: 'More top speed, slower corner exits.',
  },
  'cambio:carbono': {
    nome: 'Carbon casing',
    descricao: 'Lighter and stiffer, holds the rear suspension better. Costly to repair.',
  },
  'pneus:medio': {
    nome: 'Medium',
    descricao:
      'Yellow stripe. Just the colour on the car: you pick the race compound at the start and in the pits.',
  },
  'pneus:macio': {
    nome: 'Soft',
    descricao:
      'Red stripe. Just the colour on the car: you pick the race compound at the start and in the pits.',
  },
  'pneus:duro': {
    nome: 'Hard',
    descricao:
      'Chequered white stripe. Just the colour on the car: you pick the race compound at the start and in the pits.',
  },
  'pneus:intermediario': {
    nome: 'Intermediate',
    descricao:
      'Green stripe, Cinturato. Just the colour on the car: you pick the race compound at the start and in the pits.',
  },
  'pneus:chuva': {
    nome: 'Wet',
    descricao:
      'Blue stripe, Cinturato. Just the colour on the car: you pick the race compound at the start and in the pits.',
  },
  'bateria:padrao': {
    nome: 'Homologated battery',
    descricao: 'The electric half of the 2026 power.',
  },
  'bateria:recarga': {
    nome: 'Fast recharge',
    descricao: 'Refills faster under braking, but runs hotter.',
  },
  'bateria:carga': {
    nome: 'More usable charge',
    descricao: 'More energy for overtake mode, with a little more weight.',
  },
  'ecu:padrao': { nome: 'Balanced map', descricao: 'The engine software in the middle ground.' },
  'ecu:economico': {
    nome: 'Economy map',
    descricao: 'Saves the engine and the battery, and loses speed on the straights.',
  },
  'ecu:agressivo': {
    nome: 'Aggressive energy map',
    descricao: 'Uses more battery on the straights, with more wear.',
  },
  'altura:media': { nome: 'Medium', descricao: 'The height that suits almost every track.' },
  'altura:baixa': {
    nome: 'Low',
    descricao: 'More ground effect, but the floor scrapes and wears the plank.',
  },
  'altura:alta': { nome: 'High', descricao: 'Copes with kerbs and bumps, with less grip.' },
  'balanco-de-freio:equilibrado': {
    nome: 'Balanced',
    descricao: 'The split the team runs by default.',
  },
  'balanco-de-freio:frente': {
    nome: 'More to the front',
    descricao: 'Stabler braking, but the car is reluctant to turn in.',
  },
  'balanco-de-freio:tras': {
    nome: 'More to the rear',
    descricao: 'Harvests more energy, with a risk of locking the rear.',
  },
  'diferencial:medio': { nome: 'Medium', descricao: 'The baseline setting.' },
  'diferencial:aberto': {
    nome: 'More open',
    descricao: 'The car turns better mid-corner and spins up more on the exit.',
  },
  'diferencial:travado': {
    nome: 'More locked',
    descricao: 'More traction on the exit, and the car gets lazy to turn.',
  },
  'rodas:padrao': { nome: 'Stock wheels', descricao: 'The same wheels for the whole grid.' },
  'rodas:leves': {
    nome: 'Light wheels',
    descricao: 'They spin up with less effort, so the car leaves corners faster.',
  },
  'rodas:aquecimento': {
    nome: 'Quick-heat wheels',
    descricao: 'The tyre reaches its temperature sooner and the car brakes better.',
  },
  'rodas:rigidas': {
    nome: 'Stiff wheels',
    descricao: 'The tyre stays flatter on the ground in fast corners.',
  },
};
