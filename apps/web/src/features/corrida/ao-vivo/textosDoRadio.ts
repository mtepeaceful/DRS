import { type EventoAoVivo, PECAS_CONSERTAVEIS } from '@drs/contracts';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { NOME_DA_PECA, TEXTOS_DA_CORRIDA } from '../textos';
import type { QuemFala, TextosDoRadio } from './radio';

export const TEXTOS_DO_RADIO = {
  pt: {
    radio: 'Rádio',
    quem: { fia: 'FIA', equipe: 'Equipe', narrador: 'Narração' } satisfies Record<QuemFala, string>,
    quemLongo: {
      fia: 'Direção de prova',
      equipe: 'Sua equipe',
      narrador: 'Narrador da corrida',
    } satisfies Record<QuemFala, string>,
    largada: 'Largada',
    silencio: 'Rádio em silêncio. A FIA e a sua equipe falam por aqui.',
    passou: (quem: string, posicao: number) => `Boa! Passou ${quem}. Você é P${posicao}.`,
    foiPassado: (quem: string, posicao: number) => `${quem} passou. Você caiu para P${posicao}.`,
    box: (composto: string, parado: string) => `Box feito: pneu ${composto}, ${parado} parado.`,
    pneuGasto: (desgaste: number) => `Pneu no fim, ${desgaste}% gasto. Box, box!`,
    bateriaBaixa: (bateria: number) => `Bateria em ${bateria}%. Poupe no econômico.`,
    boostLiberado: (distancia: string) => `${distancia} do carro da frente: boost liberado!`,
    dano: 'Asa danificada! Box nesta volta.',
    semBateria:
      'Sem bateria: o motor elétrico está cortando (clipping). Econômico para recarregar nas frenagens.',
    semCombustivel: 'Acabou o combustível! Leve o carro até o fim.',
    combustivelCurto: 'Do jeito que vai, o combustível não chega. Use o econômico.',
    chuva: 'Começa a chover. O intermediário é o pneu certo.',
    chuvaForte: 'Chuva forte! Hora do pneu de chuva.',
    toque: (quem: string) => `Toque com ${quem}! Confira o carro.`,
    queimou: 'Você queimou a largada. São 5 s no fim: ataque para compensar.',
    punicao: (tempo: number) => `Punição de ${tempo} s cumprida.`,
    drsLiberado: (distancia: string) =>
      `DRS liberado, ${distancia}! Aperte o DRS (ou Espaço) na reta.`,
    atacado: (quem: string) => `${quem} está a menos de 1 s com DRS. A equipe cuida da defesa.`,
    furo: 'Furou! Volta devagar para o box, vamos trocar.',
    peca: (peca: string, valor: number, defeito: boolean, consertavel: boolean) =>
      defeito
        ? `Problema de repente: ${peca} caiu para ${valor}%.${consertavel ? ' Dá para consertar no box.' : ' Poupe o carro.'}`
        : valor <= 0
          ? `${peca} quebrou! Box, box: vamos consertar.`
          : consertavel
            ? `${peca} em ${valor}%, crítico. Box para consertar.`
            : `${peca} em ${valor}%, crítico. Poupe no econômico ou ele quebra.`,
    pneuNoLimite: (desgaste: number) =>
      desgaste >= 95
        ? `Pneu em ${desgaste}%! Passou de 100% pode furar. Box agora!`
        : `Pneu em ${desgaste}%. Estamos chegando no limite.`,
    paradaDeOutro: (quem: string, composto: string, parado: string) =>
      `${quem} parou no box: pneu ${composto}, ${parado}.`,
    boxNaVermelha: (composto: string) => `Pneu ${composto} trocado na bandeira vermelha.`,
    paradaNaVermelha: (quem: string, composto: string) =>
      `${quem} trocou para o pneu ${composto} na bandeira vermelha.`,
    chefe: (objetivo: string) => `Chefe de equipe: ${objetivo}`,
    narradorPosicao: (posicao: number) => (posicao === 1 ? 'É a liderança!' : `É P${posicao}.`),
  },
  en: {
    radio: 'Radio',
    quem: { fia: 'FIA', equipe: 'Team', narrador: 'Commentary' } satisfies Record<QuemFala, string>,
    quemLongo: {
      fia: 'Race control',
      equipe: 'Your team',
      narrador: 'Race commentator',
    } satisfies Record<QuemFala, string>,
    largada: 'Start',
    silencio: 'Radio is quiet. Race control and your team talk here.',
    passou: (quem: string, posicao: number) => `Nice! You passed ${quem}. You are P${posicao}.`,
    foiPassado: (quem: string, posicao: number) => `${quem} got past. You dropped to P${posicao}.`,
    box: (composto: string, parado: string) =>
      `Stop done: ${composto} tyres, ${parado} stationary.`,
    pneuGasto: (desgaste: number) => `Tyres are gone, ${desgaste}% worn. Box, box!`,
    bateriaBaixa: (bateria: number) => `Battery at ${bateria}%. Save it in economy mode.`,
    boostLiberado: (distancia: string) => `${distancia} to the car ahead: boost is on!`,
    dano: 'Wing damage! Box this lap.',
    semBateria:
      'Out of battery: the electric motor is cutting out (clipping). Economy mode to recharge under braking.',
    semCombustivel: 'Out of fuel! Nurse the car home.',
    combustivelCurto: 'At this rate the fuel will not last. Switch to economy mode.',
    chuva: 'It is starting to rain. Intermediates are the right tyre.',
    chuvaForte: 'Heavy rain! Time for wet tyres.',
    toque: (quem: string) => `Contact with ${quem}! Check the car.`,
    queimou: 'You jumped the start. That is 5 s at the finish: push to make it up.',
    punicao: (tempo: number) => `${tempo} s penalty served.`,
    drsLiberado: (distancia: string) =>
      `DRS enabled, ${distancia}! Press DRS (or Space) on the straight.`,
    atacado: (quem: string) => `${quem} is within 1 s with DRS. The team handles the defence.`,
    furo: 'Puncture! Bring it back slowly, we will change it.',
    peca: (peca: string, valor: number, defeito: boolean, consertavel: boolean) =>
      defeito
        ? `Sudden problem: ${peca} down to ${valor}%.${consertavel ? ' We can fix it in the pits.' : ' Look after the car.'}`
        : valor <= 0
          ? `${peca} is broken! Box, box: we will repair it.`
          : consertavel
            ? `${peca} at ${valor}%, critical. Box to repair it.`
            : `${peca} at ${valor}%, critical. Save it in economy or it will fail.`,
    pneuNoLimite: (desgaste: number) =>
      desgaste >= 95
        ? `Tyres at ${desgaste}%! Past 100% they can puncture. Box now!`
        : `Tyres at ${desgaste}%. We are getting close to the limit.`,
    paradaDeOutro: (quem: string, composto: string, parado: string) =>
      `${quem} has pitted: ${composto} tyres, ${parado}.`,
    boxNaVermelha: (composto: string) => `${composto} tyres fitted under the red flag.`,
    paradaNaVermelha: (quem: string, composto: string) =>
      `${quem} switched to ${composto} tyres under the red flag.`,
    chefe: (objetivo: string) => `Team boss: ${objetivo}`,
    narradorPosicao: (posicao: number) =>
      posicao === 1 ? 'He takes the lead!' : `That is P${posicao}.`,
  },
};

/** Os textos do rádio no idioma do site (as mensagens são montadas em `mensagensDoRadio`). */
export function useTextosDoRadio(): TextosDoRadio {
  const t = useTextos(TEXTOS_DO_RADIO);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const locale = useLocale();
  return {
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string) => tc.evento(evento, nome),
    passou: t.passou,
    foiPassado: t.foiPassado,
    box: t.box,
    boxNaVermelha: t.boxNaVermelha,
    paradaNaVermelha: t.paradaNaVermelha,
    pneuGasto: t.pneuGasto,
    bateriaBaixa: t.bateriaBaixa,
    boostLiberado: t.boostLiberado,
    dano: t.dano,
    semBateria: t.semBateria,
    semCombustivel: t.semCombustivel,
    combustivelCurto: t.combustivelCurto,
    chuva: t.chuva,
    chuvaForte: t.chuvaForte,
    toque: t.toque,
    queimou: t.queimou,
    punicao: t.punicao,
    drsLiberado: t.drsLiberado,
    atacado: t.atacado,
    furo: t.furo,
    peca: (evento) => {
      const peca = evento.peca ?? 'motor';
      const nomeDaPeca = NOME_DA_PECA[locale.startsWith('en') ? 'en' : 'pt'][peca];
      return t.peca(
        nomeDaPeca.charAt(0).toUpperCase() + nomeDaPeca.slice(1),
        evento.integridade ?? 0,
        Boolean(evento.defeito),
        PECAS_CONSERTAVEIS.includes(peca),
      );
    },
    pneuNoLimite: t.pneuNoLimite,
    paradaDeOutro: t.paradaDeOutro,
    chefe: t.chefe,
    narradorPosicao: t.narradorPosicao,
    composto: (composto) => tc.composto[composto as keyof typeof tc.composto] ?? composto,
    segundos: (valor) =>
      `${valor.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`,
  };
}
