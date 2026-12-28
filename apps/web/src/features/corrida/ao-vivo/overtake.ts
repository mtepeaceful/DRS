import { OVERTAKE_NA_HORA, type VoltaDaCorrida } from '@drs/contracts';

/**
 * Overtake de 11 s na tela (versões 20 e 21): liga na hora em que aperta,
 * se no começo do setor o carro estava a menos de 1 s do da frente.
 */

/** A corrida tem o Overtake de 11 s (a largada avisa). */
export function temOvertakeNaHora(voltas: readonly VoltaDaCorrida[]) {
  return voltas[0]?.overtakeNaHora === true;
}

/** Quando o carro começa um setor (0, 1 ou 2) da volta, no tempo de corrida. */
function comecoDoSetor(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  setor: number,
) {
  if (setor === 0) {
    const antes = voltas[volta - 1]?.carros[carro]?.tempo ?? null;
    const box = voltas[volta]?.carros[carro]?.box ?? 0;
    return antes === null ? null : antes + box;
  }
  return voltas[volta]?.carros[carro]?.parciais?.[setor - 1] ?? null;
}

/**
 * A distância (s) até o carro da frente no começo do setor, como o motor
 * confere: o carro com o começo de setor logo antes do seu.
 */
export function distanciaNoSetor(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  setor: number,
) {
  // O motor compara a saída do setor sem o box (a volta começa no fim da anterior).
  const inicio = (indice: number) =>
    setor === 0
      ? (voltas[volta - 1]?.carros[indice]?.tempo ?? null)
      : comecoDoSetor(voltas, indice, volta, setor);
  const meu = inicio(carro);
  if (meu === null) return null;
  let frente: number | null = null;
  for (const indice of (voltas[volta]?.carros ?? []).keys()) {
    if (indice === carro || voltas[volta]?.carros[indice]?.tempo === null) continue;
    const dele = inicio(indice);
    if (dele === null || dele > meu || (dele === meu && indice > carro)) continue;
    if (frente === null || dele > frente) frente = dele;
  }
  return frente === null ? null : meu - frente;
}

/** O setor (0, 1 ou 2) em que o carro está no relógio `t` da volta. */
export function setorNoRelogio(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
) {
  const parciais = voltas[volta]?.carros[carro]?.parciais;
  if (!parciais) return 0;
  return t < (parciais[0] ?? t) ? 0 : t < (parciais[1] ?? t) ? 1 : 2;
}

/** Os segundos desde o começo da volta (sem o box): a hora do aperto que vai ao servidor. */
export function segundosNaVolta(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
) {
  const comeco = comecoDoSetor(voltas, carro, volta, 0);
  return comeco === null ? 0 : Math.max(0, Math.round((t - comeco) * 1000) / 1000);
}

/** Ligou o Overtake nesta volta (e não só gastou o que sobrou da passada)? */
export function usouNaVolta(voltas: readonly VoltaDaCorrida[], carro: number, volta: number) {
  const desde = voltas[volta]?.carros[carro]?.overtake?.[0];
  const comeco = comecoDoSetor(voltas, carro, volta, 0);
  return desde !== undefined && comeco !== null && desde >= comeco - 0.001;
}

/**
 * De quando até quando vai o Overtake que está ligado em `t`. O da volta passada continua
 * nesta, menos quando o motor o desligou na linha (box ou bandeira).
 */
export function janelaDoOvertake(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
) {
  for (const numero of [volta, volta + 1, volta - 1]) {
    const daVolta = voltas[numero]?.carros[carro];
    const janela = daVolta?.overtake;
    if (!janela || t < janela[0] || t >= janela[1]) continue;
    const fim = daVolta.tempo;
    const seguinte = voltas[numero + 1]?.carros[carro];
    if (fim !== null && t >= fim && seguinte && !seguinte.boost) continue;
    return janela;
  }
  return undefined;
}

/** O Overtake ligado agora: quanto falta (s) e a fração dos 11 s, ou null. */
export function overtakeNoRelogio(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
) {
  const janela = janelaDoOvertake(voltas, carro, volta, t);
  if (!janela) return null;
  const falta = janela[1] - t;
  return { falta, fracao: Math.min(1, falta / OVERTAKE_NA_HORA.duracao) };
}

/**
 * A detecção do Overtake na linha (motor 22 e 23, o atual): a distância (s)
 * até o carro logo à frente NA PISTA quando o seu cruzou a linha no começo da
 * volta, retardatário incluído. É a mesma conta do servidor: a menos de 1 s ali,
 * o Overtake fica liberado para a volta toda.
 */
export function distanciaNaLinha(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  tempoDaVolta: number,
) {
  const carros = voltas[volta - 1]?.carros ?? [];
  const eu = carros[carro]?.tempo;
  if (eu === null || eu === undefined || tempoDaVolta <= 0) return null;
  let menor: number | null = null;
  for (const [indice, outro] of carros.entries()) {
    if (indice === carro || outro.tempo === null) continue;
    const antes = (((eu - outro.tempo) % tempoDaVolta) + tempoDaVolta) % tempoDaVolta;
    if (antes > 0 && (menor === null || antes < menor)) menor = antes;
  }
  return menor;
}

/** A bandeira não deixa ligar: VSC, safety car, vermelha ou a relargada parada depois dela. */
export function bandeiraSemOvertake(voltas: readonly VoltaDaCorrida[], volta: number) {
  const anterior = voltas[volta - 1]?.bandeira ?? 'verde';
  const atual = voltas[volta]?.bandeira;
  if (anterior === 'vermelha') return true;
  const valendo = atual ?? anterior;
  return valendo === 'vsc' || valendo === 'sc' || valendo === 'vermelha';
}

/** A corrida é do motor em tempo real (versões 24 e 25): as voltas trazem os marcos. */
export function temTempoReal(voltas: readonly VoltaDaCorrida[]) {
  return voltas.some((volta) => volta.carros.some((carro) => (carro.marcos?.length ?? 0) > 0));
}

/** Distância (s) em que o carro de trás já ameaça: aparece o botão Defender. */
export const AMEACA_ATRAS = 1;

/**
 * O carro logo atrás do seu na pista, se estiver a menos de 1 s (pela
 * diferença para o líder na tela). null: ninguém ameaçando.
 */
export function ameacaAtras(
  carros: readonly {
    indice: number;
    posicao: number;
    diferenca: number | null;
    ativo: boolean;
    noBox: boolean;
  }[],
  voce: number,
) {
  const meu = carros[voce];
  if (!meu || !meu.ativo || meu.noBox || meu.diferenca === null) return null;
  const atras = carros.find((carro) => carro.posicao === meu.posicao + 1);
  if (!atras || !atras.ativo || atras.noBox || atras.diferenca === null) return null;
  const distancia = atras.diferenca - meu.diferenca;
  return distancia >= 0 && distancia <= AMEACA_ATRAS ? { carro: atras.indice, distancia } : null;
}
