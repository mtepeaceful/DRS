import type { Pista } from '../../pista';
import { MEIO_CARRO } from '../../primeira-pessoa/tracado-ideal';
import { quantoFechada, saidaDasFechadas } from './curva-fechada';

/**
 * A pista em trechos de ~2,5 m, com tudo o que a física consulta a cada passo já
 * calculado: a curva, a velocidade que ela aguenta e por onde o traçado ideal passa.
 */
export interface MapaDaPista {
  N: number;
  /** Tamanho de um trecho e da volta (m). */
  passo: number;
  comprimento: number;
  /** Curva do meio da pista e da linha ideal (1/m, + = para a esquerda). */
  curvatura: Float64Array;
  curvaturaDaLinha: Float64Array;
  /** Meia largura do asfalto (m). */
  meia: Float64Array;
  /** Até onde o carro vai de lado sem sair da pista (m do meio). */
  limite: Float64Array;
  /** O mesmo, já com a mordida na zebra e sem degraus: ali o volante segura o carro aos poucos. */
  beira: Float64Array;
  /** O traçado ideal, de −1 (borda direita) a +1 (borda esquerda): por fora, no ápice, por fora. */
  idealOffset: Float64Array;
  /** O mesmo em metros do meio da pista. */
  ideal: Float64Array;
  /** A velocidade da volta de referência (m/s). */
  velocidade: Float64Array;
  /** A velocidade que a curva aguenta com o pneu novo (m/s). Na reta, infinita. */
  cornerTargetSpeed: Float64Array;
  /** O quanto o trecho é curva (0 a 1): onde o pneu manda, e não o motor. */
  emCurva: Float64Array;
  /** O quanto a curva é fechada (0 a 1), e o mesmo já valendo uns metros antes e depois dela. */
  fechada: Float64Array;
  pertoDaFechada: Float64Array;
  /** Onde a traseira pode escapar na saída da fechada (−1 a 1, + = curva para a esquerda). */
  saidaFechada: Float64Array;
  /** Quanto o carro avança na volta a cada metro andado na linha ideal. */
  avanco: Float64Array;
  topo: number;
}

/** A partir desta força de lado (g) quem segura o carro é o pneu. */
const G_DE_CURVA = 1.4;
const G_DE_RETA = 0.6;
/** No grampo (quantoFechada acima disto) a velocidade da curva vale mesmo com pouca força de lado. */
const GRAMPO = 0.3;
/** O volante já fica mais calmo a esta distância da curva fechada (m). */
const PERTO_DA_FECHADA = 50;
const METROS_ATE_SUMIR = 40;

/** Quanto do lado de lá do limite o carro morde na zebra (m), antes de não ir mais. */
const MORDE_A_ZEBRA = 0.45;
/** O raio (m) a partir do qual a curva tem zebra. */
const CURVA_COM_ZEBRA = 450;

const MAPAS = new WeakMap<Pista, MapaDaPista>();

export function mapaDaPista(pista: Pista): MapaDaPista | null {
  const pronto = MAPAS.get(pista);
  if (pronto) return pronto;
  const { tracado } = pista;
  const perfil = pista.perfilDaVolta?.();
  if (!tracado || !perfil) return null;
  const { N, PASSO, LX, LZ } = tracado;
  const novo = () => new Float64Array(N);
  const anel = (i: number) => ((i % N) + N) % N;

  const curvaturaDaLinha = novo();
  const avanco = novo();
  for (let i = 0; i < N; i += 1) {
    const rumo = (a: number, b: number) =>
      Math.atan2((LZ[anel(b)] ?? 0) - (LZ[anel(a)] ?? 0), (LX[anel(b)] ?? 0) - (LX[anel(a)] ?? 0));
    let giro = rumo(i, i + 3) - rumo(i - 3, i);
    if (giro > Math.PI) giro -= Math.PI * 2;
    if (giro < -Math.PI) giro += Math.PI * 2;
    // Entre os meios dos dois trechos há 3 passos. No plano do 3D, virar à esquerda diminui o ângulo.
    curvaturaDaLinha[i] = -giro / (3 * PASSO);
    avanco[i] = PASSO / (perfil.dl[i] || PASSO);
  }

  const meia = Float64Array.from(tracado.MEIA);
  const ideal = Float64Array.from(tracado.LINHA_LISA);
  const limite = novo();
  const idealOffset = novo();
  const velocidade = novo();
  const cornerTargetSpeed = novo();
  const emCurva = novo();
  const fechada = novo();
  const pertoDaFechada = novo();
  let topo = 0;
  for (let i = 0; i < N; i += 1) {
    const linha = ideal[i] ?? 0;
    // Na curva a linha ideal pisa na zebra; fora dela, o carro inteiro fica no asfalto.
    const livre = Math.max((meia[i] ?? 0) - MEIO_CARRO - 0.3, Math.abs(linha));
    limite[i] = livre;
    idealOffset[i] = livre > 0 ? linha / livre : 0;
    const v = (perfil.kmh[i] ?? 0) / 3.6;
    velocidade[i] = v;
    topo = Math.max(topo, v);
    const g = perfil.gLat[i] ?? 0;
    const deLado = Math.min(1, Math.max(0, (g - G_DE_RETA) / (G_DE_CURVA - G_DE_RETA)));
    // No grampo o carro vai tão devagar que faz pouca força: vale a curva, não só a força.
    const aperto = quantoFechada(curvaturaDaLinha[i] ?? 0);
    fechada[i] = aperto;
    emCurva[i] = deLado;
    cornerTargetSpeed[i] = deLado >= 1 || aperto > GRAMPO ? v : Infinity;
  }

  // Cheio até PERTO_DA_FECHADA antes e depois da curva, e some aos poucos em mais METROS_ATE_SUMIR.
  const curvaDoMeio = tracado.curvaLisa.map((k) => Math.min(1, quantoFechada(k) * 8));
  const cheio = Math.round(PERTO_DA_FECHADA / PASSO);
  const some = Math.round(METROS_ATE_SUMIR / PASSO);
  for (let i = 0; i < N; i += 1)
    for (let k = -cheio - some; k <= cheio + some; k += 1) {
      const peso = Math.min(1, (cheio + some - Math.abs(k)) / some);
      pertoDaFechada[i] = Math.max(pertoDaFechada[i] ?? 0, (curvaDoMeio[anel(i + k)] ?? 0) * peso);
    }

  // Perto da fechada, o limite não pode subir e descer num degrau: quem anda colado nele daria
  // um tranco. Vale o maior de ±20 m, alisado.
  const janela = Math.round(20 / PASSO);
  const maior = limite.map((_, i) => {
    let m = 0;
    for (let k = -janela; k <= janela; k += 1) m = Math.max(m, limite[anel(i + k)] ?? 0);
    return m;
  });
  for (let i = 0; i < N; i += 1) {
    let soma = 0;
    for (let k = -janela; k <= janela; k += 1) soma += maior[anel(i + k)] ?? 0;
    const liso = soma / (2 * janela + 1);
    const seco = limite[i] ?? 0;
    limite[i] = seco + (liso - seco) * (pertoDaFechada[i] ?? 0);
  }

  // A beira de verdade: maior de ±20 m, alisado, na pista toda. Na curva morde um pouco da zebra.
  const beira = maior.map((_, i) => {
    let soma = 0;
    for (let k = -janela; k <= janela; k += 1) {
      const j = anel(i + k);
      const naCurva = Math.min(1, Math.abs(tracado.curvaLisa[j] ?? 0) * CURVA_COM_ZEBRA);
      soma += (maior[j] ?? 0) + MORDE_A_ZEBRA * naCurva;
    }
    return soma / (2 * janela + 1);
  });

  const mapa: MapaDaPista = {
    N,
    passo: PASSO,
    comprimento: N * PASSO,
    curvatura: tracado.curvaLisa,
    curvaturaDaLinha,
    meia,
    limite,
    beira,
    idealOffset,
    ideal,
    velocidade,
    cornerTargetSpeed,
    emCurva,
    fechada,
    pertoDaFechada,
    // A linha abre a curva, mas quem diz se ela é fechada é a pista.
    saidaFechada: saidaDasFechadas(tracado.curvaLisa, PASSO),
    avanco,
    topo,
  };
  MAPAS.set(pista, mapa);
  return mapa;
}

/** O trecho em que está a distância `s` (qualquer volta). */
export function trechoDe(mapa: MapaDaPista, s: number) {
  const i = Math.floor(s / mapa.passo) % mapa.N;
  return i < 0 ? i + mapa.N : i;
}

/** O valor de uma tabela em `s`, sem degrau entre os trechos. */
export function valorEm(mapa: MapaDaPista, tabela: Float64Array, s: number) {
  const f = s / mapa.passo;
  const base = Math.floor(f);
  const i = ((base % mapa.N) + mapa.N) % mapa.N;
  const a = tabela[i] ?? 0;
  const b = tabela[i + 1 === mapa.N ? 0 : i + 1] ?? 0;
  return a + (b - a) * (f - base);
}

/** Quantos metros `b` está à frente de `a` na pista, sem contar voltas (negativo: atrás). */
export function aFrente(comprimento: number, a: number, b: number) {
  const d = (b - a) % comprimento;
  if (d > comprimento / 2) return d - comprimento;
  return d < -comprimento / 2 ? d + comprimento : d;
}
