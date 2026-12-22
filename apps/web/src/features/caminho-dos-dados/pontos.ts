import { idiomaAtual } from '../../shared/i18n/idioma';
import type { Ponto } from '../garagem/cena';

export const CENAS = ['carro', 'circuito', 'fora'] as const;
export type Cena = (typeof CENAS)[number];

export const TIPOS_DE_DADO = [
  'telemetria',
  'cronometragem',
  'controle',
  'transmissao',
  'fabrica',
] as const;
export type TipoDeDado = (typeof TIPOS_DE_DADO)[number];

/** Uma cor fixa por tipo, conferida para daltonismo no fundo escuro do site. */
export const COR_DO_DADO: Record<TipoDeDado, string> = {
  telemetria: '#3987e5',
  cronometragem: '#d95926',
  controle: '#199e70',
  transmissao: '#b46bd6',
  fabrica: '#c98500',
};

interface Fonte {
  nome: string;
  url: string;
}

const FONTES = {
  regulamento: {
    nome: 'FIA, 2026 Technical Regulations (C8, C10)',
    url: 'https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_14_-_2025-10-16.pdf',
  },
  lenovo: {
    nome: 'Lenovo',
    url: 'https://news.lenovo.com/powers-formula-1s-modernized-telemetry-platform/',
  },
  mercedes: {
    nome: 'Mercedes-AMG F1',
    url: 'https://www.mercedesamgf1.com/news/feature-data-and-electronics-in-f1-explained',
  },
  centroDaFia: {
    nome: 'The Race',
    url: 'https://www.the-race.com/formula-1/f1-race-control-remote-operations-stewards-fia-evolution/',
  },
  centroTecnico: {
    nome: 'The Race',
    url: 'https://www.the-race.com/formula-1/inside-the-beating-heart-of-f1-tv-coverage',
  },
  tenda: {
    nome: 'The Drive',
    url: 'https://www.thedrive.com/news/inside-the-globe-trotting-tent-that-broadcasts-f1-around-the-world-every-weekend',
  },
  aws: {
    nome: 'AWS',
    url: 'https://aws.amazon.com/blogs/media/real-time-storytelling-the-aws-architecture-behind-formula-1-track-pulse',
  },
  openf1: { nome: 'OpenF1', url: 'https://openf1.org' },
  jolpica: { nome: 'Jolpica F1', url: 'https://github.com/jolpica/jolpica-f1' },
  f1db: { nome: 'F1DB', url: 'https://github.com/f1db/f1db' },
} satisfies Record<string, Fonte>;

interface Textos {
  nome: string;
  texto: string;
  /** Para onde o dado vai depois daqui. */
  segue: string;
}

interface PontoBruto {
  id: string;
  tipos: TipoDeDado[];
  termos: string[];
  fontes: Fonte[];
  pt: Textos;
  en: Textos;
}

type PontoNoCarro = PontoBruto & { cena: 'carro'; ponto: Ponto };
/** Na ilustração, a posição é em porcentagem do quadro. */
type PontoNoDesenho = PontoBruto & { cena: 'circuito' | 'fora'; x: number; y: number };

export type PontoDoCaminho = PontoNoCarro | PontoNoDesenho;

export const CAMINHO: PontoDoCaminho[] = [
  {
    id: 'sensores',
    cena: 'carro',
    ponto: [-1.75, 0.55, 0.55],
    tipos: ['telemetria'],
    termos: ['telemetria'],
    fontes: [FONTES.lenovo],
    pt: {
      nome: 'Sensores',
      texto:
        'São mais de 300 por carro. Medem temperatura, pressão, velocidade, força nas suspensões, pedais e marcha. Juntos, geram mais de um milhão de medidas por segundo.',
      segue: 'Os fios do carro levam tudo para a ECU.',
    },
    en: {
      nome: 'Sensors',
      texto:
        'More than 300 per car. They measure temperature, pressure, speed, suspension loads, pedals and gear. Together they make over a million readings a second.',
      segue: 'The car’s wiring takes everything to the ECU.',
    },
  },
  {
    id: 'pneus',
    cena: 'carro',
    ponto: [1.85, 0.36, 1.08],
    tipos: ['telemetria'],
    termos: ['degradacao'],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'Sensores dos pneus',
      texto:
        'Cada roda leva um sensor obrigatório de pressão e temperatura, igual para todas as equipes. É por ele que a equipe sabe se o pneu está frio, no ponto ou passando do limite.',
      segue: 'A leitura vai para a ECU, junto com a dos outros sensores.',
    },
    en: {
      nome: 'Tyre sensors',
      texto:
        'Each wheel carries a mandatory pressure and temperature sensor, the same for every team. It tells the team whether the tyre is cold, just right or past its limit.',
      segue: 'The readings go to the ECU, along with those of the other sensors.',
    },
  },
  {
    id: 'ecu',
    cena: 'carro',
    ponto: [-0.55, 0.45, 0.35],
    tipos: ['telemetria'],
    termos: ['ecu', 'unidade-de-potencia'],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'ECU padrão',
      texto:
        'O computador central do carro. A FIA obriga todas as equipes a usar o mesmo modelo, e assim consegue fiscalizar motor, câmbio e parte elétrica. O local exato varia de carro para carro.',
      segue: 'Os dados saem pela antena de telemetria.',
    },
    en: {
      nome: 'Standard ECU',
      texto:
        'The car’s central computer. The FIA makes every team use the same model, so it can police the engine, gearbox and electric system. Its exact position varies from car to car.',
      segue: 'The data leaves through the telemetry antenna.',
    },
  },
  {
    id: 'antena',
    cena: 'carro',
    ponto: [1.35, 0.62, 0],
    tipos: ['telemetria', 'fabrica'],
    termos: ['telemetria'],
    fontes: [FONTES.regulamento, FONTES.lenovo],
    pt: {
      nome: 'Antena de telemetria',
      texto:
        'Manda os dados do carro para a pista enquanto ele anda. É mão única: a equipe lê tudo, mas o regulamento a proíbe de mudar qualquer coisa no carro à distância. Quem ajusta é o piloto, no volante.',
      segue: 'O sinal chega às antenas em volta do circuito e segue para o centro técnico da F1.',
    },
    en: {
      nome: 'Telemetry antenna',
      texto:
        'It sends the car’s data to the track as it runs. It is one-way: the team reads everything, but the rules forbid it from changing anything on the car remotely. The driver makes the changes, on the wheel.',
      segue: 'Antennas around the circuit pick up the signal and pass it to F1’s technical centre.',
    },
  },
  {
    id: 'transponders',
    cena: 'carro',
    ponto: [1.2, 0.2, 0.82],
    tipos: ['cronometragem'],
    termos: ['transponder'],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'Transponders',
      texto:
        'Dois emissores que identificam o carro para a cronometragem. O regulamento exige os dois, fornecidos pelos cronometristas oficiais.',
      segue: 'Conversam com os laços enterrados no asfalto, a cada passagem.',
    },
    en: {
      nome: 'Transponders',
      texto:
        'Two transmitters that identify the car to the timing system. The rules require both, supplied by the official timekeepers.',
      segue: 'They talk to the loops buried in the asphalt, on every pass.',
    },
  },
  {
    id: 'posicionamento',
    cena: 'carro',
    ponto: [2.12, 0.35, 0],
    tipos: ['controle'],
    termos: ['controle-de-prova'],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'Unidade de posição',
      texto:
        'Fica na parte da frente do cockpit de segurança e diz à direção de prova onde o carro está. É a única ligação que também funciona no sentido contrário: a direção de prova fala com o carro por ela.',
      segue: 'O aviso da direção de prova acende as luzes na frente do piloto.',
    },
    en: {
      nome: 'Positioning unit',
      texto:
        'It sits in the front of the survival cell and tells race control where the car is. It is the only link that also works the other way: race control talks to the car through it.',
      segue: 'Race control’s signal turns on the lights in front of the driver.',
    },
  },
  {
    id: 'luzes',
    cena: 'carro',
    ponto: [0.55, 0.6, 0],
    tipos: ['controle'],
    termos: ['bandeira-amarela', 'bandeira-azul', 'bandeira-vermelha'],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'Luzes do cockpit',
      texto:
        'Luzes vermelha, azul e amarela na linha de visão do piloto. Repetem as bandeiras da pista para ninguém deixar de ver um aviso a 300 km/h.',
      segue: 'O caminho termina no piloto, que precisa reagir na hora.',
    },
    en: {
      nome: 'Cockpit lights',
      texto:
        'Red, blue and yellow lights in the driver’s line of sight. They repeat the track flags so nobody misses a warning at 300 km/h.',
      segue: 'The path ends with the driver, who has to react at once.',
    },
  },
  {
    id: 'cameras',
    cena: 'carro',
    ponto: [-0.6, 0.98, 0],
    tipos: ['transmissao'],
    termos: [],
    fontes: [FONTES.regulamento, FONTES.centroTecnico],
    pt: {
      nome: 'Câmeras',
      texto:
        'Todo carro tem seis posições para câmeras de TV. Onde não vai câmera, vai uma caixa do mesmo tamanho e peso, para ninguém levar vantagem. O capacete do piloto também pode ter uma.',
      segue:
        'A imagem vai para o centro técnico, onde a equipe de TV acompanha as câmeras dos carros.',
    },
    en: {
      nome: 'Cameras',
      texto:
        'Every car has six positions for TV cameras. Where there is no camera there is a housing of the same size and weight, so nobody gains an edge. The driver’s helmet can carry one too.',
      segue:
        'The pictures go to the technical centre, where the TV crew watches the on-car cameras.',
    },
  },
  {
    id: 'gravador',
    cena: 'carro',
    ponto: [0.05, 0.4, 0.3],
    tipos: ['controle'],
    termos: [],
    fontes: [FONTES.regulamento],
    pt: {
      nome: 'Gravador de acidentes',
      texto:
        'A caixa-preta da F1. Junta os dados de uma batida com um medidor de impacto de até 500 g, uma câmera de alta velocidade e sensores no ouvido do piloto. Uma luz no alto do carro avisa o resgate quando a pancada foi forte.',
      segue: 'Depois do acidente, a FIA baixa os dados e entrega uma cópia à equipe.',
    },
    en: {
      nome: 'Accident recorder',
      texto:
        'F1’s black box. It combines crash data from an impact meter good for 500 g, a high-speed camera and sensors in the driver’s ears. A light on top of the car warns the rescue crew after a heavy hit.',
      segue: 'After the crash, the FIA downloads the data and gives the team a copy.',
    },
  },
  {
    id: 'radio',
    cena: 'carro',
    ponto: [0.2, 0.84, 0],
    tipos: ['fabrica', 'transmissao'],
    termos: ['pit-wall'],
    fontes: [FONTES.regulamento, FONTES.centroTecnico],
    pt: {
      nome: 'Rádio',
      texto:
        'A conversa entre o piloto e o engenheiro. O aparelho também é padrão, e o regulamento manda que a conversa fique aberta à FIA e às TVs.',
      segue: 'Vai para o pit wall e para a equipe de TV, que escolhe os trechos que você ouve.',
    },
    en: {
      nome: 'Radio',
      texto:
        'The conversation between the driver and the engineer. The device is also standard, and the rules say the talk must stay open to the FIA and broadcasters.',
      segue: 'It goes to the pit wall and to the TV crew, who pick the bits you hear.',
    },
  },
  {
    id: 'laco',
    cena: 'circuito',
    x: 24,
    y: 76,
    tipos: ['cronometragem'],
    termos: ['transponder'],
    fontes: [FONTES.centroTecnico, FONTES.tenda],
    pt: {
      nome: 'Laços de cronometragem',
      texto:
        'Fios enterrados no asfalto que percebem o transponder de cada carro. Num fim de semana são de 350 mil a 400 mil passagens registradas. Daí saem os tempos de volta, os setores e os intervalos.',
      segue: 'Cada passagem vai para o centro técnico da F1.',
    },
    en: {
      nome: 'Timing loops',
      texto:
        'Wires buried in the asphalt that sense each car’s transponder. A weekend sees 350,000 to 400,000 recorded passes. Lap times, sectors and gaps all come from here.',
      segue: 'Every pass goes to F1’s technical centre.',
    },
  },
  {
    id: 'centro-tecnico',
    cena: 'circuito',
    x: 84,
    y: 25,
    tipos: ['telemetria', 'cronometragem', 'transmissao'],
    termos: [],
    fontes: [FONTES.lenovo, FONTES.centroTecnico],
    pt: {
      nome: 'Centro técnico da F1',
      texto:
        'Uma estrutura montada em cada GP, por onde passa tudo: laços, antenas, câmeras e cerca de 160 microfones. Em 2026 a telemetria começou a ser processada aqui, na pista, e chega às equipes até 0,3 segundo mais cedo.',
      segue: 'Distribui para o box, a direção de prova e Biggin Hill, na Inglaterra.',
    },
    en: {
      nome: 'F1 technical centre',
      texto:
        'A facility built at every GP, where everything passes through: loops, antennas, cameras and about 160 microphones. In 2026 telemetry began to be processed here, at the track, reaching the teams up to 0.3 seconds sooner.',
      segue: 'It feeds the garage, race control and Biggin Hill, in England.',
    },
  },
  {
    id: 'box',
    cena: 'circuito',
    x: 40,
    y: 25,
    tipos: ['telemetria', 'fabrica'],
    termos: ['telemetria', 'pit-stop'],
    fontes: [FONTES.mercedes],
    pt: {
      nome: 'Box',
      texto:
        'Aqui os engenheiros comparam a telemetria dos dois carros curva por curva. Procuram peças esquentando demais e onde o piloto pode ganhar tempo.',
      segue: 'O resumo vai para o pit wall. A telemetria inteira vai para a fábrica.',
    },
    en: {
      nome: 'Garage',
      texto:
        'Here the engineers compare the telemetry of both cars corner by corner. They look for parts running too hot and for places where the driver can find time.',
      segue: 'A summary goes to the pit wall. The full telemetry goes to the factory.',
    },
  },
  {
    id: 'pit-wall',
    cena: 'circuito',
    x: 49,
    y: 54,
    tipos: ['telemetria', 'cronometragem', 'fabrica'],
    termos: ['pit-wall', 'undercut', 'overcut'],
    fontes: [FONTES.mercedes],
    pt: {
      nome: 'Pit wall',
      texto:
        'A bancada na beira da pista onde ficam o chefe e os estrategistas. Com os tempos e os pneus na tela, decidem quando parar.',
      segue: 'A decisão volta para o carro pelo rádio, na voz do engenheiro.',
    },
    en: {
      nome: 'Pit wall',
      texto:
        'The desk by the track where the team boss and the strategists sit. With times and tyres on screen, they decide when to stop.',
      segue: 'The decision goes back to the car by radio, in the engineer’s voice.',
    },
  },
  {
    id: 'direcao-de-prova',
    cena: 'circuito',
    x: 60,
    y: 23,
    tipos: ['controle', 'cronometragem'],
    termos: ['controle-de-prova', 'safety-car', 'limites-de-pista'],
    fontes: [FONTES.regulamento, FONTES.centroDaFia],
    pt: {
      nome: 'Direção de prova',
      texto:
        'A sala da FIA que comanda a corrida. Vê todas as câmeras e a posição de cada carro, aciona safety car e bandeiras e manda os incidentes aos comissários.',
      segue:
        'Os avisos voltam para o carro. Os lances duvidosos também são vistos no centro remoto.',
    },
    en: {
      nome: 'Race control',
      texto:
        'The FIA room that runs the race. It sees every camera and each car’s position, calls the safety car and the flags, and sends incidents to the stewards.',
      segue:
        'Its warnings go back to the car. Doubtful moments are also reviewed at the remote centre.',
    },
  },
  {
    id: 'biggin-hill',
    cena: 'fora',
    x: 50,
    y: 26,
    tipos: ['transmissao', 'cronometragem'],
    termos: [],
    fontes: [FONTES.centroTecnico, FONTES.tenda],
    pt: {
      nome: 'Biggin Hill',
      texto:
        'A central de TV da F1, perto de Londres. Recebe imagem, som e dados do circuito e monta a transmissão com a equipe da pista, com só 0,25 segundo de atraso, seja onde for a corrida.',
      segue: 'A imagem pronta sai para mais de 180 territórios.',
    },
    en: {
      nome: 'Biggin Hill',
      texto:
        'F1’s TV hub, near London. It takes in pictures, sound and data from the circuit and builds the broadcast with the crew at the track, just 0.25 seconds behind, wherever the race is.',
      segue: 'The finished picture goes out to more than 180 territories.',
    },
  },
  {
    id: 'centro-remoto',
    cena: 'fora',
    x: 50,
    y: 80,
    tipos: ['controle'],
    termos: ['controle-de-prova', 'limites-de-pista'],
    fontes: [FONTES.centroDaFia],
    pt: {
      nome: 'Centro remoto da FIA',
      texto:
        'Cerca de 14 analistas ajudam a direção de prova de longe, revendo limites de pista e incidentes. Nasceu em Genebra em 2022 e funciona em Biggin Hill desde outubro de 2026.',
      segue: 'O parecer volta para a direção de prova, que decide.',
    },
    en: {
      nome: 'FIA remote centre',
      texto:
        'About 14 analysts help race control from afar, reviewing track limits and incidents. It began in Geneva in 2022 and has run from Biggin Hill since October 2026.',
      segue: 'Its view goes back to race control, which decides.',
    },
  },
  {
    id: 'fabrica',
    cena: 'fora',
    x: 24,
    y: 80,
    tipos: ['fabrica', 'telemetria'],
    termos: ['telemetria'],
    fontes: [FONTES.mercedes],
    pt: {
      nome: 'Fábrica da equipe',
      texto:
        'Engenheiros acompanham a corrida da sede. Para a Mercedes, os dados levam uns 10 milésimos para chegar numa corrida na Europa e uns 300 nas mais distantes.',
      segue: 'As análises voltam para o box, ainda durante a corrida.',
    },
    en: {
      nome: 'Team factory',
      texto:
        'Engineers follow the race from base. For Mercedes, data takes about 10 milliseconds to arrive from a European race and about 300 from the farthest ones.',
      segue: 'The analysis goes back to the garage while the race is still on.',
    },
  },
  {
    id: 'nuvem',
    cena: 'fora',
    x: 74,
    y: 26,
    tipos: ['cronometragem', 'transmissao'],
    termos: [],
    fontes: [FONTES.aws],
    pt: {
      nome: 'Nuvem',
      texto:
        'De Biggin Hill, uma cópia dos dados segue para servidores na nuvem. Lá os programas procuram histórias nos números e sugerem gráficos para a transmissão.',
      segue: 'O resultado volta para a equipe de TV e aparece nos gráficos da tela.',
    },
    en: {
      nome: 'Cloud',
      texto:
        'From Biggin Hill, a copy of the data goes to cloud servers. There, software looks for stories in the numbers and suggests graphics for the broadcast.',
      segue: 'The result returns to the TV crew and shows up in the on-screen graphics.',
    },
  },
  {
    id: 'tela',
    cena: 'fora',
    x: 82,
    y: 80,
    tipos: ['transmissao', 'cronometragem'],
    termos: [],
    fontes: [FONTES.openf1, FONTES.jolpica, FONTES.f1db],
    pt: {
      nome: 'A sua tela',
      texto:
        'O fim da viagem: a TV, o celular e este site. Aqui no DRS, pneus, paradas e telemetria vêm da OpenF1. Resultados vêm da Jolpica, e os recordes, do F1DB.',
      segue: 'Abra um GP no calendário para ver o que esses dados contam.',
    },
    en: {
      nome: 'Your screen',
      texto:
        'The end of the journey: TV, phone and this site. Here on DRS, tyres, stops and telemetry come from OpenF1. Results come from Jolpica, and records from F1DB.',
      segue: 'Open a GP on the calendar to see the story the data tells.',
    },
  },
];

export interface Fluxo {
  de: string;
  para: string;
  tipo: TipoDeDado;
}

/** Os arcos de cada cena. "pista" é o desenho do circuito, que não é uma parada. */
export const FLUXOS: Record<Cena, Fluxo[]> = {
  carro: [
    { de: 'sensores', para: 'ecu', tipo: 'telemetria' },
    { de: 'pneus', para: 'ecu', tipo: 'telemetria' },
    { de: 'ecu', para: 'antena', tipo: 'telemetria' },
    { de: 'posicionamento', para: 'luzes', tipo: 'controle' },
  ],
  circuito: [
    { de: 'laco', para: 'centro-tecnico', tipo: 'cronometragem' },
    { de: 'pista', para: 'centro-tecnico', tipo: 'telemetria' },
    { de: 'pista', para: 'centro-tecnico', tipo: 'transmissao' },
    { de: 'centro-tecnico', para: 'box', tipo: 'telemetria' },
    { de: 'centro-tecnico', para: 'direcao-de-prova', tipo: 'cronometragem' },
    { de: 'box', para: 'pit-wall', tipo: 'fabrica' },
    { de: 'direcao-de-prova', para: 'pista', tipo: 'controle' },
  ],
  fora: [
    { de: 'pista', para: 'biggin-hill', tipo: 'transmissao' },
    { de: 'pista', para: 'fabrica', tipo: 'fabrica' },
    { de: 'pista', para: 'centro-remoto', tipo: 'controle' },
    { de: 'biggin-hill', para: 'nuvem', tipo: 'cronometragem' },
    { de: 'nuvem', para: 'tela', tipo: 'cronometragem' },
    { de: 'biggin-hill', para: 'tela', tipo: 'transmissao' },
  ],
};

export const PISTA_NO_DESENHO: Record<Exclude<Cena, 'carro'>, { x: number; y: number }> = {
  circuito: { x: 78, y: 76 },
  fora: { x: 15, y: 26 },
};

export function noIdioma(ponto: PontoDoCaminho): Textos {
  return ponto[idiomaAtual()];
}
