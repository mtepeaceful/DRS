import type { Composto } from '@drs/contracts';
import type { FimDeProva } from './causa';
import type { FiltroDeMomentos } from './momentos';

type Nome = (indice?: number) => string;

/** Os nomes dos pneus dentro da frase (curtos). */
interface Palavras {
  pneu: Record<Composto, string>;
  peca: string | null;
  nome: Nome;
}

const liso = (composto: Composto) => !['intermediario', 'chuva'].includes(composto);

/** Os textos do cartão "Você bateu", dos momentos e dos controles do replay. */
export const TEXTOS_DOS_MOMENTOS = {
  pt: {
    titulo: ({ bateu, causa, volta, setor }: FimDeProva) =>
      `${bateu ? 'Você bateu' : causa === 'furo' ? 'Seu pneu estourou' : 'Seu carro quebrou'}${
        setor === null ? '' : ` no setor ${setor}`
      }, volta ${volta}`,
    causa: (f: FimDeProva, { pneu, peca, nome }: Palavras): string => {
      switch (f.causa) {
        case 'peca':
          return peca ? `A peça que cedeu: ${peca}.` : 'Uma peça cedeu.';
        case 'quebra':
          return 'O carro não aguentou até o fim.';
        case 'furo':
          return `O pneu ${pneu[f.composto]} estava ${f.desgaste}% gasto.`;
        case 'toque':
          return f.outro === undefined
            ? 'Toque com outro carro.'
            : `Toque com ${nome(f.outro)} na disputa.`;
        case 'pneu-errado':
          return liso(f.composto)
            ? 'Pneu liso na pista molhada.'
            : 'Chuva forte demais para esse pneu.';
        case 'chuva':
          return 'A pista molhada estava escorregando.';
        case 'pneu-gasto':
          return `Pneu ${f.desgaste}% gasto: faltou aderência.`;
        case 'briga':
          return 'Disputa colada com outro carro.';
        case 'largada':
          return 'Confusão da primeira volta.';
        case 'ataque':
          return 'O carro estava no limite, em modo Ataque.';
        case 'asa':
          return 'O carro já estava com a asa quebrada.';
        case 'azar':
          return 'Um erro na curva.';
      }
    },
    dica: (f: FimDeProva): string => {
      switch (f.causa) {
        case 'peca':
        case 'quebra':
          return 'Na próxima, conserte as peças no box ou na garagem.';
        case 'furo':
          return f.parou
            ? 'Parando mais cedo, esse pneu não estourava.'
            : 'Com uma parada no box, esse pneu não estourava.';
        case 'toque':
        case 'briga':
          return 'Colado em alguém, o motor no Econômico ajuda a não errar.';
        case 'pneu-errado':
          return f.composto === 'intermediario'
            ? 'Na chuva forte, pare e ponha o pneu de chuva.'
            : 'Quando chover, pare logo e troque o pneu liso.';
        case 'chuva':
          return 'Na chuva, o motor no Econômico erra menos.';
        case 'pneu-gasto':
          return 'Pare no box antes de o pneu passar de 75%.';
        case 'largada':
          return 'Na primeira volta, largue com o motor no Normal.';
        case 'ataque':
          return 'Guarde o Ataque para a hora de passar.';
        case 'asa':
          return 'Com a asa quebrada, passe no box: a equipe troca.';
        case 'azar':
          return 'Acontece até com campeão. A próxima é sua!';
      }
    },
    verABatida: 'Ver a batida',
    verOQueHouve: 'Ver o que houve',
    continuar: 'Continuar assistindo',
    resultado: 'Ir para o resultado',
    quem: 'Quem você quer acompanhar?',
    lider: 'Líder',
    aFrente: 'Estava à sua frente',
    rival: 'Rival',
    voltar: 'Voltar',
    premioDepois: 'O seu prêmio cai na conta quando a corrida dos seus amigos acabar.',
    voltarAAssistir: 'Voltar a assistir',
    sairDaSala: 'Sair da sala',
    momentos: 'Momentos',
    momentosDaCorrida: 'Momentos da corrida',
    linha: 'Linha do tempo da corrida',
    filtro: {
      tudo: 'Tudo',
      seus: 'Meus lances',
      batidas: 'Batidas',
      ultrapassagens: 'Ultrapassagens',
    } satisfies Record<FiltroDeMomentos, string>,
    filtros: 'Mostrar',
    ver: 'Ver',
    verMomento: (texto: string) => `Ver o replay: ${texto}`,
    mais: (n: number) => `e mais ${n}`,
    melhores: 'Ver os melhores momentos',
    nada: 'Nada por aqui ainda.',
    fechar: 'Fechar',
    volta: (n: number) => (n === 0 ? 'Largada' : `V${n}`),
    replay: {
      rotulo: 'Controles do replay',
      voltar: 'Voltar 5 s',
      pausar: 'Pausar',
      continuar: 'Continuar',
      lenta: 'Câmera lenta',
      camera: 'Trocar câmera',
      outro: (nome: string) => `Ver com ${nome}`,
      proximo: 'Próximo',
      aoVivo: 'Voltar à corrida',
      resultado: 'Voltar ao resultado',
      largada: 'Largada',
      chegada: (nome: string) => `Chegada de ${nome}`,
      lance: (nome: string) => `Lance de ${nome}`,
      segue: 'A corrida segue enquanto você vê.',
    },
  },
  en: {
    titulo: ({ bateu, causa, volta, setor }: FimDeProva) =>
      `${bateu ? 'You crashed' : causa === 'furo' ? 'Your tyre burst' : 'Your car broke down'}${
        setor === null ? '' : ` in sector ${setor}`
      }, lap ${volta}`,
    causa: (f: FimDeProva, { pneu, peca, nome }: Palavras): string => {
      switch (f.causa) {
        case 'peca':
          return peca ? `The part that failed: ${peca}.` : 'A part failed.';
        case 'quebra':
          return 'The car did not make it to the end.';
        case 'furo':
          return `The ${pneu[f.composto]} tyre was ${f.desgaste}% worn.`;
        case 'toque':
          return f.outro === undefined
            ? 'Contact with another car.'
            : `Contact with ${nome(f.outro)} while fighting.`;
        case 'pneu-errado':
          return liso(f.composto) ? 'Slick tyres on a wet track.' : 'Too much rain for that tyre.';
        case 'chuva':
          return 'The wet track was slippery.';
        case 'pneu-gasto':
          return `Tyre ${f.desgaste}% worn: not enough grip.`;
        case 'briga':
          return 'Fighting too close to another car.';
        case 'largada':
          return 'First-lap chaos.';
        case 'ataque':
          return 'The car was on the limit, in Attack mode.';
        case 'asa':
          return 'The car already had a broken wing.';
        case 'azar':
          return 'A mistake in the corner.';
      }
    },
    dica: (f: FimDeProva): string => {
      switch (f.causa) {
        case 'peca':
        case 'quebra':
          return 'Next time, repair the parts in the pits or in the garage.';
        case 'furo':
          return f.parou
            ? 'With an earlier stop, that tyre would not have burst.'
            : 'With one pit stop, that tyre would not have burst.';
        case 'toque':
        case 'briga':
          return 'When close to someone, Economy engine mode helps avoid mistakes.';
        case 'pneu-errado':
          return f.composto === 'intermediario'
            ? 'In heavy rain, stop for wet tyres.'
            : 'When it rains, stop early and swap the slicks.';
        case 'chuva':
          return 'In the rain, Economy engine mode makes fewer mistakes.';
        case 'pneu-gasto':
          return 'Stop before the tyre goes past 75%.';
        case 'largada':
          return 'On the first lap, start with the engine on Normal.';
        case 'ataque':
          return 'Save Attack for when you overtake.';
        case 'asa':
          return 'With a broken wing, stop in the pits: the crew swaps it.';
        case 'azar':
          return 'It happens to champions too. The next one is yours!';
      }
    },
    verABatida: 'Watch the crash',
    verOQueHouve: 'Watch what happened',
    continuar: 'Keep watching',
    resultado: 'Go to the result',
    quem: 'Who do you want to follow?',
    lider: 'Leader',
    aFrente: 'Was ahead of you',
    rival: 'Rival',
    voltar: 'Back',
    premioDepois: "Your prize arrives when your friends' race is over.",
    voltarAAssistir: 'Back to watching',
    sairDaSala: 'Leave the room',
    momentos: 'Moments',
    momentosDaCorrida: 'Race moments',
    linha: 'Race timeline',
    filtro: {
      tudo: 'All',
      seus: 'My moves',
      batidas: 'Crashes',
      ultrapassagens: 'Overtakes',
    } satisfies Record<FiltroDeMomentos, string>,
    filtros: 'Show',
    ver: 'Watch',
    verMomento: (texto: string) => `Watch the replay: ${texto}`,
    mais: (n: number) => `and ${n} more`,
    melhores: 'Watch the highlights',
    nada: 'Nothing here yet.',
    fechar: 'Close',
    volta: (n: number) => (n === 0 ? 'Start' : `L${n}`),
    replay: {
      rotulo: 'Replay controls',
      voltar: 'Back 5 s',
      pausar: 'Pause',
      continuar: 'Play',
      lenta: 'Slow motion',
      camera: 'Change camera',
      outro: (nome: string) => `Watch with ${nome}`,
      proximo: 'Next',
      aoVivo: 'Back to the race',
      resultado: 'Back to result',
      largada: 'Start',
      chegada: (nome: string) => `${nome} at the flag`,
      lance: (nome: string) => `${nome}'s move`,
      segue: 'The race goes on while you watch.',
    },
  },
};

export type TextosDosMomentos = typeof TEXTOS_DOS_MOMENTOS.pt;
