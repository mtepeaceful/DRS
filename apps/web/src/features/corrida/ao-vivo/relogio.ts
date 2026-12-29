import { type Deslize, OVERTAKE_NA_HORA, type VoltaDaCorrida } from '@drs/contracts';
import { CARRO_PARADO, type DeslizeNaTela, deslizeNoRelogio } from './deslize';

/**
 * As contas da tela da corrida ao vivo. O "relógio" é o tempo de corrida (s)
 * que está na tela; cada carro anda pela pista conforme os tempos de volta
 * que já chegaram do servidor.
 */

export interface PosicaoNaTela {
  /** Voltas andadas, com fração (2,5 = metade da 3ª volta). */
  progresso: number;
  /** Parado no box agora. */
  noBox: boolean;
  /** Ainda na pista (não quebrou). */
  ativo: boolean;
  /**
   * Voltas andadas pelo tempo (sem a diferença entre reta e curva), para as
   * distâncias em segundos. Sem ela, vale o `progresso`.
   */
  noTempo?: number;
  /**
   * No grid e logo depois da largada: o lado da vaga (+1 ou −1) vezes o quanto
   * o carro ainda está nela (1 parado na vaga, 0 já no traçado).
   */
  noGrid?: number;
  /**
   * Motor em tempo real: o lado na pista que o motor mandou (−1 a 1; 0 na
   * linha ideal). Sem: a tela escolhe o lado sozinha.
   */
  lado?: number;
  /**
   * Onde (fração da volta) este lado começou a valer: a curva que vem
   * depois dali diz o que é "por dentro" enquanto durar a manobra.
   */
  ladoDesde?: number;
  /** O erro de pilotagem que está acontecendo (deslize.ts). */
  deslize?: DeslizeNaTela;
  /** Quebrou ou bateu e está parado, à mostra, fora da pista. */
  parado?: boolean;
  /**
   * Depois da quadriculada: o quanto da velocidade de corrida o carro ainda
   * tem na volta de desaceleração (1 na linha, ~0,45 depois).
   */
  ritmo?: number;
  /**
   * O carro na simulação (simulacao/): com ela, o `progresso` já é o da física e o
   * lado (m, + = esquerda de quem dirige) já inclui a disputa e o erro.
   */
  naSimulacao?: { lateralOffset: number; giro: number };
}

/**
 * Antes de apagarem as luzes o relógio fica parado aqui (s): os carros
 * arrancam das vagas neste tempo e cruzam a linha no tempo da volta 0.
 */
export const ARRANQUE = 1.2;
/**
 * Só com a largada na mão (a 1ª volta ainda não chegou), os carros seguem no
 * ritmo normal da pista por até este tempo (s): ninguém para no meio da arrancada.
 */
export const FOLGA_DA_LARGADA = 8;
/** Vagas à frente da linha em que o carro já está no traçado (sai do lado da vaga). */
const FUSAO_DO_GRID = 5;
/** Mas nunca menos que isto da volta (~1,5%): sai da vaga e entra no traçado sem tranco. */
const FUSAO_MINIMA = 0.015;

/** O grid de largada na pista: a distância entre vagas (em voltas). */
export interface GridNaPista {
  vaga: number;
  /** A mesma distância em metros (o 3D pinta as vagas com ela). */
  metros: number;
}

/** Vagas que o grid tem de comportar (22 pilotos oficiais + você). */
export const VAGAS_NO_GRID = 23;
/** Vaga de verdade na F1: 8 m de um carro ao outro (lado alternado). */
const VAGA_MINIMA = 8;
/** No máximo o dobro: o 2D desenha o carro grande e precisa de um pouco mais de espaço. */
const VAGA_MAXIMA = 16;
/** Raio (m) a partir do qual o trecho já é curva: o grid fica antes dele. */
const RAIO_DA_CURVA = 150;
/** Folga (m) entre o último carro do grid e o começo da curva. */
const FOLGA_DA_CURVA = 15;

const GRIDS = new WeakMap<object, GridNaPista>();

/** A pista que o grid precisa: o traçado em metros (com a curva) ou só os pontos. */
interface PistaDoGrid {
  tracado?: { N: number; PASSO: number; curvaLisa: ArrayLike<number> } | undefined;
}

/**
 * O grid de largada desta pista. Cabe inteiro na reta antes da linha (até a
 * primeira curva com raio menor que 150 m), com 8 a 16 m entre as vagas.
 * Antes eram 30 unidades do 2D (30 a 80 m): o grid ocupava ~20% da volta e
 * começava dentro da última curva (Albert Park, Spa, Jidá...).
 */
export function gridDaPista(pista: PistaDoGrid): GridNaPista {
  let grid = GRIDS.get(pista);
  if (grid) return grid;
  const tracado = pista.tracado;
  if (tracado && tracado.N > 0) {
    const { N, PASSO, curvaLisa } = tracado;
    let k = 0;
    while (k < N && Math.abs(curvaLisa[(N - k) % N] ?? 0) <= 1 / RAIO_DA_CURVA) k += 1;
    const reta = k * PASSO;
    const metros = Math.min(
      VAGA_MAXIMA,
      Math.max(VAGA_MINIMA, (reta - FOLGA_DA_CURVA) / VAGAS_NO_GRID),
    );
    grid = { vaga: metros / (N * PASSO), metros };
  } else {
    // Sem o traçado em metros: ~12 m numa pista de 5 km.
    grid = { vaga: 0.0025, metros: 12 };
  }
  GRIDS.set(pista, grid);
  return grid;
}

/** Fração do tempo da volta → fração da distância (as retas andam mais rápido). */
export type MapaDaVolta = (fracaoDoTempo: number) => number;

const MESMO_RITMO: MapaDaVolta = (fracao) => fracao;

/** Tempo de um carro ao fim de uma volta, ou null se não há (quebrou ou ainda não chegou). */
export function tempoEm(voltas: readonly VoltaDaCorrida[], carro: number, volta: number) {
  return voltas[volta]?.carros[carro]?.tempo ?? null;
}

/** Onde o carro está no relógio `t`. */
export function posicaoNoRelogio(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  t: number,
  tempoDaVolta: number,
  mapa: MapaDaVolta = MESMO_RITMO,
  /** Com o grid, os carros esperam nas vagas e arrancam delas (sem: todos na linha). */
  grid?: GridNaPista,
): PosicaoNaTela {
  const largada = tempoEm(voltas, carro, 0) ?? 0;
  const vaga = grid ? vagaDoCarro(voltas, carro, grid.vaga) : null;
  const naPista = (volta: number, parte: number, extras: Omit<PosicaoNaTela, 'progresso'>) => {
    const progresso = volta + mapa(parte);
    const lado = vaga && volta === 0 ? ladoNoGrid(vaga, progresso, grid?.vaga ?? 0) : 0;
    const deslize = deslizeNoRelogio(voltas, carro, volta + 1, t);
    return {
      progresso,
      noTempo: volta + parte,
      ...extras,
      ...(lado ? { noGrid: lado } : {}),
      ...(extras.ladoDesde === undefined ? {} : { ladoDesde: mapa(extras.ladoDesde) }),
      ...(deslize ? { deslize: { ...deslize, onde: mapa(deslize.onde) } } : {}),
    };
  };
  if (t < largada) {
    if (!vaga) {
      return { progresso: -(largada - t) / tempoDaVolta / 20, noBox: false, ativo: true };
    }
    // Parado na vaga até o relógio passar de −ARRANQUE; depois acelera até a linha.
    const s = Math.min(1, Math.max(0, (t + ARRANQUE) / (largada + ARRANQUE)));
    const progresso = -vaga.atras * (1 - s * s);
    const lado = ladoNoGrid(vaga, progresso, grid?.vaga ?? 0);
    return { progresso, noBox: false, ativo: true, ...(lado ? { noGrid: lado } : {}) };
  }
  // A 1ª volta ainda não chegou (esperando a reação ou a rede): segue como ela seria em média.
  if (voltas.length === 1) {
    return naPista(0, Math.min(1, (t - largada) / tempoDaVolta), { noBox: false, ativo: true });
  }

  for (let volta = 1; volta < voltas.length; volta += 1) {
    const inicio = tempoEm(voltas, carro, volta - 1);
    const fim = tempoEm(voltas, carro, volta);

    if (inicio === null) break;
    if (fim === null) {
      // Quebrou ou bateu num ponto certo da volta: chega até lá, encosta e fica parado.
      const ultimo = voltas[volta]?.carros[carro]?.deslizes?.at(-1);
      if (ultimo?.tipo === 'batida' || ultimo?.tipo === 'parou') {
        const freia = ultimo.tipo === 'batida' ? 2 : 6;
        const parte = atePararEm(t - inicio, ultimo.em - inicio, ultimo.onde, freia);
        const parou = t >= ultimo.em + freia / 2;
        return naPista(volta - 1, parte, {
          noBox: false,
          ativo: !parou,
          ...(parou && t < ultimo.em + CARRO_PARADO ? { parado: true } : {}),
        });
      }
      // Corridas antigas: fica parado no meio da volta.
      const quebrou = voltas[volta]?.eventos.some(
        (evento) =>
          (evento.tipo === 'quebra' || evento.tipo === 'batida' || evento.tipo === 'furo') &&
          evento.carro === carro,
      );
      if (quebrou && t < inicio + tempoDaVolta / 2) {
        return naPista(volta - 1, (t - inicio) / tempoDaVolta, { noBox: false, ativo: true });
      }
      return quebrou
        ? { progresso: volta - 0.5, noBox: false, ativo: false }
        : { progresso: volta - 1, noBox: false, ativo: false };
    }

    if (t < fim) {
      const box = voltas[volta]?.carros[carro]?.box ?? null;
      const decorrido = t - inicio;
      if (box !== null && decorrido < box) {
        return { progresso: volta - 1, noBox: true, ativo: true };
      }
      const dados = voltas[volta]?.carros[carro];
      const marcos = dados?.marcos;
      if (marcos && marcos.length > 0) {
        const saida = inicio + (box ?? 0);
        const { parte, lado, desde } = parteNosMarcos(t, saida, marcos, fim, dados?.lados, {
          antes: box === null ? ritmoNoMarco(voltas, carro, volta - 1, 'fim') : undefined,
          depois: ritmoNoMarco(voltas, carro, volta + 1, 'comeco'),
          deslizes: dados?.deslizes,
        });
        return naPista(volta - 1, Math.min(1, Math.max(0, parte)), {
          noBox: false,
          ativo: true,
          ...(lado ? { lado, ladoDesde: desde } : {}),
        });
      }
      const parciais = dados?.parciais;
      const parte = parciais
        ? parteNosSetores(t, inicio + (box ?? 0), parciais, fim, {
            antes: box === null ? ritmoDoSetor(voltas, carro, volta - 1, 2) : undefined,
            depois: ritmoDoSetor(voltas, carro, volta + 1, 0),
            overtake: voltas[volta]?.carros[carro]?.overtake,
          })
        : (() => {
            const andando = fim - inicio - (box ?? 0);
            return andando > 0 ? (decorrido - (box ?? 0)) / andando : 1;
          })();
      return naPista(volta - 1, Math.min(1, Math.max(0, parte)), { noBox: false, ativo: true });
    }
  }

  // Chegou ao fim do que se sabe: espera ali.
  let ultima = 0;
  for (let volta = voltas.length - 1; volta >= 0; volta -= 1) {
    if (tempoEm(voltas, carro, volta) !== null) {
      ultima = volta;
      break;
    }
  }
  const chegada = tempoEm(voltas, carro, ultima) ?? t;
  const ativo = ultima === voltas.length - 1;
  if (ativo && ultima > 0 && corridaAcabou(voltas)) {
    // Depois da quadriculada: volta de desaceleração, na ordem da chegada e
    // com a distância de verdade (antes todos paravam em cima da linha).
    // Todos no ritmo do vencedor: quem errou na última volta não perde posição depois da linha.
    const vencedor = voltas[ultima]?.ordem[0] ?? carro;
    const inicio = tempoEm(voltas, vencedor, ultima - 1);
    const fim = tempoEm(voltas, vencedor, ultima);
    const ritmo =
      inicio !== null && fim !== null && fim > inicio ? 1 / (fim - inicio) : 1 / tempoDaVolta;
    const { andou, fator } = desacelerar(Math.max(0, t - chegada), ritmo);
    return {
      progresso: ultima + andou,
      noTempo: ultima + Math.max(0, t - chegada) * ritmo,
      noBox: false,
      ativo: true,
      ritmo: fator,
    };
  }
  // Um tiquinho a mais para quem chegou antes, para a ordem na tela seguir a chegada.
  const parado = Math.max(0, t - chegada) / tempoDaVolta;
  return {
    progresso: ultima + Math.min(0.001, parado * 1e-4),
    noBox: false,
    ativo,
  };
}

/** A volta de desaceleração: tira o pé em ~6 s até ~45% e segue assim. */
export const DESACELERACAO = { segundos: 6, ritmoFinal: 0.45, ateOnde: 0.9 } as const;

/**
 * A corrida acabou: a última volta que chegou é a da quadriculada (só ela
 * traz a volta mais rápida da corrida). Sem isso, quem espera a próxima volta
 * do servidor fica parado na linha (e não anda para depois voltar).
 */
export function corridaAcabou(voltas: readonly VoltaDaCorrida[]) {
  return voltas.at(-1)?.eventos.some((evento) => evento.tipo === 'volta-mais-rapida') ?? false;
}

/** Quanto anda (em voltas) e a fração da velocidade, `s` segundos depois da linha. */
export function desacelerar(s: number, ritmo: number) {
  const { segundos, ritmoFinal, ateOnde } = DESACELERACAO;
  const x = Math.min(1, s / segundos);
  // A velocidade cai suave de 1 até ritmoFinal (derivada contínua no começo).
  const fator = 1 - (1 - ritmoFinal) * x * x * (3 - 2 * x);
  // Integral do fator: até `segundos` ela é feita em passos; depois é linear.
  const integral = (u: number) =>
    u - (1 - ritmoFinal) * (u ** 3 / segundos ** 2 - u ** 4 / (2 * segundos ** 3));
  const andou = s <= segundos ? integral(s) : integral(segundos) + (s - segundos) * ritmoFinal;
  return { andou: Math.min(ateOnde, andou * ritmo), fator: andou * ritmo >= ateOnde ? 0 : fator };
}

/** A vaga do carro no grid: a distância até a linha e o lado. */
function vagaDoCarro(voltas: readonly VoltaDaCorrida[], carro: number, distancia: number) {
  const posicao = Math.max(0, voltas[0]?.ordem.indexOf(carro) ?? 0);
  // Meia vaga atrás da linha para o pole; as outras alternando esquerda e direita.
  const atras = (posicao + 0.5) * distancia;
  return {
    atras,
    lado: posicao % 2 === 0 ? 1 : -1,
  };
}

/** O lado da vaga, sumindo devagar até o carro entrar no traçado depois da linha. */
function ladoNoGrid(vaga: { atras: number; lado: number }, progresso: number, distancia: number) {
  const caminho = vaga.atras + Math.max(FUSAO_DO_GRID * distancia, FUSAO_MINIMA);
  const andou = caminho > 0 ? (progresso + vaga.atras) / caminho : 1;
  const x = Math.min(1, Math.max(0, andou));
  const resta = 1 - x * x * (3 - 2 * x);
  return resta > 0.001 ? vaga.lado * resta : 0;
}

/**
 * Motor realista: a volta tem 3 setores de mesmo tempo nominal e o motor
 * manda o tempo de corrida ao fim do 1º e do 2º. O carro anda cada setor no
 * seu tempo, então quem passa no meio da volta aparece passando ali.
 */
export function parteNosSetores(
  t: number,
  saida: number,
  parciais: readonly number[],
  fim: number,
  /**
   * Ritmo (fração da volta por segundo) logo antes da saída e logo depois do
   * fim, e o Overtake de 11 s ligado (de quando até quando).
   */
  vizinhos: {
    antes?: number | undefined;
    depois?: number | undefined;
    overtake?: readonly number[] | undefined;
  } = {},
) {
  // Overtake de 11 s: o tempo ligado conta como se andasse mais (o carro
  // acelera ali, e não no setor inteiro), então nada pula quando ele liga.
  const ligado = vizinhos.overtake;
  const ganho = OVERTAKE_NA_HORA.ganhoPorSegundo;
  const nominal = (x: number) =>
    ligado
      ? x + ganho * Math.max(0, Math.min(x, ligado[1] ?? x) - Math.max(saida, ligado[0] ?? x))
      : x;
  const agora = nominal(t);
  const marcos = [
    saida,
    nominal(parciais[0] ?? saida),
    nominal(parciais[1] ?? fim),
    nominal(fim),
  ] as const;
  // Ritmo médio em cada setor (um terço da volta em cada).
  const ritmos = [0, 1, 2].map((setor) => {
    const duracao = (marcos[setor + 1] as number) - (marcos[setor] as number);
    return duracao > 0 ? 1 / 3 / duracao : 0;
  });
  // O ritmo em cada marco: a média harmônica dos dois lados (Fritsch–Carlson),
  // para o carro não mudar de velocidade de uma vez na troca de setor nem de volta.
  const junta = (a: number, b: number) => (a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0);
  const [r0, r1, r2] = ritmos as [number, number, number];
  const nos = [
    vizinhos.antes !== undefined ? junta(vizinhos.antes, r0) : r0,
    junta(r0, r1),
    junta(r1, r2),
    vizinhos.depois !== undefined ? junta(r2, vizinhos.depois) : r2,
  ];
  for (let setor = 0; setor < 3; setor += 1) {
    const de = marcos[setor] as number;
    const ate = marcos[setor + 1] as number;
    if (agora < ate || setor === 2) {
      const h = ate - de;
      if (h <= 0) return (setor + 1) / 3;
      const x = Math.min(1, Math.max(0, (agora - de) / h));
      const x2 = x * x;
      const x3 = x2 * x;
      const valor =
        (2 * x3 - 3 * x2 + 1) * (setor / 3) +
        (x3 - 2 * x2 + x) * h * (nos[setor] ?? 0) +
        (-2 * x3 + 3 * x2) * ((setor + 1) / 3) +
        (x3 - x2) * h * (nos[setor + 1] ?? 0);
      return Math.min((setor + 1) / 3, Math.max(setor / 3, valor));
    }
  }
  return 1;
}

/**
 * Motor em tempo real: a volta tem 24 marcos (o tempo de corrida em cada
 * 1/24 da volta) e o lado do carro em cada um. O carro anda entre os marcos
 * numa curva suave (sem trocar de velocidade de uma vez), então quem passa
 * aparece passando no lugar e na hora em que o motor decidiu.
 */
export function parteNosMarcos(
  t: number,
  saida: number,
  marcos: readonly number[],
  fim: number,
  lados: readonly number[] | undefined,
  vizinhos: {
    antes?: number | undefined;
    depois?: number | undefined;
    /** Os erros da volta: o carro quase para no lugar, e não na volta toda. */
    deslizes?: readonly Deslize[] | undefined;
  } = {},
) {
  const { tempos, partes } = nosDaVolta(saida, marcos, fim, vizinhos.deslizes);
  const n = tempos.length - 1;
  const ritmo = (k: number) => {
    const duracao = (tempos[k + 1] as number) - (tempos[k] as number);
    return duracao > 0 ? ((partes[k + 1] as number) - (partes[k] as number)) / duracao : 0;
  };
  const junta = (a: number, b: number) => (a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0);
  // Acha o trecho do relógio (busca binária).
  let k = 0;
  let hi = n - 1;
  while (k < hi) {
    const meio = (k + hi) >> 1;
    if (t < (tempos[meio + 1] as number)) hi = meio;
    else k = meio + 1;
  }
  const de = tempos[k] as number;
  const ate = tempos[k + 1] as number;
  const pa = partes[k] as number;
  const pb = partes[k + 1] as number;
  const h = ate - de;
  const ritmoAqui = ritmo(k);
  const noComeco =
    k === 0
      ? vizinhos.antes !== undefined
        ? junta(vizinhos.antes, ritmoAqui)
        : ritmoAqui
      : junta(ritmo(k - 1), ritmoAqui);
  const noFim =
    k === n - 1
      ? vizinhos.depois !== undefined
        ? junta(ritmoAqui, vizinhos.depois)
        : ritmoAqui
      : junta(ritmoAqui, ritmo(k + 1));
  const x = h > 0 ? Math.min(1, Math.max(0, (t - de) / h)) : 1;
  const x2 = x * x;
  const x3 = x2 * x;
  const valor =
    (2 * x3 - 3 * x2 + 1) * pa +
    (x3 - 2 * x2 + x) * h * noComeco +
    (-2 * x3 + 3 * x2) * pb +
    (x3 - x2) * h * noFim;
  const parte = Math.min(pb, Math.max(pa, valor));
  return { parte, ...ladoNaVolta(parte, lados) };
}

interface NosDaVolta {
  tempos: readonly number[];
  partes: readonly number[];
}
interface NosGuardados {
  saida: number;
  fim: number;
  marcos: number;
  deslizes: readonly Deslize[] | undefined;
  erros: number;
  nos: NosDaVolta;
}
/**
 * Os nós de cada volta, prontos: a tela pergunta umas cinco vezes por carro a cada quadro e a
 * volta que já chegou não muda. Montar tudo de novo era mais da metade do lixo do laço.
 */
const NOS_GUARDADOS = new WeakMap<readonly number[], NosGuardados>();
function nosDaVolta(
  saida: number,
  marcos: readonly number[],
  fim: number,
  deslizes: readonly Deslize[] | undefined,
): NosDaVolta {
  const pronto = NOS_GUARDADOS.get(marcos);
  const erros = deslizes?.length ?? 0;
  if (
    pronto &&
    pronto.saida === saida &&
    pronto.fim === fim &&
    pronto.marcos === marcos.length &&
    pronto.deslizes === deslizes &&
    pronto.erros === erros
  )
    return pronto.nos;
  const nos = montarNos(saida, marcos, fim, deslizes);
  NOS_GUARDADOS.set(marcos, { saida, fim, marcos: marcos.length, deslizes, erros, nos });
  return nos;
}

/** Os marcos da volta e, no meio deles, o começo e o fim de cada erro. */
function montarNos(
  saida: number,
  marcos: readonly number[],
  fim: number,
  deslizes: readonly Deslize[] | undefined,
): NosDaVolta {
  const K = marcos.length + 1;
  const nos = [saida, ...marcos, fim].map((tempo, k) => [tempo, k / K] as const);
  for (const d of deslizes ?? []) nos.push([d.em, d.onde], [d.ate, d.fim]);
  if (deslizes?.length) nos.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const tempos: number[] = [];
  const partes: number[] = [];
  for (const [tempo, parte] of nos) {
    // Fora de ordem ou colado demais (arredondamento): fica com o que já tem.
    const antes = tempos.at(-1);
    const parteAntes = partes.at(-1) ?? 0;
    if (antes !== undefined && (tempo < antes + 0.02 || parte <= parteAntes) && parte < 1) continue;
    tempos.push(tempo);
    partes.push(parte);
  }
  return { tempos, partes };
}

/** O lado neste ponto da volta e onde ele começou a valer (mesmo sinal, sem voltar ao meio). */
function ladoNaVolta(parte: number, lados: readonly number[] | undefined) {
  const L = (lados?.length ?? 0) - 1;
  if (!lados || L < 1) return { lado: 0, desde: 0 };
  const f = Math.min(L - 1e-6, Math.max(0, parte * L));
  const k = Math.floor(f);
  const x = f - k;
  const a = lados[k] as number;
  const b = lados[k + 1] as number;
  const lado = a + (b - a) * x * x * (3 - 2 * x);
  if (!lado) return { lado: 0, desde: 0 };
  let j = (a || b) * lado > 0 && a ? k : k + 1;
  while (j > 0 && (lados[j - 1] as number) * lado > 0) j -= 1;
  return { lado, desde: Math.max(0, j - 1) / L };
}

/**
 * Quem abandona: anda no ritmo dele, freia (desaceleração constante, `freia` s) e
 * para exatamente em `onde`. Devolve a fração da volta andada `t` s depois da linha.
 */
export function atePararEm(t: number, em: number, onde: number, freia: number) {
  const f = Math.min(freia, Math.max(0.1, em));
  const v = onde / Math.max(0.1, em);
  const comeca = em - f / 2;
  if (t <= comeca) return Math.max(0, t * v);
  const u = Math.min(f, t - comeca);
  return Math.min(onde, comeca * v + v * u - (v * u * u) / (2 * f));
}

/** O ritmo (fração da volta por segundo) no começo ou no fim de uma volta com marcos. */
function ritmoNoMarco(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  onde: 'comeco' | 'fim',
) {
  const inicio = tempoEm(voltas, carro, volta - 1);
  const fim = tempoEm(voltas, carro, volta);
  const dados = voltas[volta]?.carros[carro];
  const marcos = dados?.marcos;
  if (inicio === null || fim === null || !marcos || (dados?.box ?? null) !== null) {
    return undefined;
  }
  const n = marcos.length + 1;
  const de = onde === 'comeco' ? inicio : (marcos.at(-1) ?? inicio);
  const ate = onde === 'comeco' ? (marcos[0] ?? fim) : fim;
  return ate > de ? 1 / n / (ate - de) : undefined;
}

/** O ritmo médio (fração da volta por segundo) de um setor de uma volta, se der para saber. */
function ritmoDoSetor(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  setor: 0 | 2,
) {
  const inicio = tempoEm(voltas, carro, volta - 1);
  const fim = tempoEm(voltas, carro, volta);
  const dados = voltas[volta]?.carros[carro];
  const parciais = dados?.parciais;
  if (inicio === null || fim === null || !parciais || (dados?.box ?? null) !== null)
    return undefined;
  const de = setor === 0 ? inicio : (parciais[1] ?? fim);
  const ate = setor === 0 ? (parciais[0] ?? fim) : fim;
  return ate > de ? 1 / 3 / (ate - de) : undefined;
}

export function limiteDoRelogio(voltas: readonly VoltaDaCorrida[]) {
  const ultima = voltas.at(-1);
  if (!ultima) return 0;
  const tempos = ultima.carros
    .map((carro) => carro.tempo)
    .filter((tempo): tempo is number => tempo !== null);
  const limite = tempos.length > 0 ? Math.min(...tempos) : 0;
  return voltas.length === 1 ? limite + FOLGA_DA_LARGADA : limite;
}

/** O fim da corrida: quando o último carro na pista cruza a linha. */
export function fimDoRelogio(voltas: readonly VoltaDaCorrida[]) {
  const ultima = voltas.at(-1);
  const tempos = (ultima?.carros ?? [])
    .map((carro) => carro.tempo)
    .filter((tempo): tempo is number => tempo !== null);
  return tempos.length > 0 ? Math.max(...tempos) : 0;
}

/** A ordem na tela: quem andou mais na frente; quem quebrou no fim. */
export function ordemNaTela(posicoes: readonly PosicaoNaTela[]) {
  return posicoes
    .map((posicao, indice) => ({ indice, ...posicao }))
    .sort(
      (a, b) =>
        Number(b.ativo) - Number(a.ativo) || b.progresso - a.progresso || a.indice - b.indice,
    )
    .map(({ indice }) => indice);
}

/**
 * A diferença para o líder na tela, em segundos: a distância na pista vezes o
 * tempo de uma volta (na chegada, a diferença real). Segue a ordem na tela.
 */
export function diferencaParaOLider(
  voltas: readonly VoltaDaCorrida[],
  posicoes: readonly PosicaoNaTela[],
  carro: number,
  lider: number,
  tempoDaVolta: number,
  total: number,
) {
  const meu = posicoes[carro]?.noTempo ?? posicoes[carro]?.progresso;
  const dele = posicoes[lider]?.noTempo ?? posicoes[lider]?.progresso;
  if (meu === undefined || dele === undefined) return null;

  // Os dois já cruzaram a chegada: vale a diferença de verdade.
  if (meu >= total && dele >= total) {
    const chegada = tempoEm(voltas, carro, total);
    const doLider = tempoEm(voltas, lider, total);
    if (chegada !== null && doLider !== null) return Math.max(0, chegada - doLider);
  }
  return Math.max(0, dele - meu) * tempoDaVolta;
}

/** A distância do carro para o da frente na última volta conhecida (para o boost). */
export function distanciaAteAFrente(voltas: readonly VoltaDaCorrida[], carro: number) {
  const ultima = voltas.at(-1);
  if (!ultima) return null;
  const posicao = ultima.ordem.indexOf(carro);
  const meu = ultima.carros[carro]?.tempo ?? null;
  const frente =
    posicao > 0 ? (ultima.carros[ultima.ordem[posicao - 1] ?? -1]?.tempo ?? null) : null;
  return meu === null || frente === null ? null : meu - frente;
}

/**
 * O pneu do carro no ponto da corrida que está na tela. As voltas chegam do
 * servidor antes de a tela mostrá-las, então a última volta conhecida já traz
 * o pneu novo de um box que o carro ainda nem fez: o composto só troca depois
 * da parada, e o desgaste anda junto com o carro na volta.
 */
export function pneuNaTela(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  posicao: PosicaoNaTela | undefined,
) {
  const ultima = voltas.length - 1;
  if (ultima < 0) return null;
  const progresso = Math.max(0, posicao?.progresso ?? 0);
  const volta = Math.min(ultima, Math.floor(progresso) + 1);
  const antes = voltas[volta - 1]?.carros[carro] ?? voltas[0]?.carros[carro];
  const agora = voltas[volta]?.carros[carro];
  if (!antes) return null;
  if (!agora || volta < 1 || !posicao?.ativo) {
    const fim = agora ?? antes;
    return { composto: fim.composto, desgaste: fim.desgaste };
  }
  const parte = Math.min(1, Math.max(0, progresso - (volta - 1)));

  if (agora.box !== null) {
    // Ainda chegando ou parado no box: o pneu velho continua.
    if (posicao.noBox || parte === 0) {
      return { composto: antes.composto, desgaste: antes.desgaste };
    }
    return { composto: agora.composto, desgaste: Math.round(agora.desgaste * parte) };
  }
  return {
    composto: agora.composto,
    desgaste: Math.round(antes.desgaste + (agora.desgaste - antes.desgaste) * parte),
  };
}

/**
 * Quantas vezes o relógio da tela anda mais rápido que o da pista, além da
 * velocidade escolhida: 1 (o tempo real). A chave drs:ritmo-da-tela muda isso
 * para testar sem esperar a volta inteira.
 */
export function ritmoDaTela() {
  try {
    const valor = Number(localStorage.getItem('drs:ritmo-da-tela'));
    return Number.isFinite(valor) && valor > 0 ? valor : 1;
  } catch {
    return 1;
  }
}
