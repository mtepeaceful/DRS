import type { EventoAoVivo } from '@drs/contracts';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { TEXTOS_DA_CORRIDA } from '../textos';
import type { QuemFala, TextosDoRadio } from './radio';

export const TEXTOS_DO_RADIO = {
  pt: {
    radio: 'Rádio',
    quem: { fia: 'FIA', equipe: 'Equipe' } satisfies Record<QuemFala, string>,
    quemLongo: { fia: 'Direção de prova', equipe: 'Sua equipe' } satisfies Record<QuemFala, string>,
    largada: 'Largada',
    silencio: 'Rádio em silêncio. A FIA e a sua equipe falam por aqui.',
    passou: (quem: string, posicao: number) => `Boa! Passou ${quem}. Você é P${posicao}.`,
    foiPassado: (quem: string, posicao: number) => `${quem} passou. Você caiu para P${posicao}.`,
    box: (composto: string, parado: string) => `Box feito: pneu ${composto}, ${parado} parado.`,
    pneuGasto: (desgaste: number) => `Pneu no fim, ${desgaste}% gasto. Box, box!`,
    bateriaBaixa: (bateria: number) => `Bateria em ${bateria}%. Poupe no econômico.`,
    boostLiberado: (distancia: string) => `${distancia} do carro da frente: boost liberado!`,
    dano: 'Asa danificada! Box nesta volta.',
    semBateria: 'Ficamos sem bateria. Segura até o fim.',
    chuva: 'Começa a chover. O intermediário é o pneu certo.',
    chuvaForte: 'Chuva forte! Hora do pneu de chuva.',
    toque: (quem: string) => `Toque com ${quem}! Confira o carro.`,
    queimou: 'Você queimou a largada. São 5 s no fim: ataque para compensar.',
    punicao: (tempo: number) => `Punição de ${tempo} s cumprida.`,
  },
  en: {
    radio: 'Radio',
    quem: { fia: 'FIA', equipe: 'Team' } satisfies Record<QuemFala, string>,
    quemLongo: { fia: 'Race control', equipe: 'Your team' } satisfies Record<QuemFala, string>,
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
    semBateria: 'We are out of battery. Hold on until the end.',
    chuva: 'It is starting to rain. Intermediates are the right tyre.',
    chuvaForte: 'Heavy rain! Time for wet tyres.',
    toque: (quem: string) => `Contact with ${quem}! Check the car.`,
    queimou: 'You jumped the start. That is 5 s at the finish: push to make it up.',
    punicao: (tempo: number) => `${tempo} s penalty served.`,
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
    pneuGasto: t.pneuGasto,
    bateriaBaixa: t.bateriaBaixa,
    boostLiberado: t.boostLiberado,
    dano: t.dano,
    semBateria: t.semBateria,
    chuva: t.chuva,
    chuvaForte: t.chuvaForte,
    toque: t.toque,
    queimou: t.queimou,
    punicao: t.punicao,
    composto: (composto) => tc.composto[composto as keyof typeof tc.composto] ?? composto,
    segundos: (valor) =>
      `${valor.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`,
  };
}
