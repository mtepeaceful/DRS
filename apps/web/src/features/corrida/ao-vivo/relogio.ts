import { OVERTAKE_NA_HORA, type VoltaDaCorrida } from '@drs/contracts';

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
}

/**
 * Antes de apagarem as luzes o relógio fica parado aqui (s): os carros
 * arrancam das vagas neste tempo e cruzam a linha no tempo da volta 0.
 */
export const ARRANQUE = 1.2;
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
    return { progresso, noTempo: volta + parte, ...extras, ...(lado ? { noGrid: lado } : {}) };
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

  for (let volta = 1; volta < voltas.length; volta += 1) {
    const inicio = tempoEm(voltas, carro, volta - 1);
    const fim = tempoEm(voltas, carro, volta);

    if (inicio === null) break;
    if (fim === null) {
      // Quebrou ou bateu nesta volta: fica parado no meio dela.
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
      const parciais = voltas[volta]?.carros[carro]?.parciais;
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
  // Um tiquinho a mais para quem chegou antes, para a ordem na tela seguir a chegada.
  const parado = Math.max(0, t - (tempoEm(voltas, carro, ultima) ?? t)) / tempoDaVolta;
  return {
    progresso: ultima + Math.min(0.001, parado * 1e-4),
    noBox: false,
    ativo: ultima === voltas.length - 1,
  };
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
  return tempos.length > 0 ? Math.min(...tempos) : 0;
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
