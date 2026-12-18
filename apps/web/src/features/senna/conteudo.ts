/** Os textos da página /senna, escritos aqui, em português e em inglês. */
export interface MarcoDaVida {
  ano: string;
  titulo: string;
  texto: string;
}

export interface CorridaEterna {
  id: string;
  ano: string;
  lugar: string;
  titulo: string;
  texto: string;
}

export const NUMEROS = [
  { id: 'titulos', valor: 3 },
  { id: 'vitorias', valor: 41 },
  { id: 'poles', valor: 65 },
  { id: 'podios', valor: 80 },
  { id: 'largadas', valor: 161 },
  { id: 'monaco', valor: 6 },
] as const;

export type NumeroDoSenna = (typeof NUMEROS)[number]['id'];

export const LINHA_DO_TEMPO: Record<'pt' | 'en', MarcoDaVida[]> = {
  pt: [
    {
      ano: '1960',
      titulo: 'Nasce em São Paulo',
      texto: 'Ayrton Senna da Silva nasce em 21 de março. Aos 4 anos ganha do pai o primeiro kart.',
    },
    {
      ano: '1981',
      titulo: 'Inglaterra',
      texto:
        'Muda-se para a Inglaterra e vence os campeonatos de Fórmula Ford 1600 na primeira temporada.',
    },
    {
      ano: '1983',
      titulo: 'Fórmula 3 Britânica',
      texto:
        'Campeão da F3 Britânica num duelo até a última etapa. As equipes de F1 começam a ligar.',
    },
    {
      ano: '1984',
      titulo: 'Toleman',
      texto:
        'Estreia na F1 num carro modesto e chega em 2º em Mônaco, debaixo de chuva, subindo pelo pelotão.',
    },
    {
      ano: '1985',
      titulo: 'Lotus e a 1ª vitória',
      texto: 'Vence pela primeira vez em Estoril, também na chuva, largando da pole.',
    },
    {
      ano: '1988',
      titulo: 'McLaren e o 1º título',
      texto: 'Ganha 8 corridas na temporada e fecha o campeonato em Suzuka.',
    },
    { ano: '1990', titulo: 'Bicampeão', texto: 'Segundo título, de novo decidido no Japão.' },
    {
      ano: '1991',
      titulo: 'Tricampeão e Interlagos',
      texto:
        'Vence em casa pela primeira vez, com o câmbio travado na sexta marcha, e conquista o terceiro título.',
    },
    {
      ano: '1993',
      titulo: 'Donington',
      texto:
        'Uma das voltas de abertura mais lembradas da história: de 5º a líder na chuva em menos de uma volta.',
    },
    {
      ano: '1994',
      titulo: 'Williams e Ímola',
      texto:
        'Morre em 1º de maio, no GP de San Marino. A F1 muda as regras de segurança a partir dali.',
    },
  ],
  en: [
    {
      ano: '1960',
      titulo: 'Born in São Paulo',
      texto: 'Ayrton Senna da Silva is born on 21 March. At 4 his father gives him his first kart.',
    },
    {
      ano: '1981',
      titulo: 'England',
      texto: 'He moves to England and wins the Formula Ford 1600 titles in his first season.',
    },
    {
      ano: '1983',
      titulo: 'British Formula 3',
      texto:
        'British F3 champion after a fight that went to the final round. F1 teams start calling.',
    },
    {
      ano: '1984',
      titulo: 'Toleman',
      texto:
        'He debuts in F1 in a modest car and finishes 2nd at Monaco, in the rain, climbing through the field.',
    },
    {
      ano: '1985',
      titulo: 'Lotus and the first win',
      texto: 'First victory at Estoril, also in the rain, from pole position.',
    },
    {
      ano: '1988',
      titulo: 'McLaren and the first title',
      texto: 'He wins 8 races that year and seals the championship at Suzuka.',
    },
    {
      ano: '1990',
      titulo: 'Two-time champion',
      texto: 'Second title, once again decided in Japan.',
    },
    {
      ano: '1991',
      titulo: 'Three titles and Interlagos',
      texto: 'He wins at home for the first time, stuck in sixth gear, and takes his third title.',
    },
    {
      ano: '1993',
      titulo: 'Donington',
      texto:
        'One of the most famous opening laps ever: from 5th to the lead in the wet in less than a lap.',
    },
    {
      ano: '1994',
      titulo: 'Williams and Imola',
      texto: 'He dies on 1 May at the San Marino GP. F1 rewrites its safety rules from then on.',
    },
  ],
};

export const CORRIDAS_ETERNAS: Record<'pt' | 'en', CorridaEterna[]> = {
  pt: [
    {
      id: 'monaco-1984',
      ano: '1984',
      lugar: 'Mônaco',
      titulo: 'O recado na chuva',
      texto: 'Com a Toleman, sai de 13º e já caçava o líder quando a prova foi interrompida.',
    },
    {
      id: 'estoril-1985',
      ano: '1985',
      lugar: 'Estoril',
      titulo: 'A primeira',
      texto: 'Pole, vitória e mais de um minuto de vantagem sobre o 2º, numa pista encharcada.',
    },
    {
      id: 'suzuka-1988',
      ano: '1988',
      lugar: 'Suzuka',
      titulo: 'O título',
      texto:
        'Quase apaga na largada, cai para o meio do pelotão e volta para vencer e ser campeão.',
    },
    {
      id: 'interlagos-1991',
      ano: '1991',
      lugar: 'Interlagos',
      titulo: 'Em casa',
      texto:
        'Nas últimas voltas, só a sexta marcha funcionava. Venceu e mal conseguiu sair do carro.',
    },
    {
      id: 'donington-1993',
      ano: '1993',
      lugar: 'Donington',
      titulo: 'A volta',
      texto: 'Passa quatro carros na primeira volta, na chuva, e vence com folga.',
    },
  ],
  en: [
    {
      id: 'monaco-1984',
      ano: '1984',
      lugar: 'Monaco',
      titulo: 'A message in the rain',
      texto: 'In the Toleman he started 13th and was hunting the leader when the race was stopped.',
    },
    {
      id: 'estoril-1985',
      ano: '1985',
      lugar: 'Estoril',
      titulo: 'The first one',
      texto: 'Pole, win and more than a minute ahead of 2nd place on a soaked track.',
    },
    {
      id: 'suzuka-1988',
      ano: '1988',
      lugar: 'Suzuka',
      titulo: 'The title',
      texto:
        'He nearly stalled at the start, dropped into the pack and came back to win and become champion.',
    },
    {
      id: 'interlagos-1991',
      ano: '1991',
      lugar: 'Interlagos',
      titulo: 'At home',
      texto:
        'In the closing laps only sixth gear worked. He won and could barely climb out of the car.',
    },
    {
      id: 'donington-1993',
      ano: '1993',
      lugar: 'Donington',
      titulo: 'The lap',
      texto: 'He passed four cars on the first lap, in the wet, and won comfortably.',
    },
  ],
};

/** As vitórias em Mônaco: recorde que nenhum piloto superou. */
export const VITORIAS_EM_MONACO = [1987, 1989, 1990, 1991, 1992, 1993];
