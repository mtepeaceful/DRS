import { useTextos } from '../i18n/idioma';
import type { NomeDoIcone } from './Icone';

export interface PaginaDoMenu {
  para: string;
  nome: string;
  descricao: string;
  icone: NomeDoIcone;
}

export interface GrupoDoMenu {
  id: 'temporada' | 'aprenda' | 'historia' | 'jogar';
  nome: string;
  resumo: string;
  paginas: PaginaDoMenu[];
}

/**
 * Todas as páginas do site em quatro grupos (o jogo separado do resto), com uma frase sobre cada uma.
 * O mesmo mapa monta o menu do topo, o menu do celular, a busca, a trilha
 * no alto das páginas e o rodapé.
 */
const GRUPOS: Record<'pt' | 'en', GrupoDoMenu[]> = {
  pt: [
    {
      id: 'temporada',
      nome: 'Temporada',
      resumo: 'O que está acontecendo agora',
      paginas: [
        {
          para: '/calendario',
          nome: 'Calendário',
          descricao: 'Todas as corridas, horários e resultados',
          icone: 'calendario',
        },
        {
          para: '/classificacao',
          nome: 'Classificação',
          descricao: 'Pontos de pilotos e equipes',
          icone: 'classificacao',
        },
        {
          para: '/pilotos',
          nome: 'Pilotos',
          descricao: 'O grid, com o perfil de cada um',
          icone: 'pilotos',
        },
        {
          para: '/equipes',
          nome: 'Equipes',
          descricao: 'Carros, pinturas e números das equipes',
          icone: 'equipes',
        },
        {
          para: '/pinturas',
          nome: 'Pinturas da temporada',
          descricao: 'As pinturas especiais de 2026, corrida a corrida',
          icone: 'calendario',
        },
        {
          para: '/regras-de-2027',
          nome: 'O que muda em 2027',
          descricao: 'As novas regras e o grid, em números',
          icone: 'glossario',
        },
        {
          para: '/comparar',
          nome: 'Comparar pilotos',
          descricao: 'Dois pilotos lado a lado',
          icone: 'comparar',
        },
      ],
    },
    {
      id: 'aprenda',
      nome: 'Aprenda F1',
      resumo: 'Para quem está começando',
      paginas: [
        {
          para: '/glossario',
          nome: 'Glossário',
          descricao: 'Os termos da F1 explicados em poucas palavras',
          icone: 'glossario',
        },
        {
          para: '/carro',
          nome: 'O carro por dentro',
          descricao: 'Cada peça do carro, em 3D',
          icone: 'carroPorDentro',
        },
        {
          para: '/volante',
          nome: 'O volante por dentro',
          descricao: 'Cada botão do volante, em 3D',
          icone: 'volante',
        },
        {
          para: '/circuitos',
          nome: 'Circuitos',
          descricao: 'As pistas do campeonato e quem venceu nelas',
          icone: 'circuitos',
        },
      ],
    },
    {
      id: 'historia',
      nome: 'História',
      resumo: 'Mais de 75 anos de F1',
      paginas: [
        {
          para: '/historia',
          nome: 'Campeões',
          descricao: 'Todos os campeões, ano a ano',
          icone: 'campeoes',
        },
        {
          para: '/historia/recordes',
          nome: 'Recordes',
          descricao: 'Quem mais venceu, na história e em cada década',
          icone: 'classificacao',
        },
        {
          para: '/historia/pilotos',
          nome: 'Pilotos da história',
          descricao: 'As lendas e os números de cada uma',
          icone: 'pilotosDaHistoria',
        },
        {
          para: '/historia/carros',
          nome: 'Evolução dos carros',
          descricao: 'Dos anos 1950 até hoje',
          icone: 'evolucao',
        },
        {
          para: '/historia/drs',
          nome: 'A história do DRS',
          descricao: 'Como surgiu a asa que abre',
          icone: 'drs',
        },
      ],
    },
    {
      id: 'jogar',
      nome: 'Jogar',
      resumo: 'Gerenciador de Fórmula 1',
      paginas: [
        {
          para: '/jogar',
          nome: 'Tudo do jogo',
          descricao: 'Garagem, corridas e ranking num lugar só',
          icone: 'jogar',
        },
        {
          para: '/garagem',
          nome: 'Minha garagem',
          descricao: 'Seus carros: renomear, pintar e trocar peças',
          icone: 'garagem',
        },
        {
          para: '/personalizar',
          nome: 'Pintura e adesivos',
          descricao: 'Cores, brilhos e adesivos direto no carro, em 3D',
          icone: 'pintura',
        },
        {
          para: '/oficina',
          nome: 'Peças',
          descricao: 'Troque e melhore as peças, venda e negocie',
          icone: 'pecas',
        },
        {
          para: '/baus',
          nome: 'Baús',
          descricao: 'Gire, abra baús e pegue os prêmios do dia',
          icone: 'oficina',
        },
        {
          para: '/meu-piloto',
          nome: 'Meu piloto',
          descricao: 'Atributos, tokens e a roleta',
          icone: 'pilotos',
        },
        {
          para: '/colecao',
          nome: 'Coleção',
          descricao: 'Carros históricos, pinturas e adesivos ganhos',
          icone: 'evolucao',
        },
        {
          para: '/garagens',
          nome: 'Garagens da galera',
          descricao: 'Os carros que todo mundo montou',
          icone: 'garagem',
        },
        {
          para: '/corrida',
          nome: 'Corrida',
          descricao: 'Coloque o seu carro na pista e ganhe créditos',
          icone: 'circuitos',
        },
        {
          para: '/ranking',
          nome: 'Ranking',
          descricao: 'Quem mais somou pontos nas corridas',
          icone: 'classificacao',
        },
      ],
    },
  ],
  en: [
    {
      id: 'temporada',
      nome: 'Season',
      resumo: 'What is happening now',
      paginas: [
        {
          para: '/calendario',
          nome: 'Calendar',
          descricao: 'Every race, schedule and result',
          icone: 'calendario',
        },
        {
          para: '/classificacao',
          nome: 'Standings',
          descricao: 'Driver and team points',
          icone: 'classificacao',
        },
        {
          para: '/pilotos',
          nome: 'Drivers',
          descricao: 'The grid, with a profile for each driver',
          icone: 'pilotos',
        },
        {
          para: '/equipes',
          nome: 'Teams',
          descricao: 'Cars, liveries and team numbers',
          icone: 'equipes',
        },
        {
          para: '/pinturas',
          nome: 'Season liveries',
          descricao: 'The special liveries of 2026, race by race',
          icone: 'calendario',
        },
        {
          para: '/regras-de-2027',
          nome: 'What changes in 2027',
          descricao: 'The new rules and the grid, in numbers',
          icone: 'glossario',
        },
        {
          para: '/comparar',
          nome: 'Compare drivers',
          descricao: 'Two drivers side by side',
          icone: 'comparar',
        },
      ],
    },
    {
      id: 'aprenda',
      nome: 'Learn F1',
      resumo: 'For newcomers',
      paginas: [
        {
          para: '/glossario',
          nome: 'Glossary',
          descricao: 'F1 terms explained in a few words',
          icone: 'glossario',
        },
        {
          para: '/carro',
          nome: 'Inside the car',
          descricao: 'Every part of the car, in 3D',
          icone: 'carroPorDentro',
        },
        {
          para: '/volante',
          nome: 'Inside the steering wheel',
          descricao: 'Every button on the wheel, in 3D',
          icone: 'volante',
        },
        {
          para: '/circuitos',
          nome: 'Circuits',
          descricao: 'The championship tracks and who won there',
          icone: 'circuitos',
        },
      ],
    },
    {
      id: 'historia',
      nome: 'History',
      resumo: 'Over 75 years of F1',
      paginas: [
        {
          para: '/historia',
          nome: 'Champions',
          descricao: 'Every champion, year by year',
          icone: 'campeoes',
        },
        {
          para: '/historia/recordes',
          nome: 'Records',
          descricao: 'Who won the most, all time and by decade',
          icone: 'classificacao',
        },
        {
          para: '/historia/pilotos',
          nome: 'Drivers in history',
          descricao: 'The legends and their numbers',
          icone: 'pilotosDaHistoria',
        },
        {
          para: '/historia/carros',
          nome: 'How the cars evolved',
          descricao: 'From the 1950s to today',
          icone: 'evolucao',
        },
        {
          para: '/historia/drs',
          nome: 'The story of DRS',
          descricao: 'How the opening wing came about',
          icone: 'drs',
        },
      ],
    },
    {
      id: 'jogar',
      nome: 'Play',
      resumo: 'Formula 1 Manager',
      paginas: [
        {
          para: '/jogar',
          nome: 'Everything in the game',
          descricao: 'Garage, races and ranking in one place',
          icone: 'jogar',
        },
        {
          para: '/garagem',
          nome: 'My garage',
          descricao: 'Your cars: rename, paint and swap parts',
          icone: 'garagem',
        },
        {
          para: '/personalizar',
          nome: 'Paint and stickers',
          descricao: 'Colours, finishes and stickers right on the car, in 3D',
          icone: 'pintura',
        },
        {
          para: '/oficina',
          nome: 'Parts',
          descricao: 'Swap, upgrade, sell and trade parts',
          icone: 'pecas',
        },
        {
          para: '/baus',
          nome: 'Crates',
          descricao: 'Spin, open crates and claim daily prizes',
          icone: 'oficina',
        },
        {
          para: '/meu-piloto',
          nome: 'My driver',
          descricao: 'Skills, tokens and the wheel',
          icone: 'pilotos',
        },
        {
          para: '/colecao',
          nome: 'Collection',
          descricao: 'Historic cars, liveries and stickers you won',
          icone: 'evolucao',
        },
        {
          para: '/garagens',
          nome: "Everyone's garages",
          descricao: 'The cars everyone built',
          icone: 'garagem',
        },
        {
          para: '/corrida',
          nome: 'Race',
          descricao: 'Take your car to the track and earn credits',
          icone: 'circuitos',
        },
        {
          para: '/ranking',
          nome: 'Ranking',
          descricao: 'Who scored the most points racing',
          icone: 'classificacao',
        },
      ],
    },
  ],
};

export function useGrupos() {
  return useTextos(GRUPOS);
}

/** O grupo e a página do menu que contêm o endereço, do mais específico ao mais geral. */
export function ondeEsta(grupos: GrupoDoMenu[], caminho: string) {
  let achado: { grupo: GrupoDoMenu; pagina: PaginaDoMenu } | null = null;

  for (const grupo of grupos) {
    for (const pagina of grupo.paginas) {
      const dentro = caminho === pagina.para || caminho.startsWith(`${pagina.para}/`);

      if (dentro && (!achado || pagina.para.length > achado.pagina.para.length)) {
        achado = { grupo, pagina };
      }
    }
  }

  return achado;
}
