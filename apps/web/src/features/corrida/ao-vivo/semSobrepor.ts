import { VEICULO_PADRAO, VEICULOS } from '@drs/contracts';
import { medidas2d, type Porte } from './veiculo2d';

/**
 * Carros sem se sobrepor na tela da corrida.
 *
 * A posição de cada carro vem só do tempo dele: numa curva lenta dois carros a
 * 0,1 s um do outro ficam a menos de um carro de distância e se desenham um
 * dentro do outro. Aqui, só no desenho (o resultado da corrida não muda):
 * 1. quem chega perto de outro escolhe uma faixa livre (lado a lado, com folga);
 * 2. o lado anda com mola (sem teletransporte);
 * 3. se mesmo assim não cabe, o carro fica um pouco para trás, em fila.
 *
 * Tudo em unidades do mundo (a pista tem 40 ou mais de largura).
 */

/** O porte de um F1, o de quem não diz qual é. */
const PORTE_DO_F1 = medidas2d(VEICULOS[VEICULO_PADRAO]).porte;
/** Centro a centro em fila: o carro maior (o seu) tem ~22,3 de comprimento. */
export const COMPRIMENTO_NA_FILA = PORTE_DO_F1.comprimento;
/** Largura do carro maior visto de cima (~22,3 × 0,374). */
export const LARGURA_DO_CARRO = PORTE_DO_F1.largura;
/** Folga entre dois carros lado a lado. */
const FOLGA_DE_LADO = 2;
/** Lado a lado: largura do carro + a folga entre eles. */
export const LADO_A_LADO = LARGURA_DO_CARRO + FOLGA_DE_LADO;
/** Até onde (atrás de outro) o carro já procura uma faixa livre, em comprimentos dele. */
const OLHAR = 40 / 23;
/** Peso de uma faixa ocupada (comparado com sair da linha ideal). */
const OCUPADA = 60;
/** Tempo da mola do lado (s): ~0,9 s para trocar de faixa, como no 3D (sem "arrastar" o carro). */
const MOLA_DO_LADO = 0.3;
/** Velocidade máxima de lado (mundo/s de corrida): uma faixa (3,2 m) em ~1,3 s, nunca um pulo. */
const LADO_POR_SEGUNDO = 8;
/** Depois de trocar de faixa, segura a escolha por este tempo (s): sem zigue-zague. */
const SEGURA_A_FAIXA = 1;
/** Tempo para desfazer o "ficar para trás" (s). */
const MOLA_DE_TRAS = 0.8;
/**
 * O quanto o "ficar para trás" pode crescer por segundo (mundo/s): o carro
 * freia atrás do outro, nunca é jogado um carro inteiro para trás de uma vez.
 */
const RECUO_POR_SEGUNDO = 90;
/** Um engasgo da tela maior que isto (s) conta só até aqui nas molas (sem pulo). */
const ENGASGO_MAXIMO = 0.5;
/** O tanto (mundo) que o recuo pode crescer de uma vez, a cada quadro (1/23 do carro). */
const RECUO_LIVRE = 1;

export interface CarroParaArrumar {
  indice: number;
  /** Voltas andadas, com fração. */
  progresso: number;
  /** Onde a linha ideal passa (lado, a partir do meio da pista) neste ponto. */
  ideal: number;
  /** O menor e o maior lado possível aqui (curva fechada: menos espaço por dentro). */
  limites?: readonly [number, number];
  /**
   * Quanto a volta encolhe neste lado (linhaIdeal.encolheNoLado): por dentro de
   * uma curva fechada a mesma distância na linha ideal é menor na tela.
   */
  encolhe?: (lado: number) => number;
  /**
   * Os limites e o encolher onde o carro aparece de fato, `recuo` (mundo) atrás
   * do tempo dele: com fila longa, o lugar do desenho é outro trecho da curva.
   */
  atras?: (recuo: number) => {
    limites: readonly [number, number];
    encolhe: (lado: number) => number;
  };
}

/** Algo parado na pista que os carros respeitam (o safety car). */
export interface ObstaculoNaPista {
  progresso: number;
  lado: number;
}

export interface CarroArrumado {
  /** Lado do carro a partir do meio da pista (no mundo). */
  lado: number;
  /** Quanto ele fica para trás do tempo dele (em voltas). */
  recuo: number;
}

interface Lembranca {
  alvo: number;
  /** Segundos desde a última troca de faixa. */
  desde: number;
  atual: number;
  /** O lado no quadro anterior (para desfazer um passo que fecharia alguém). */
  anterior: number;
  recuo: number;
}

/** O que fica de um quadro para o outro (a mola precisa do lado anterior). */
export interface EstadoDosLados {
  carros: Map<number, Lembranca>;
  quando?: number;
}

export function novoEstadoDosLados(): EstadoDosLados {
  return { carros: new Map() };
}

interface Item {
  indice: number;
  s: number;
  ideal: number;
  fixo?: number;
  u: number;
  limites?: readonly [number, number] | undefined;
  encolhe?: ((lado: number) => number) | undefined;
  atras?: CarroParaArrumar['atras'];
}

/** A fila precisa de mais espaço onde o caminho encolhe (por dentro da curva). */
const naCurva = (item: { encolhe?: ((lado: number) => number) | undefined }, lado: number) =>
  item.encolhe ? Math.max(0.4, Math.min(1, item.encolhe(lado))) : 1;

const voltaDe = (p: number) => ((p % 1) + 1) % 1;

/**
 * Arruma os carros na pista para o desenho deste quadro.
 * @param volta comprimento da volta no mundo
 * @param largura largura do asfalto
 * @param agora relógio da corrida (ms: em 8× anda 8 vezes mais); `undefined` = sem mola (pula direto)
 */
export function arrumarCarros(
  carros: readonly CarroParaArrumar[],
  opcoes: {
    volta: number;
    largura: number;
    /** O espaço de cada carro (veiculo2d.ts); sem ele, o de um F1. */
    porte?: Porte;
    estado: EstadoDosLados;
    agora?: number | undefined;
    parado?: boolean | undefined;
    obstaculos?: readonly ObstaculoNaPista[];
  },
): Map<number, CarroArrumado> {
  const { volta, estado } = opcoes;
  const { comprimento: naFila, largura: larguraDoCarro } = opcoes.porte ?? PORTE_DO_F1;
  const ladoALado = larguraDoCarro + FOLGA_DE_LADO;
  const olhar = OLHAR * naFila;
  /** Quanto o de trás tem de ficar atrás, pela distância de lado entre os dois. */
  const filaPeloLado = (distancia: number) => {
    const t = (ladoALado - distancia) / (ladoALado - larguraDoCarro);
    return naFila * Math.max(0, Math.min(1, t));
  };
  const limite = Math.max(0, opcoes.largura / 2 - larguraDoCarro / 2 - 0.8);
  const prender = (lado: number, item?: Item) => {
    const [menor, maior] = item?.limites ?? [-limite, limite];
    return Math.max(Math.max(-limite, menor), Math.min(Math.min(limite, maior), lado));
  };

  // dt da mola: parado não anda; pulo grande no tempo (voltar, F5) assenta direto.
  let dt = 0;
  let pular = opcoes.agora === undefined || estado.quando === undefined;
  if (!pular && opcoes.agora !== undefined && estado.quando !== undefined) {
    dt = opcoes.parado ? 0 : (opcoes.agora - estado.quando) / 1000;
    // Voltar no tempo ou pular muito (F5, arrastar o replay): assenta direto. Um
    // engasgo da tela (outra aba, carregando o 3D) só anda um pouco, sem pulo.
    if (dt < 0 || dt > 5) pular = true;
    else dt = Math.min(dt, ENGASGO_MAXIMO);
  }
  if (opcoes.agora !== undefined) estado.quando = opcoes.agora;
  const mola = (tempo: number) => (pular ? 1 : 1 - Math.exp(-dt / tempo));

  const itens: Item[] = carros.map((c) => ({
    indice: c.indice,
    s: voltaDe(c.progresso) * volta,
    ideal: c.ideal,
    u: 0,
    limites: c.limites,
    encolhe: c.encolhe,
    atras: c.atras,
  }));
  for (const o of opcoes.obstaculos ?? []) {
    itens.push({ indice: -1, s: voltaDe(o.progresso) * volta, ideal: o.lado, fixo: o.lado, u: 0 });
  }
  const resultado = new Map<number, CarroArrumado>();
  if (!itens.length) {
    estado.carros.clear();
    return resultado;
  }

  // Começa logo atrás do maior buraco da volta: assim ninguém tem carro "à frente"
  // do outro lado da linha de chegada sem ser visto.
  itens.sort((a, b) => b.s - a.s);
  let inicio = 0;
  let maiorBuraco = -1;
  for (let k = 0; k < itens.length; k += 1) {
    const frente = k === 0 ? (itens.at(-1)?.s ?? 0) + volta : (itens[k - 1]?.s ?? 0);
    const buraco = frente - (itens[k]?.s ?? 0);
    if (buraco > maiorBuraco) {
      maiorBuraco = buraco;
      inicio = k;
    }
  }
  const s0 = itens[inicio]?.s ?? 0;
  for (const item of itens) item.u = (((s0 - item.s) % volta) + volta) % volta;
  // A ordem é a da tela (com o recuo do quadro anterior): quem estava atrás na
  // fila continua atrás até ter faixa livre. Pela ordem do tempo, uma
  // ultrapassagem colada trocava os dois de lugar num pulo.
  const ordem = (item: Item) =>
    item.u + (item.fixo === undefined ? (estado.carros.get(item.indice)?.recuo ?? 0) : 0);
  itens.sort((a, b) => ordem(a) - ordem(b));

  // 1) Faixas: cada carro, da frente para trás, escolhe onde ficar.
  const alvos: { u: number; lado: number }[] = [];
  const vistos = new Set<number>();
  for (const [posicao, item] of itens.entries()) {
    if (item.fixo !== undefined) {
      alvos.push({ u: ordem(item), lado: item.fixo });
      continue;
    }
    vistos.add(item.indice);
    const antes = estado.carros.get(item.indice);
    if (item.atras && antes?.recuo) {
      const la = item.atras(antes.recuo);
      item.limites = la.limites;
      item.encolhe = la.encolhe;
    }
    const desvioAntes = antes ? antes.alvo - item.ideal : 0;
    let melhor = prender(item.ideal, item);
    let menor = Infinity;
    const tentados: number[] = [];
    for (const k of [0, -1, 1, -2, 2]) {
      const lado = prender(item.ideal + k * ladoALado, item);
      if (tentados.some((t) => Math.abs(t - lado) < 0.5)) continue;
      tentados.push(lado);
      const apego = antes && antes.desde < SEGURA_A_FAIXA ? 2.5 : 0.6;
      let custo = Math.abs(lado - item.ideal) + apego * Math.abs(lado - item.ideal - desvioAntes);
      for (const a of alvos) {
        const du = Math.max(0, ordem(item) - a.u);
        if (du >= olhar || Math.abs(lado - a.lado) >= ladoALado) continue;
        custo += OCUPADA * (1 - du / olhar) + (du < naFila ? OCUPADA : 0);
      }
      // Não fecha quem está do lado (ou logo atrás, colado): a faixa dele é dele.
      for (let k = posicao + 1; k < itens.length; k += 1) {
        const b = itens[k];
        if (!b || ordem(b) - ordem(item) >= naFila) break;
        const outro = b.fixo === undefined ? estado.carros.get(b.indice) : undefined;
        if (outro && Math.abs(lado - outro.atual) < ladoALado) custo += 2 * OCUPADA;
      }
      if (custo < menor) {
        menor = custo;
        melhor = lado;
      }
    }
    alvos.push({ u: ordem(item), lado: melhor });
    let atual = melhor;
    if (antes && !pular) {
      const passo = (melhor - antes.atual) * mola(MOLA_DO_LADO);
      const maximo = LADO_POR_SEGUNDO * dt;
      atual = antes.atual + Math.max(-maximo, Math.min(maximo, passo));
    }
    const trocou = !antes || Math.abs(melhor - item.ideal - desvioAntes) > 2;
    estado.carros.set(item.indice, {
      alvo: melhor,
      desde: trocou ? 0 : antes.desde + dt,
      atual: prender(atual, item),
      anterior: antes ? antes.atual : prender(atual, item),
      recuo: antes?.recuo ?? 0,
    });
  }
  for (const indice of estado.carros.keys()) if (!vistos.has(indice)) estado.carros.delete(indice);

  // 2) Fila: com o lado de agora (o da mola), quem não cabe fica para trás.
  const postos: { u: number; lado: number }[] = [];
  for (const [indiceNaOrdem, item] of itens.entries()) {
    if (item.fixo !== undefined) {
      postos.push({ u: item.u, lado: item.fixo });
      continue;
    }
    const lembranca = estado.carros.get(item.indice);
    if (!lembranca) continue;
    const filaCom = (lado: number) => {
      let u = item.u;
      const fator = naCurva(item, lado);
      for (const p of postos) {
        u = Math.max(u, p.u + filaPeloLado(Math.abs(lado - p.lado)) / fator);
      }
      return u;
    };
    // Quanto este lado empurraria para trás quem vem logo atrás (pelo quadro anterior).
    const empurra = (lado: number, u: number) => {
      let pior = 0;
      for (let k = indiceNaOrdem + 1; k < itens.length; k += 1) {
        const b = itens[k];
        const outro = b && b.fixo === undefined ? estado.carros.get(b.indice) : undefined;
        if (!b || !outro) continue;
        const folga = ordem(b) - u;
        if (folga > naFila) break;
        pior = Math.max(
          pior,
          filaPeloLado(Math.abs(lado - outro.anterior)) / naCurva(b, outro.anterior) - folga,
        );
      }
      return pior;
    };
    let u = filaCom(lembranca.atual);
    if (lembranca.atual !== lembranca.anterior) {
      // O passo de lado só vale se não dá tranco: nem neste carro (ficar para trás
      // de repente) nem em quem vem atrás. Senão espera, com o lado de antes.
      const uAntes = filaCom(lembranca.anterior);
      const tranco = u - item.u > lembranca.recuo + 0.5 && u > uAntes + 0.5;
      if (tranco || empurra(lembranca.atual, u) > empurra(lembranca.anterior, uAntes) + 0.5) {
        // O lado de antes, mas dentro do asfalto daqui: o desenho prende o carro nos
        // limites, então a fila tem de contar com o lado preso (senão eles se encostam).
        lembranca.atual = prender(lembranca.anterior, item);
        u = filaCom(lembranca.atual);
      }
    }
    // Para trás freando (nunca um carro inteiro de uma vez); de volta ao lugar devagar.
    const quer = u - item.u;
    // (Um tiquinho a mais por quadro, invisível, para não encostar de leve.)
    const freando = pular
      ? quer
      : Math.min(quer, lembranca.recuo + RECUO_POR_SEGUNDO * dt + RECUO_LIVRE);
    let recuo = Math.max(freando, lembranca.recuo * (1 - mola(MOLA_DE_TRAS)));
    // O desenho prende o carro nos limites do lugar onde ele aparece (com o recuo):
    // a fila conta com esse lado preso, senão dois carros caem no mesmo ponto.
    for (let vez = 0; vez < 3 && item.atras; vez += 1) {
      const la = item.atras(recuo);
      item.limites = la.limites;
      item.encolhe = la.encolhe;
      const preso = prender(lembranca.atual, item);
      if (Math.abs(preso - lembranca.atual) < 0.25) break;
      lembranca.atual = preso;
      recuo = Math.max(recuo, filaCom(preso) - item.u);
    }
    lembranca.recuo = recuo;
    postos.push({ u: item.u + recuo, lado: lembranca.atual });
    resultado.set(item.indice, { lado: lembranca.atual, recuo: recuo / volta });
  }
  return resultado;
}
