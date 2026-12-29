// 1ª pessoa: O que vem da URL, a pista, o traçado em metros, o relevo e a largura.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { circuitoDaProva, velocidadeMedia } from '@drs/contracts';
import { tracadoEmMetros, perfilFisico } from './fisica';
import { alturaDaPista, campoDeAltura } from './relevo';
import { pistaDoCircuito, maximaNaVolta } from '../pista';
import { CENARIOS } from '../ao-vivo/cenario';
import { type VoltaDaCorrida } from '@drs/contracts';
import { lerPonte } from './ponte';
import { ehNivel, escolhaDaCorrida, type NivelDaCorrida } from './nivel-da-corrida';
import { CIRCUITOS_3D, escapeDeAsfaltoEm, larguraPorAmostra } from './circuitos3d';

// A corrida em 1ª pessoa (página própria: primeira-pessoa.html).
// Lê o mesmo traçado (pista.ts), o mesmo cenário (cenario.ts) e os mesmos
// carros .glb do site. Com ?de=corrida abre a corrida que estava na tela do 2D
// (fotoDaCorrida.ts); sem isso, monta uma corrida com pista, equipe e semente da URL.

export const q = new URLSearchParams(location.search);
// Dentro da tela da corrida (iframe): o 3D lê o relógio e as voltas do 2D a cada quadro.
export const DA_TELA = q.get('de') === 'tela' ? lerPonte() : null;
export const FOTO = DA_TELA
  ? {
      corrida: DA_TELA.corrida,
      voltas: DA_TELA.voltas() as VoltaDaCorrida[],
      voce: DA_TELA.voce,
      relogio: DA_TELA.relogio(),
    }
  : null;
if (DA_TELA) document.body.classList.add('na-tela');
export const ID = FOTO?.corrida.circuito ?? q.get('pista') ?? 'monza';
/** Índice do seu carro na corrida (0 na corrida montada aqui). */
export const VOCE = FOTO?.voce ?? 0;
export const INGLES = q.get('lang') === 'en';
// O nível de gráfico (qualidade.ts): na tela da corrida vale a escolha feita no próprio 3D;
// fora dela (testes, ?nivel=), o da URL.
const NIVEL_DA_URL = q.get('nivel');
const ESCOLHA = DA_TELA ? escolhaDaCorrida() : 'automatica';
export const NIVEL: NivelDaCorrida =
  ESCOLHA !== 'automatica' ? ESCOLHA : ehNivel(NIVEL_DA_URL) ? NIVEL_DA_URL : 'medio';
export const CHUVA = DA_TELA ? DA_TELA.chuva() : q.get('chuva') === '1';
export const MEDIR = q.get('medir') === '1';

export const pista = pistaDoCircuito(ID)!;
export const circuito = circuitoDaProva({
  circuito: ID,
  pitCompleto: FOTO ? FOTO.corrida.pitCompleto : true,
})!;
export const dados = CENARIOS[ID] ?? { hora: 'dia', marca: 'campo', curvas: [] };
export const hora = (q.get('hora') as typeof dados.hora | null) ?? dados.hora;
export const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
export const maxima = maximaNaVolta(circuito, media);

// ---------- o traçado em metros (fisica.ts: o mesmo cálculo serve ao 2D) ----------
export const COMPRIMENTO = (circuito.comprimento ?? 5) * 1000;
// O mesmo objeto que o 2D usa (pista.ts): uma pista só.
export const TR = pista.tracado ?? tracadoEmMetros(pista.pontoEm, COMPRIMENTO);
export const { N, PASSO, M, X, Z, TX, TZ, curvaLisa, LINHA_LISA } = TR;
export const em = (a: ArrayLike<number>, i: number) => a[((i % N) + N) % N]!;
export function suavizar(a: Float64Array, r: number, vezes = 1) {
  let atual = a;
  for (let k = 0; k < vezes; k += 1) {
    const nova = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let s = 0;
      for (let j = -r; j <= r; j += 1) s += em(atual, i + j);
      nova[i] = s / (2 * r + 1);
    }
    atual = nova;
  }
  return atual;
}
// Normal à esquerda: (tz, -tx) no plano xz visto de cima com y para cima.
export const NX = (i: number) => em(TZ, i);
export const NZ = (i: number) => -em(TX, i);
// Relevo (m) em cada amostra e a ponte de Suzuka.
export const RELEVO_Q = q.get('relevo') !== '0';
export const { Y: ALTURA, ponte: PONTE } = RELEVO_Q
  ? alturaDaPista(ID, N, PASSO, X, Z)
  : { Y: new Float64Array(N), ponte: null };
export const naPonte = (i: number) =>
  PONTE !== null && Math.abs(((((i - PONTE.cima) % N) + N + N / 2) % N) - N / 2) < 60 / PASSO;
export const CHAO = campoDeAltura(N, X, Z, ALTURA, naPonte);
export const alturaEm = (s: number) => {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  return em(ALTURA, i) * (1 - t) + em(ALTURA, i + 1) * t;
};
// A física da volta: o 2D (distanciaNoTempo), o painel (km/h) e o 3D usam a mesma.
export const PERFIL = perfilFisico(TR, circuito.tempoDaVolta, maxima ?? 330, ALTURA, ID);
export const PERFIL_ANTIGO = {
  distanciaNoTempo: pista.distanciaNoTempo,
  velocidadeNaVolta: pista.velocidadeNaVolta,
};
// (pista.ts já usa esta mesma física quando tem o traçado: aqui só vale para pista sem ele.)
if (q.get('fisica') !== 'antiga' && !pista.tracado) {
  (pista as { distanciaNoTempo: (f: number) => number }).distanciaNoTempo = PERFIL.distanciaNoTempo;
  (pista as { velocidadeNaVolta: (f: number, m: number, x?: number) => number }).velocidadeNaVolta =
    (f, m) => PERFIL.velocidadeNaVolta(f, m);
}
// Cada circuito com a largura dele (circuitos3d.ts); sem dados, 13 m na volta toda.
export const REAL = CIRCUITOS_3D[ID] ?? null;
/** O visual novo desta pista (null: a pista ainda usa o de antes). */
export const NOVO = REAL?.visual ?? null;
export const MEIA_EM = larguraPorAmostra(REAL, N);
/** Meia largura do asfalto (m) na amostra i. */
export const meia = (i: number) => em(MEIA_EM, i);
/** A meia largura típica da pista (para o que não depende do trecho). */
export const MEIA = [...MEIA_EM].sort((a, b) => a - b)[Math.floor(N / 2)] ?? 6.5;
/** Meia largura no ponto s (m) da volta. */
export const meiaEm = (s: number) =>
  meia(Math.floor((((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO));
/** Amostras onde a área de escape é asfalto pintado (no lugar da brita). */
export const ESCAPE_ASFALTO = Uint8Array.from({ length: N }, (_, i) =>
  escapeDeAsfaltoEm(REAL, i / N) ? 1 : 0,
);

export function noTracado(s: number, lado: number) {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  const x = em(X, i) * (1 - t) + em(X, i + 1) * t;
  const z = em(Z, i) * (1 - t) + em(Z, i + 1) * t;
  return new THREE.Vector3(x + NX(i) * lado, 0, z + NZ(i) * lado);
}
export const linhaEm = (s: number) => {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  return em(LINHA_LISA, i) * (1 - t) + em(LINHA_LISA, i + 1) * t;
};
export const fracaoDe = (s: number) => (((s / COMPRIMENTO) % 1) + 1) % 1;
export const kmhEm = (s: number) => pista.velocidadeNaVolta(fracaoDe(s), media, maxima);
