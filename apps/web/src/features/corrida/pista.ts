import { type CircuitoDaCorrida, velocidadeMedia } from '@drs/contracts';
import { TRACADOS } from './tracados';

/**
 * A velocidade máxima deste carro nesta volta: a de verdade da pista, um
 * pouco mais para quem anda mais rápido que a volta média (até ±4%).
 */
export function maximaNaVolta(circuito: CircuitoDaCorrida, media: number) {
  if (!circuito.velocidadeMaxima) return undefined;
  const referencia = velocidadeMedia(circuito, circuito.tempoDaVolta);
  const fator = referencia > 0 ? Math.min(1.04, Math.max(0.96, media / referencia)) : 1;
  return Math.round(circuito.velocidadeMaxima * fator);
}

export interface Pista {
  /** Os pontos do traçado, para desenhar. */
  pontos: readonly (readonly [number, number])[];
  /** Atributo `points` do <polygon> do SVG. */
  desenho: string;
  /** Onde está o carro numa fração da volta (0 a 1). */
  pontoEm: (fracao: number) => readonly [number, number];
  /**
   * Onde o carro está (fração da distância) quando já passou esta fração do
   * tempo da volta: nas retas ele anda mais rápido que nas curvas.
   */
  distanciaNoTempo: (fracaoDoTempo: number) => number;
  /** A velocidade num ponto da volta (km/h, aproximada pela curva do traçado). */
  velocidadeEm: (fracao: number) => number;
  /**
   * A velocidade de verdade num ponto da volta (km/h): o perfil do traçado
   * escalado para que a média da volta dê `media` (comprimento real ÷ tempo)
   * e, com `maxima`, o fim da maior reta dê a velocidade máxima de verdade.
   */
  velocidadeNaVolta: (fracao: number, media: number, maxima?: number) => number;
  /** A zona de DRS: na maior reta, com a detecção um pouco antes. */
  zonaDoDrs: { deteccao: number; inicio: number; fim: number };
}

const AMOSTRAS = 400;
const MAIS_LENTO = 0.34;
const KMH_NA_CURVA = 80;
const KMH_NA_RETA = 330;
/** A curva mais lenta do calendário (o grampo de Mônaco) passa disso. */
const KMH_MINIMO = 50;

/**
 * O perfil de velocidade da pista pela curva do traçado: a mudança de direção
 * em cada trecho vira a velocidade (curva fechada é lenta), suavizada para o
 * carro frear e acelerar aos poucos. Daí sai quanto tempo leva cada trecho.
 */
function perfilDaPista(pontoEm: (fracao: number) => readonly [number, number]) {
  const direcoes: number[] = [];
  for (let i = 0; i < AMOSTRAS; i += 1) {
    const [x0, y0] = pontoEm(i / AMOSTRAS);
    const [x1, y1] = pontoEm((i + 1) / AMOSTRAS);
    direcoes.push(Math.atan2(y1 - y0, x1 - x0));
  }
  const giro = (a: number, b: number) => {
    let diferenca = b - a;
    while (diferenca > Math.PI) diferenca -= Math.PI * 2;
    while (diferenca < -Math.PI) diferenca += Math.PI * 2;
    return Math.abs(diferenca);
  };
  const em = (lista: number[], i: number) => lista[((i % AMOSTRAS) + AMOSTRAS) % AMOSTRAS] ?? 0;
  const bruta = direcoes.map((_, i) => {
    const curva = giro(em(direcoes, i - 4), em(direcoes, i + 4));
    return Math.max(MAIS_LENTO, 1 / (1 + 1.6 * curva));
  });
  // A velocidade cai antes da curva (frenagem) e volta depois (tração): o menor valor por perto.
  const comFrenagem = bruta.map((_, i) => {
    let menor = 1;
    for (let j = -6; j <= 3; j += 1) menor = Math.min(menor, em(bruta, i + j) + Math.abs(j) * 0.05);
    return menor;
  });
  const velocidades = comFrenagem.map((_, i) => {
    let soma = 0;
    for (let j = -2; j <= 2; j += 1) soma += em(comFrenagem, i + j);
    return Math.min(1, soma / 5);
  });

  const tempos = [0];
  for (let i = 0; i < AMOSTRAS; i += 1) tempos.push((tempos[i] ?? 0) + 1 / (velocidades[i] ?? 1));
  const total = tempos[AMOSTRAS] ?? 1;
  const acumulado = tempos.map((tempo) => tempo / total);

  // A maior reta (trecho seguido com velocidade alta), para a zona de DRS.
  let melhor = { inicio: 0, tamanho: 0 };
  for (let i = 0; i < AMOSTRAS; i += 1) {
    if (em(velocidades, i) < 0.9 || em(velocidades, i - 1) >= 0.9) continue;
    let tamanho = 0;
    while (tamanho < AMOSTRAS && em(velocidades, i + tamanho) >= 0.9) tamanho += 1;
    if (tamanho > melhor.tamanho) melhor = { inicio: i, tamanho };
  }
  const inicioDaReta = melhor.inicio / AMOSTRAS;
  const tamanhoDaReta = Math.max(0.04, melhor.tamanho / AMOSTRAS);
  const inicio = inicioDaReta + Math.min(0.03, tamanhoDaReta * 0.15);
  const zonaDoDrs = {
    deteccao: (((inicio - 0.06) % 1) + 1) % 1,
    inicio: inicio % 1,
    fim: (inicioDaReta + Math.min(0.2, tamanhoDaReta)) % 1,
  };

  function distanciaNoTempo(fracao: number) {
    const voltas = Math.floor(fracao);
    const parte = fracao - voltas;
    let baixo = 0;
    let alto = AMOSTRAS;
    while (alto - baixo > 1) {
      const meio = (baixo + alto) >> 1;
      if ((acumulado[meio] ?? 0) <= parte) baixo = meio;
      else alto = meio;
    }
    const a = acumulado[baixo] ?? 0;
    const b = acumulado[alto] ?? 1;
    return voltas + (baixo + (b > a ? (parte - a) / (b - a) : 0)) / AMOSTRAS;
  }

  function velocidadeEm(fracao: number) {
    const i = Math.floor((((fracao % 1) + 1) % 1) * AMOSTRAS);
    const v = em(velocidades, i);
    return Math.round(
      KMH_NA_CURVA + ((v - MAIS_LENTO) / (1 - MAIS_LENTO)) * (KMH_NA_RETA - KMH_NA_CURVA),
    );
  }

  // Média do perfil no tempo (a distância dividida pelo tempo de percorrer).
  const mediaDoPerfil = AMOSTRAS / total;
  function velocidadeNaVolta(fracao: number, media: number, maxima?: number) {
    const i = Math.floor((((fracao % 1) + 1) % 1) * AMOSTRAS);
    const perfil = em(velocidades, i);
    if (!maxima || maxima <= media || mediaDoPerfil >= 1) {
      return Math.round((perfil / mediaDoPerfil) * media);
    }
    // Reta: a média no meio do perfil e a máxima de verdade no topo (sem passar dela).
    const inclinacao = (maxima - media) / (1 - mediaDoPerfil);
    return Math.round(
      Math.min(maxima, Math.max(KMH_MINIMO, media + (perfil - mediaDoPerfil) * inclinacao)),
    );
  }

  return { distanciaNoTempo, velocidadeEm, velocidadeNaVolta, zonaDoDrs };
}

const PISTAS = new Map<string, Pista>();

/** O traçado da pista pronto para o replay, ou null se não houver. */
export function pistaDoCircuito(id: string): Pista | null {
  const guardada = PISTAS.get(id);
  if (guardada) return guardada;

  const texto = TRACADOS[id];
  if (!texto) return null;

  const pontos = texto.split(' ').map((par) => {
    const [x, y] = par.split(',').map(Number);
    return [x ?? 0, y ?? 0] as const;
  });
  const fechada = [...pontos, pontos[0] ?? ([0, 0] as const)];
  const acumulado = [0];

  for (let indice = 1; indice < fechada.length; indice += 1) {
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];
    acumulado.push((acumulado[indice - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }

  const total = acumulado.at(-1) ?? 1;

  function pontoEm(fracao: number) {
    const alvo = (((fracao % 1) + 1) % 1) * total;
    let indice = 1;
    while (indice < acumulado.length - 1 && (acumulado[indice] ?? 0) < alvo) indice += 1;

    const inicio = acumulado[indice - 1] ?? 0;
    const trecho = (acumulado[indice] ?? total) - inicio || 1;
    const t = (alvo - inicio) / trecho;
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];

    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  }

  const pista = { pontos, desenho: texto, pontoEm, ...perfilDaPista(pontoEm) };
  PISTAS.set(id, pista);

  return pista;
}

/** O km/h de verdade num ponto da volta: a média da volta e a máxima da pista. */
export function velocidadeDeVerdade(
  pista: Pick<Pista, 'velocidadeNaVolta'>,
  circuito: CircuitoDaCorrida,
  fracao: number,
  media: number,
) {
  return pista.velocidadeNaVolta(fracao, media, maximaNaVolta(circuito, media));
}
