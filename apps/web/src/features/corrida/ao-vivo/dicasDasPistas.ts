/**
 * Uma dica e uma curiosidade por pista, para a tela antes da largada.
 * Fatos conferidos em 16/12/2026.
 */
export const DICAS_DAS_PISTAS: Record<'pt' | 'en', Record<string, readonly [string, string]>> = {
  pt: {
    albert_park: [
      'As curvas 9 e 10 são rápidas: carro bom de curva ganha tempo ali.',
      'A pista usa ruas de um parque em volta de um lago, abertas ao público no resto do ano.',
    ],
    bahrain: [
      'A curva 1, no fim da reta, é o melhor lugar para ultrapassar.',
      'É no deserto: o vento joga areia na pista e a aderência muda.',
    ],
    shanghai: [
      'A curva 1 é um caracol que vai fechando: paciência na entrada.',
      'O desenho da pista lembra o caractere chinês 上 ("shang").',
    ],
    catalunya: [
      'Saia bem da última curva: a reta principal é longa.',
      'As equipes testam muito aqui, então todos conhecem cada metro.',
    ],
    monaco: [
      'Ultrapassar é quase impossível: a posição de largada vale ouro.',
      'É a pista mais curta e mais lenta do ano, com um túnel.',
    ],
    villeneuve: [
      'Na última chicane, não encoste no muro na saída.',
      'O "Muro dos Campeões" ganhou o nome em 1999, quando três campeões bateram nele.',
    ],
    red_bull_ring: [
      'Volta curta: cada décimo conta, e a curva 3 em subida é ponto de ultrapassagem.',
      'Tem uma das voltas mais rápidas do ano, perto de 1 minuto e 5 segundos.',
    ],
    silverstone: [
      'Maggotts e Becketts pedem carro bom de curva.',
      'Recebeu a primeira corrida do Mundial de F1, em 1950.',
    ],
    hungaroring: [
      'Travada e difícil de passar: estratégia de box decide.',
      'Foi a primeira corrida de F1 atrás da Cortina de Ferro, em 1986.',
    ],
    spa: [
      'Eau Rouge de pé embaixo e Overtake na reta Kemmel.',
      'É a maior pista do ano (7 km): pode chover num lado e estar seco no outro.',
    ],
    monza: [
      'Asa baixa e freada certa na primeira chicane.',
      'É o "Templo da Velocidade": as maiores médias do ano.',
    ],
    marina_bay: [
      'Muitas curvas e muro perto: consistência vale mais que ataque.',
      'Foi a primeira corrida noturna da F1, em 2008.',
    ],
    suzuka: [
      'Ache o ritmo nos "S" do primeiro setor e não erre.',
      'É a única pista em forma de 8: passa por cima dela mesma.',
    ],
    americas: [
      'A subida para a curva 1 é larga: dá para escolher o lado.',
      'O primeiro setor foi inspirado nas curvas rápidas de Silverstone.',
    ],
    rodriguez: [
      'Ar fino: menos pressão aerodinâmica, retas longas.',
      'Fica a mais de 2.200 m de altitude e passa dentro de um estádio de beisebol.',
    ],
    interlagos: [
      'O S do Senna, logo depois da largada, é onde mais se ganha e perde posição.',
      'É uma das poucas pistas no sentido anti-horário.',
    ],
    yas_marina: [
      'Use o Overtake na reta longa antes da chicane.',
      'A corrida começa de dia e termina de noite, e passa por baixo de um hotel.',
    ],
    zandvoort: [
      'As curvas 3 e 14 são inclinadas: dá para fazer mais rápido do que parece.',
      'Fica entre dunas de areia, ao lado do mar.',
    ],
    jeddah: [
      'Muro muito perto e velocidade alta: um erro acaba a corrida.',
      'É a pista de rua mais rápida do calendário.',
    ],
    miami: [
      'A chicane lenta das curvas 14 e 15 é onde mais se erra.',
      'Foi montada em volta de um estádio de futebol americano.',
    ],
    losail: [
      'Curvas rápidas seguidas gastam muito o pneu.',
      'Foi feita para corridas de moto e a prova é de noite.',
    ],
    madring: [
      'A curva inclinada "La Monumental" permite linhas diferentes.',
      'Estreia em 2026, com parte em ruas de Madri.',
    ],
    baku: [
      'A reta final tem ~2 km: use o vácuo e o Overtake.',
      'No castelo, a pista tem só ~7,6 m de largura.',
    ],
    vegas: [
      'Noite fria: o pneu esfria rápido nas retas.',
      'A corrida passa pela avenida dos cassinos, de noite.',
    ],
  },
  en: {
    albert_park: [
      'Turns 9 and 10 are fast: a good cornering car gains time there.',
      'The track uses park roads around a lake, open to the public the rest of the year.',
    ],
    bahrain: [
      'Turn 1, at the end of the straight, is the best place to overtake.',
      'It is in the desert: wind blows sand onto the track and grip changes.',
    ],
    shanghai: [
      'Turn 1 is a tightening snail: be patient on entry.',
      'The layout resembles the Chinese character 上 ("shang").',
    ],
    catalunya: [
      'Exit the last corner well: the main straight is long.',
      'Teams test here a lot, so everyone knows every metre.',
    ],
    monaco: [
      'Overtaking is almost impossible: grid position is gold.',
      'It is the shortest and slowest track of the year, with a tunnel.',
    ],
    villeneuve: [
      "At the last chicane, don't touch the wall on exit.",
      'The "Wall of Champions" got its name in 1999, when three champions hit it.',
    ],
    red_bull_ring: [
      'Short lap: every tenth counts, and uphill Turn 3 is an overtaking spot.',
      'It has one of the shortest laps of the year, around 1 minute 5 seconds.',
    ],
    silverstone: [
      'Maggotts and Becketts ask for a good cornering car.',
      'It hosted the first F1 World Championship race, in 1950.',
    ],
    hungaroring: [
      'Twisty and hard to pass: pit strategy decides.',
      'It was the first F1 race behind the Iron Curtain, in 1986.',
    ],
    spa: [
      'Eau Rouge flat out and Overtake on the Kemmel straight.',
      'It is the longest track of the year (7 km): it can rain on one side and be dry on the other.',
    ],
    monza: [
      'Low wing and the right braking point at the first chicane.',
      'It is the "Temple of Speed": the highest average speeds of the year.',
    ],
    marina_bay: [
      'Lots of corners and walls close by: consistency beats attack.',
      "It was F1's first night race, in 2008.",
    ],
    suzuka: [
      "Find the rhythm in the first-sector esses and don't make mistakes.",
      'It is the only figure-of-eight track: it crosses over itself.',
    ],
    americas: [
      'The climb to Turn 1 is wide: you can pick your side.',
      "The first sector was inspired by Silverstone's fast corners.",
    ],
    rodriguez: [
      'Thin air: less downforce, long straights.',
      'It sits over 2,200 m high and runs through a baseball stadium.',
    ],
    interlagos: [
      'The Senna S, right after the start, is where most places are won and lost.',
      'It is one of the few tracks run anticlockwise.',
    ],
    yas_marina: [
      'Use Overtake on the long straight before the chicane.',
      'The race starts in daylight and ends at night, and goes under a hotel.',
    ],
    zandvoort: [
      'Turns 3 and 14 are banked: they are faster than they look.',
      'It sits among sand dunes, right by the sea.',
    ],
    jeddah: [
      'Walls very close and high speed: one mistake ends the race.',
      'It is the fastest street circuit on the calendar.',
    ],
    miami: [
      'The slow chicane at Turns 14 and 15 is where most people get it wrong.',
      'It was built around an American football stadium.',
    ],
    losail: [
      'Fast corners in a row wear the tyres a lot.',
      'It was built for motorbike racing and the race runs at night.',
    ],
    madring: [
      'The banked "La Monumental" corner allows different lines.',
      'It debuts in 2026, partly on Madrid streets.',
    ],
    baku: [
      'The final straight is ~2 km long: use the slipstream and Overtake.',
      'By the castle, the track is only ~7.6 m wide.',
    ],
    vegas: [
      'Cold night: tyres cool down fast on the straights.',
      'The race runs down the casino strip, at night.',
    ],
  },
};
