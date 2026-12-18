import { sorteador } from './corrida.js';
import { type Atributo, ATRIBUTOS_DO_CARRO, PESOS_DA_NOTA } from './garagem.js';
import type { GridOficialDTO, NotasDoPiloto, PilotoDoGrid } from './grid-oficial.js';

/**
 * A carreira em divisões: Kart → F4 → F3 → F2 → F1. Cada divisão tem os
 * pilotos dela (no Kart, sorteados a cada carreira; na F4 os da F4 Brasil de
 * 2026, na F3 e na F2 os do campeonato da FIA de 2026; na F1, o grid real), uma
 * meta de pontos na temporada e, batendo a meta, a corrida de promoção: pódio
 * nela sobe você para a divisão seguinte.
 */

export const DIVISOES_DA_CARREIRA = ['kart', 'f4', 'f3', 'f2', 'f1'] as const;
export type DivisaoDaCarreira = (typeof DIVISOES_DA_CARREIRA)[number];

/** A divisão de quem nunca correu a carreira. */
export const DIVISAO_INICIAL: DivisaoDaCarreira = 'kart';
/** Até onde chega na corrida de promoção para subir (pódio). */
export const POSICAO_DA_PROMOCAO = 3;
/** Créditos pela promoção. */
export const BONUS_DA_PROMOCAO = 750;

interface EquipeDaDivisao {
  /** O nome de verdade (vai na tabela do campeonato). */
  nome: string;
  /** A equipe da F1 com a pintura mais parecida (dá o modelo e a cor na pista). */
  pareceCom: string;
}

interface PilotoDaDivisao {
  nome: string;
  numero: number;
  /** Índice da equipe em `equipes`. */
  equipe: number;
}

export interface DadosDaDivisao {
  nome: string;
  nomeEmIngles: string;
  /**
   * Faixa de nota dos carros (do último ao melhor). Medido no motor: o carro
   * da base Cadillac sem peças larga ~4º no Kart, ~8º na F4, ~12º na F3, ~15º
   * na F2 (e ~19º na F1); cada peça a mais sobe o carro na tabela.
   */
  nota: readonly [number, number];
  /** Pontos na temporada (6 GPs, pontos da F1) para ganhar a corrida de promoção. */
  metaDePontos: number;
  equipes: readonly EquipeDaDivisao[];
  /** Vazio no Kart (sorteados) e na F1 (o grid real). */
  pilotos: readonly PilotoDaDivisao[];
  fonte: string | null;
}

export const DADOS_DAS_DIVISOES: Record<DivisaoDaCarreira, DadosDaDivisao> = {
  kart: {
    nome: 'Kart',
    nomeEmIngles: 'Karting',
    nota: [56, 69],
    metaDePontos: 60,
    equipes: [
      { nome: 'Kart Clube Azul', pareceCom: 'williams' },
      { nome: 'Escuderia Raio', pareceCom: 'red-bull-racing' },
      { nome: 'Vento Sul Kart', pareceCom: 'aston-martin' },
      { nome: 'Pista Livre', pareceCom: 'mclaren' },
      { nome: 'Rosso Kart', pareceCom: 'ferrari' },
      { nome: 'Prata Racing', pareceCom: 'mercedes' },
      { nome: 'Cometa Kart', pareceCom: 'alpine' },
      { nome: 'Garagem 7', pareceCom: 'haas' },
      { nome: 'Faísca Racing', pareceCom: 'racing-bulls' },
      { nome: 'Kart do Bairro', pareceCom: 'audi' },
    ],
    pilotos: [],
    fonte: null,
  },
  f4: {
    nome: 'F4',
    nomeEmIngles: 'F4',
    nota: [59, 71],
    metaDePontos: 70,
    equipes: [
      { nome: 'TMG Racing', pareceCom: 'mercedes' },
      { nome: 'Cavaleiro Sports', pareceCom: 'red-bull-racing' },
      { nome: 'Starrett Bandeiras Bassani', pareceCom: 'ferrari' },
    ],
    pilotos: [
      { nome: 'Celo Hahn', numero: 1, equipe: 0 },
      { nome: 'Gianni Giovanelli', numero: 4, equipe: 0 },
      { nome: 'Pedro Bartelle', numero: 9, equipe: 0 },
      { nome: 'Alexandre Louza', numero: 15, equipe: 0 },
      { nome: 'João Paulo Sanzovo', numero: 45, equipe: 0 },
      { nome: 'Pietro Mesquita', numero: 59, equipe: 0 },
      { nome: 'Bernardo Gentil', numero: 88, equipe: 0 },
      { nome: 'Naim Saleh', numero: 3, equipe: 1 },
      { nome: 'Guilherme Moleiro', numero: 6, equipe: 1 },
      { nome: 'Alan Soloviov', numero: 12, equipe: 1 },
      { nome: 'Gustavo Almeida', numero: 22, equipe: 1 },
      { nome: 'Enricco Abreu', numero: 29, equipe: 1 },
      { nome: 'Fabricio Fogaça', numero: 33, equipe: 1 },
      { nome: 'Fausto Arnaudo', numero: 37, equipe: 1 },
      { nome: 'Franco Paolini', numero: 16, equipe: 2 },
      { nome: 'Elias Barbosa', numero: 21, equipe: 2 },
      { nome: 'Pedro Lins', numero: 26, equipe: 2 },
      { nome: 'Paulo Willemann', numero: 48, equipe: 2 },
      { nome: 'Ignacio Díaz', numero: 72, equipe: 2 },
    ],
    fonte: 'https://en.wikipedia.org/wiki/2026_F4_Brazilian_Championship',
  },
  f3: {
    nome: 'F3',
    nomeEmIngles: 'F3',
    nota: [62, 74],
    metaDePontos: 80,
    equipes: [
      { nome: 'Campos Racing', pareceCom: 'cadillac' },
      { nome: 'Trident', pareceCom: 'williams' },
      { nome: 'MP Motorsport', pareceCom: 'mclaren' },
      { nome: 'ART Grand Prix', pareceCom: 'alpine' },
      { nome: 'Van Amersfoort Racing', pareceCom: 'audi' },
      { nome: 'Rodin Motorsport', pareceCom: 'racing-bulls' },
      { nome: 'Prema Racing', pareceCom: 'ferrari' },
      { nome: 'Hitech', pareceCom: 'mercedes' },
      { nome: 'AIX Racing', pareceCom: 'haas' },
      { nome: 'DAMS Lucas Oil', pareceCom: 'aston-martin' },
    ],
    pilotos: [
      { nome: 'Théophile Naël', numero: 1, equipe: 0 },
      { nome: 'Ugo Ugochukwu', numero: 2, equipe: 0 },
      { nome: 'Noah Strømsted', numero: 4, equipe: 1 },
      { nome: 'Freddie Slater', numero: 5, equipe: 1 },
      { nome: 'Mattia Colnaghi', numero: 7, equipe: 2 },
      { nome: 'Tuukka Taponen', numero: 8, equipe: 2 },
      { nome: 'Taito Kato', numero: 10, equipe: 3 },
      { nome: 'Maciej Gładysz', numero: 11, equipe: 3 },
      { nome: 'Hiyu Yamakoshi', numero: 14, equipe: 4 },
      { nome: 'Bruno del Pino', numero: 16, equipe: 4 },
      { nome: 'Pedro Clerot', numero: 17, equipe: 5 },
      { nome: 'Brando Badoer', numero: 18, equipe: 5 },
      { nome: 'James Wharton', numero: 21, equipe: 6 },
      { nome: 'José Garfias', numero: 22, equipe: 6 },
      { nome: 'Michael Shin', numero: 23, equipe: 7 },
      { nome: 'Fionn McLaughlin', numero: 24, equipe: 7 },
      { nome: 'Yevan David', numero: 27, equipe: 8 },
      { nome: 'Fernando Barrichello', numero: 28, equipe: 8 },
      { nome: 'Nicola Lacorte', numero: 29, equipe: 9 },
      { nome: 'Nandhavud Bhirombhakdi', numero: 30, equipe: 9 },
    ],
    fonte: 'https://en.wikipedia.org/wiki/2026_FIA_Formula_3_Championship',
  },
  f2: {
    nome: 'F2',
    nomeEmIngles: 'F2',
    nota: [64, 76],
    metaDePontos: 90,
    equipes: [
      { nome: 'Campos Racing', pareceCom: 'cadillac' },
      { nome: 'Rodin Motorsport', pareceCom: 'racing-bulls' },
      { nome: 'Invicta Racing', pareceCom: 'aston-martin' },
      { nome: 'MP Motorsport', pareceCom: 'mclaren' },
      { nome: 'DAMS Lucas Oil', pareceCom: 'williams' },
      { nome: 'Prema Racing', pareceCom: 'ferrari' },
      { nome: 'ART Grand Prix', pareceCom: 'alpine' },
      { nome: 'Hitech', pareceCom: 'mercedes' },
      { nome: 'Trident', pareceCom: 'haas' },
      { nome: 'Van Amersfoort Racing', pareceCom: 'audi' },
      { nome: 'AIX Racing', pareceCom: 'red-bull-racing' },
    ],
    pilotos: [
      { nome: 'Noel León', numero: 5, equipe: 0 },
      { nome: 'Nikola Tsolov', numero: 6, equipe: 0 },
      { nome: 'Martinius Stenshorne', numero: 14, equipe: 1 },
      { nome: 'Alex Dunne', numero: 15, equipe: 1 },
      { nome: 'Rafael Câmara', numero: 1, equipe: 2 },
      { nome: 'Joshua Dürksen', numero: 2, equipe: 2 },
      { nome: 'Gabriele Minì', numero: 9, equipe: 3 },
      { nome: 'Oliver Goethe', numero: 10, equipe: 3 },
      { nome: 'Dino Beganovic', numero: 7, equipe: 4 },
      { nome: 'Roman Bilinski', numero: 8, equipe: 4 },
      { nome: 'Sebastián Montoya', numero: 11, equipe: 5 },
      { nome: 'Mari Boya', numero: 12, equipe: 5 },
      { nome: 'Kush Maini', numero: 16, equipe: 6 },
      { nome: 'Tasanapol Inthraphuvasak', numero: 17, equipe: 6 },
      { nome: 'Ritomo Miyata', numero: 3, equipe: 7 },
      { nome: 'Colton Herta', numero: 4, equipe: 7 },
      { nome: 'Laurens van Hoepen', numero: 24, equipe: 8 },
      { nome: 'John Bennett', numero: 25, equipe: 8 },
      { nome: 'Nico Varrone', numero: 22, equipe: 9 },
      { nome: 'Rafael Villagómez', numero: 23, equipe: 9 },
      { nome: 'Emerson Fittipaldi Jr.', numero: 20, equipe: 10 },
      { nome: 'Cian Shields', numero: 21, equipe: 10 },
    ],
    fonte: 'https://en.wikipedia.org/wiki/2026_FIA_Formula_2_Championship',
  },
  f1: {
    nome: 'F1',
    nomeEmIngles: 'F1',
    nota: [61, 77],
    metaDePontos: 0,
    equipes: [],
    pilotos: [],
    fonte: null,
  },
};

/** A divisão seguinte (null na F1). */
export function proximaDivisaoDaCarreira(divisao: DivisaoDaCarreira): DivisaoDaCarreira | null {
  return DIVISOES_DA_CARREIRA[DIVISOES_DA_CARREIRA.indexOf(divisao) + 1] ?? null;
}

/** As divisões que alguém já pode correr (até a liberada). */
export function divisoesAte(liberada: DivisaoDaCarreira) {
  return DIVISOES_DA_CARREIRA.slice(0, DIVISOES_DA_CARREIRA.indexOf(liberada) + 1);
}

const PRIMEIROS_NOMES = [
  'Lucas',
  'Matheus',
  'Gabriel',
  'Rafael',
  'Enzo',
  'Davi',
  'Arthur',
  'Bernardo',
  'Heitor',
  'Theo',
  'Lorenzo',
  'Pedro',
  'Miguel',
  'Joaquim',
  'Bruno',
  'Caio',
  'Diego',
  'Felipe',
  'Leo',
  'Nina',
  'Sofia',
  'Alice',
  'Laura',
  'Valentina',
  'Manuela',
  'Helena',
  'Marina',
  'Julia',
  'Isa',
  'Tom',
  'Oliver',
  'Max',
  'Luca',
  'Mateo',
  'Hugo',
  'Noah',
  'Emma',
  'Mia',
] as const;

const SOBRENOMES = [
  'Silva',
  'Santos',
  'Oliveira',
  'Souza',
  'Lima',
  'Pereira',
  'Costa',
  'Ferreira',
  'Almeida',
  'Ribeiro',
  'Carvalho',
  'Gomes',
  'Martins',
  'Rocha',
  'Barros',
  'Freitas',
  'Moura',
  'Teixeira',
  'Cardoso',
  'Nunes',
  'Moretti',
  'Rossi',
  'García',
  'Müller',
  'Dubois',
  'Novak',
  'Kowalski',
  'Tanaka',
  'Smith',
  'Jensen',
  'Andersen',
  'Navarro',
  'Vidal',
  'Prado',
  'Fontes',
  'Rangel',
] as const;

function semAcento(texto: string) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function idDoNome(nome: string) {
  return semAcento(nome)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function siglaDoNome(nome: string) {
  const partes = nome.replace(/ Jr\.$/, '').split(' ');
  const sobrenome = partes
    .slice(partes.length > 2 && partes.at(-2)?.length === 3 ? -2 : -1)
    .join('');
  return semAcento(sobrenome)
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
}

function numeroDoTexto(texto: string) {
  let estado = 0x811c9dc5;
  for (const letra of texto) estado = Math.imul(estado ^ (letra.codePointAt(0) ?? 0), 0x01000193);
  return estado >>> 0;
}

/** Notas do piloto de base (40 a 62), sempre as mesmas para o mesmo nome. */
function notasDoNome(nome: string): NotasDoPiloto {
  const sorte = sorteador(1 + (numeroDoTexto(nome) % 2147483646));
  const nota = () => Math.round(40 + sorte() * 22);
  return { ritmo: nota(), ataque: nota(), consistencia: nota(), largada: nota(), pneus: nota() };
}

/** Os 20 pilotos do Kart: sorteados a cada carreira (nomes e números diferentes). */
function pilotosDoKart(semente: number): PilotoDaDivisao[] {
  const sorte = sorteador(semente);
  const usados = new Set<string>();
  const numeros = new Set<number>();
  const pilotos: PilotoDaDivisao[] = [];
  while (pilotos.length < 20) {
    const nome = `${PRIMEIROS_NOMES[Math.floor(sorte() * PRIMEIROS_NOMES.length)]} ${
      SOBRENOMES[Math.floor(sorte() * SOBRENOMES.length)]
    }`;
    if (usados.has(nome)) continue;
    let numero = 2 + Math.floor(sorte() * 97);
    while (numeros.has(numero)) numero = (numero % 98) + 2;
    usados.add(nome);
    numeros.add(numero);
    pilotos.push({ nome, numero, equipe: pilotos.length % 10 });
  }
  return pilotos;
}

function notaDosAtributos(atributos: Record<Atributo, number>) {
  return Math.round(ATRIBUTOS_DO_CARRO.reduce((s, id) => s + atributos[id] * PESOS_DA_NOTA[id], 0));
}

/** O id da equipe da divisão na largada: "divisao:indice" (a pintura vem de `pareceCom`). */
export function idDaEquipeDaDivisao(divisao: DivisaoDaCarreira, indice: number) {
  return `${divisao}-${indice}`;
}

/**
 * O grid de uma divisão abaixo da F1, no mesmo formato do grid oficial: as
 * equipes (carros da faixa de nota da divisão, a 1ª a mais forte) e os pilotos.
 * O id da equipe de cada carro é o da F1 parecida (modelo e cor na pista); o
 * nome de verdade vem em `nomesDasEquipes`.
 */
export function gridDaDivisao(divisao: Exclude<DivisaoDaCarreira, 'f1'>, semente: number) {
  const dados = DADOS_DAS_DIVISOES[divisao];
  const pilotos = divisao === 'kart' ? pilotosDoKart(semente) : dados.pilotos;
  const [minima, maxima] = dados.nota;
  const total = dados.equipes.length;
  const sorte = sorteador(semente + 17);
  // A ordem de força das equipes muda um pouco a cada carreira.
  const ordem = dados.equipes
    .map((_, indice) => ({ indice, peso: indice + sorte() * 2.5 }))
    .sort((a, b) => a.peso - b.peso)
    .map((item) => item.indice);

  const equipes = dados.equipes.map((equipe, indice) => {
    const lugar = ordem.indexOf(indice);
    const nota = maxima - ((maxima - minima) * lugar) / Math.max(1, total - 1);
    const atributos = Object.fromEntries(
      ATRIBUTOS_DO_CARRO.map((id) => [id, Math.round(nota + (sorte() - 0.5) * 4)]),
    ) as Record<Atributo, number>;
    return {
      id: equipe.pareceCom,
      chave: idDaEquipeDaDivisao(divisao, indice),
      nome: equipe.nome,
      atributos,
      nota: notaDosAtributos(atributos),
      mecanicos: Math.round(40 + sorte() * 20),
    };
  });

  const doGrid: PilotoDoGrid[] = pilotos.map((piloto) => ({
    id: `${divisao}_${idDoNome(piloto.nome)}`,
    nome: piloto.nome,
    sigla: siglaDoNome(piloto.nome),
    numero: piloto.numero,
    equipe: equipes[piloto.equipe]?.chave ?? '',
    notas: notasDoNome(piloto.nome),
    corridas: 0,
  }));

  const grid: GridOficialDTO = {
    temporada: 2026,
    fonte: 'reserva',
    rodadas: 0,
    equipes: equipes.map((equipe) => ({
      id: equipe.chave,
      atributos: equipe.atributos,
      nota: equipe.nota,
      mecanicos: equipe.mecanicos,
      origem: { pontos: null, abandonos: null, box: null },
    })),
    pilotos: doGrid,
  };

  return {
    grid,
    /** Chave da equipe na divisão → equipe da F1 parecida (o carro na pista). */
    pinturas: Object.fromEntries(equipes.map((equipe) => [equipe.chave, equipe.id])),
    /** Chave da equipe na divisão → nome de verdade. */
    nomesDasEquipes: Object.fromEntries(equipes.map((equipe) => [equipe.chave, equipe.nome])),
  };
}
