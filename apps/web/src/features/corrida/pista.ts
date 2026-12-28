import { type CircuitoDaCorrida, circuitoDaCorrida, velocidadeMedia } from '@drs/contracts';
import { CIRCUITOS_3D } from './primeira-pessoa/circuitos3d';
import { perfilFisico, type Tracado, tracadoEmMetros } from './primeira-pessoa/fisica';
import { alturaDaPista } from './primeira-pessoa/relevo';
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
  /**
   * A largura do asfalto no mundo: 40, ou mais (até 56) onde a pista tem
   * espaço sem encostar em outro trecho dela mesma.
   */
  largura: number;
  /** A zona de DRS: na maior reta, com a detecção um pouco antes. */
  zonaDoDrs: { deteccao: number; inicio: number; fim: number };
  /**
   * O traçado em metros, o MESMO do 3D (fisica.ts): o centro liso, a linha
   * ideal e a curva. O 2D desenha a pista e anda os carros por ele.
   */
  tracado?: Tracado & { M: number };
  /** O perfil de velocidade da volta, por amostra do traçado (null: circuito sem dados). */
  perfilDaVolta?: () => ReturnType<typeof perfilFisico> | null;
  /**
   * O tamanho do mundo do desenho (o quadro vai de 0 a `mundo`). 1000 no
   * traçado cru; maior na escala real (pistaEmEscalaReal), em que o carro e a
   * pista têm o tamanho de verdade perto das curvas.
   */
  mundo?: number;
}

/**
 * Onde a volta começa de verdade (fração do traçado original). O traçado de
 * Mônaco (f1-circuits) começa na praça do Cassino, não na linha de chegada.
 */
export const LARGADA_DE_VERDADE: Record<string, number> = { monaco: 0.72 };

/** Os pontos do traçado, girados para começar na reta dos boxes. */
function pontosDoTracado(id: string, texto: string) {
  const xy = texto.split(' ').map((par) => {
    const [x, y] = par.split(',').map(Number);
    return [x ?? 0, y ?? 0] as const;
  });
  const fracao = LARGADA_DE_VERDADE[id];
  if (!fracao) return xy;
  const acumulado = [0];
  for (let i = 1; i <= xy.length; i += 1) {
    const [a, b] = xy[i - 1] ?? [0, 0];
    const [c, d] = xy[i % xy.length] ?? [0, 0];
    acumulado.push((acumulado[i - 1] ?? 0) + Math.hypot(c - a, d - b));
  }
  const alvo = fracao * (acumulado[xy.length] ?? 0);
  let k = 0;
  while ((acumulado[k + 1] ?? Infinity) < alvo) k += 1;
  return [...xy.slice(k + 1), ...xy.slice(0, k + 1)];
}

const AMOSTRAS = 400;
const MAIS_LENTO = 0.34;
const KMH_NA_CURVA = 80;
const KMH_NA_RETA = 330;
/** A curva mais lenta do calendário (o grampo de Mônaco) passa disso. */
const KMH_MINIMO = 40;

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

  // Inclinação (tempo → distância) em cada marco, para a curva passar suave por
  // eles: sem isso a velocidade muda em degraus a cada amostra e o carro dá
  // trancos na tela. Fritsch–Carlson: a curva nunca volta para trás.
  const inclinacoes = acumulado.map((_, i) => {
    const antes = (acumulado[i] ?? 0) - (acumulado[i - 1] ?? (acumulado[AMOSTRAS - 1] ?? 1) - 1);
    const depois = (acumulado[i + 1] ?? 1 + (acumulado[1] ?? 0)) - (acumulado[i] ?? 0);
    const a = antes > 0 ? 1 / AMOSTRAS / antes : 0;
    const b = depois > 0 ? 1 / AMOSTRAS / depois : 0;
    return a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0;
  });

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
    const h = b - a;
    if (h <= 0) return voltas + baixo / AMOSTRAS;
    const t = (parte - a) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const d = 1 / AMOSTRAS;
    const valor =
      (2 * t3 - 3 * t2 + 1) * (baixo * d) +
      (t3 - 2 * t2 + t) * h * (inclinacoes[baixo] ?? 0) +
      (-2 * t3 + 3 * t2) * (alto * d) +
      (t3 - t2) * h * (inclinacoes[alto] ?? 0);
    return voltas + Math.min(alto * d, Math.max(baixo * d, valor));
  }

  /** O perfil de velocidade (0 a 1) num ponto, sem degraus entre as amostras. */
  function perfilEm(fracao: number) {
    const x = (((fracao % 1) + 1) % 1) * AMOSTRAS;
    const i = Math.floor(x);
    const t = x - i;
    return em(velocidades, i) * (1 - t) + em(velocidades, i + 1) * t;
  }

  function velocidadeEm(fracao: number) {
    const v = perfilEm(fracao);
    return Math.round(
      KMH_NA_CURVA + ((v - MAIS_LENTO) / (1 - MAIS_LENTO)) * (KMH_NA_RETA - KMH_NA_CURVA),
    );
  }

  // Média do perfil no tempo (a distância dividida pelo tempo de percorrer).
  const mediaDoPerfil = AMOSTRAS / total;
  function velocidadeNaVolta(fracao: number, media: number, maxima?: number) {
    const perfil = perfilEm(fracao);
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

/** Distância entre os pontos da curva suave (no quadro de 1000). */
const PASSO_DA_CURVA = 2;

/**
 * A linha fechada vira uma curva Catmull-Rom centrípeta (passa por todos os
 * pontos, sem laçadas), amostrada a cada PASSO_DA_CURVA.
 */
export function suavizar(
  pontos: readonly (readonly [number, number])[],
): (readonly [number, number])[] {
  const n = pontos.length;
  if (n < 4) return [...pontos];
  const p = (i: number) => pontos[((i % n) + n) % n] ?? ([0, 0] as const);
  const saida: (readonly [number, number])[] = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    const nos = [0, 0, 0, 0];
    for (let k = 1; k < 4; k += 1) {
      const a = [p0, p1, p2, p3][k - 1] as readonly [number, number];
      const b = [p0, p1, p2, p3][k] as readonly [number, number];
      nos[k] = (nos[k - 1] ?? 0) + Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    }
    const [t0, t1, t2, t3] = nos as [number, number, number, number];
    const passos = Math.max(
      1,
      Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / PASSO_DA_CURVA),
    );
    for (let k = 0; k < passos; k += 1) {
      const t = t1 + ((t2 - t1) * k) / passos;
      const mistura = (
        a: readonly [number, number],
        b: readonly [number, number],
        ta: number,
        tb: number,
      ) =>
        [
          ((tb - t) / (tb - ta)) * a[0] + ((t - ta) / (tb - ta)) * b[0],
          ((tb - t) / (tb - ta)) * a[1] + ((t - ta) / (tb - ta)) * b[1],
        ] as const;
      const a1 = mistura(p0, p1, t0, t1);
      const a2 = mistura(p1, p2, t1, t2);
      const a3 = mistura(p2, p3, t2, t3);
      const b1 = mistura(a1, a2, t0, t2);
      const b2 = mistura(a2, a3, t1, t3);
      const [x, y] = mistura(b1, b2, t1, t2);
      // A curva lisa pode passar um tiquinho do quadro: fica dentro dele.
      saida.push([Math.min(1000, Math.max(0, x)), Math.min(1000, Math.max(0, y))] as const);
    }
  }
  return saida;
}

/** Largura normal do asfalto e o máximo (1,4×) onde cabe. */
export const LARGURA_DA_PISTA = 40;
const LARGURA_MAXIMA = 56;
/** Zebra (8) dos dois lados e uma folga: o que precisa caber entre dois trechos. */
const FOLGA_ENTRE_TRECHOS = 18;

/**
 * A maior largura que a pista aguenta sem encostar nela mesma: a menor
 * distância entre dois trechos que não são vizinhos (mais de 150 unidades de
 * pista entre eles), menos as zebras. Pistas apertadas ficam com 40.
 */
function larguraQueCabe(pontoEm: (fracao: number) => readonly [number, number], total: number) {
  const n = 600;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const [x, y] = pontoEm(i / n);
    xs[i] = x;
    ys[i] = y;
  }
  const longe = Math.ceil(150 / (total / n));
  let menor = Infinity;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + longe; j < n && j < n - longe + i; j += 1) {
      const d = Math.hypot((xs[i] ?? 0) - (xs[j] ?? 0), (ys[i] ?? 0) - (ys[j] ?? 0));
      if (d < menor) menor = d;
    }
  }
  const cabe = Math.floor(menor - FOLGA_ENTRE_TRECHOS);
  return Math.max(LARGURA_DA_PISTA, Math.min(LARGURA_MAXIMA, cabe));
}

/** O traçado da pista pronto para o replay, ou null se não houver. */
export function pistaDoCircuito(id: string): Pista | null {
  const guardada = PISTAS.get(id);
  if (guardada) return guardada;

  const texto = TRACADOS[id];
  if (!texto) return null;

  const originais = pontosDoTracado(id, texto);
  // O traçado vira uma curva suave (Catmull-Rom), com pontos a cada ~2 unidades:
  // nas quinas da linha original o carro virava de uma vez (dava um "tranco").
  const curva = suavizar(originais);
  const fechada = [...curva, curva[0] ?? ([0, 0] as const)];
  const acumulado = [0];

  for (let indice = 1; indice < fechada.length; indice += 1) {
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];
    acumulado.push((acumulado[indice - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }

  const total = acumulado.at(-1) ?? 1;

  function naCurva(fracao: number) {
    const alvo = (((fracao % 1) + 1) % 1) * total;
    let baixo = 0;
    let alto = acumulado.length - 1;
    while (alto - baixo > 1) {
      const meio = (baixo + alto) >> 1;
      if ((acumulado[meio] ?? 0) < alvo) baixo = meio;
      else alto = meio;
    }
    const indice = alto;
    const inicio = acumulado[indice - 1] ?? 0;
    const trecho = (acumulado[indice] ?? total) - inicio || 1;
    const t = (alvo - inicio) / trecho;
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  }

  // A MESMA pista do 3D: o centro liso em metros (fisica.ts), de volta para o
  // quadro de 1000. Antes o 2D usava a curva crua e o 3D a lisa.
  const circuito = circuitoDaCorrida(id);
  const metros = (circuito?.comprimento ?? 5) * 1000;
  const tracado = tracadoEmMetros(naCurva, metros, CIRCUITOS_3D[id] ?? null);
  const { N, X, Z, M } = tracado;
  const pontos: (readonly [number, number])[] = [];
  for (let i = 0; i < N; i += 1) {
    pontos.push([
      Math.min(1000, Math.max(0, (X[i] ?? 0) / M)),
      Math.min(1000, Math.max(0, (Z[i] ?? 0) / M)),
    ] as const);
  }

  function pontoEm(fracao: number) {
    // A amostra i do 3D fica na fração i/N da volta (a mesma conta do motor).
    const f = (((fracao % 1) + 1) % 1) * N;
    const i = Math.floor(f);
    const t = f - i;
    const [x0, y0] = pontos[i % N] ?? [0, 0];
    const [x1, y1] = pontos[(i + 1) % N] ?? [0, 0];
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  }

  const perfil = perfilDaPista(pontoEm);
  // A física da volta do 3D (fisica.ts): o carro do 2D anda no mesmo ritmo,
  // freia e acelera nos mesmos lugares. Calculada só quando a corrida pede.
  let fisica: ReturnType<typeof perfilFisico> | null | undefined;
  const fisicaDaVolta = () => {
    if (fisica === undefined) {
      fisica = null;
      if (circuito) {
        const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
        const { Y } = alturaDaPista(id, N, tracado.PASSO, X, Z);
        fisica = perfilFisico(
          tracado,
          circuito.tempoDaVolta,
          maximaNaVolta(circuito, media) ?? 330,
          Y,
          id,
        );
      }
    }
    return fisica;
  };

  const pista: Pista = {
    pontos,
    desenho: texto,
    pontoEm,
    largura: larguraQueCabe(pontoEm, total),
    ...perfil,
    distanciaNoTempo: (fracao) => (fisicaDaVolta() ?? perfil).distanciaNoTempo(fracao),
    velocidadeNaVolta: (fracao, media, maxima) => {
      const real = fisicaDaVolta();
      if (!real) return perfil.velocidadeNaVolta(fracao, media, maxima);
      const kmh = real.velocidadeNaVolta(fracao, media);
      return Math.round(Math.max(KMH_MINIMO, maxima ? Math.min(maxima, kmh) : kmh));
    },
    tracado,
    perfilDaVolta: fisicaDaVolta,
  };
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

/**
 * Metros por unidade do mundo na escala real: o carro do 2D (18 unidades) tem
 * os 5,6 m de um F1 e a pista (40) tem 12,4 m. Antes o traçado cabia num quadro
 * de 1000 e o carro ficava 3× (Mônaco) a 9× (Jidá) maior que a curva: girava em
 * volta do próprio meio, como brinquedo puxado por barbante.
 */
export const METROS_POR_UNIDADE = 5.6 / 18;

const REAIS = new WeakMap<Pista, Pista>();

/**
 * A mesma pista na escala real: os pontos crescem (Monza fica com ~7000 de
 * lado), o carro e a pista continuam com 18 e 40 unidades. Tudo o que é por
 * fração da volta (tempo, velocidade, DRS, traçado em metros) não muda.
 */
export function pistaEmEscalaReal(pista: Pista): Pista {
  if (pista.mundo !== undefined && pista.mundo !== 1000) return pista;
  const guardada = REAIS.get(pista);
  if (guardada) return guardada;
  const k = (pista.tracado?.M ?? 1.6) / METROS_POR_UNIDADE;
  const real: Pista = {
    ...pista,
    pontos: pista.pontos.map(([x, y]) => [x * k, y * k] as const),
    pontoEm: (fracao) => {
      const [x, y] = pista.pontoEm(fracao);
      return [x * k, y * k] as const;
    },
    largura: LARGURA_DA_PISTA,
    mundo: 1000 * k,
  };
  REAIS.set(pista, real);
  return real;
}

/** O tamanho do mundo do desenho desta pista (1000 no traçado cru). */
export const mundoDa = (pista: Pick<Pista, 'mundo'>) => pista.mundo ?? 1000;
