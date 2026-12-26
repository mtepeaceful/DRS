// Pit stop em 3D: o que cada uma das 22 pessoas faz com o corpo em `u`. As mãos vão atrás dos
// objetos (objetos.ts), os pés pisam e ficam (passos.ts); aqui se decide para onde vai o peso,
// como o tronco se dobra e para onde cada um olha.
// Conta pura de (quadro, objetos): nada fica guardado de um quadro para o outro.
import { cl, entre, giro, lerp, rumoPara } from './contas';
import { MAOS } from './corpo';
import type { Pega, Pose } from './esqueleto';
import { criarPose, misturarPose, TORNOZELO } from './esqueleto';
import { viraDaMao } from './malha-do-corpo';
import {
  abreCaminho,
  agachou,
  AO_LADO,
  CABO_DE_LADO,
  coice,
  ESPERA,
  esforco,
  GIRA,
  levantou,
  soco,
} from './objetos';
import { ajoelhar, assentar, doCorpo, EM_PE, type Jeito, jogar, passos, pisar } from './passos';
import {
  CABO_DO_MACACO,
  direcaoDo,
  NA_PISTOLA,
  NO_CARRO,
  NO_PNEU,
  pontoDo,
  type Ponto,
} from './pontos';
import { type Caminho, indiceDo, type OndeEsta, type PeNoCaminho } from './postos';
import type { ObjetoNoBox, ObjetosDoBox, Posto, QuadroDoPit, RodaNoBox } from './tipos';

const aqui: Ponto = { x: 0, y: 0, z: 0 };
const ali: Ponto = { x: 0, y: 0, z: 0 };
const pega: Ponto = { x: 0, y: 0, z: 0 };
const por = (o: Ponto, x: number, y: number, z: number) => {
  o.x = x;
  o.y = y;
  o.z = z;
  return o;
};
const copiar = (o: Ponto, de: Ponto) => por(o, de.x, de.y, de.z);
/** Leva o ponto (a mão, o olhar) até outro (0 = fica, 1 = chega). */
function levar(mao: Ponto, x: Ponto, k: number) {
  mao.x = lerp(mao.x, x.x, k);
  mao.y = lerp(mao.y, x.y, k);
  mao.z = lerp(mao.z, x.z, k);
}

// ---------- cabeça ----------
const olhar = (p: Pose, x: number, y: number, z: number) => {
  por(p.olha, x, y, z);
};
/** Passa o olhar para outro lugar, sem estalo no pescoço. */
function mirar(p: Pose, x: number, y: number, z: number, k: number) {
  if (k > 0) levar(p.olha, por(aqui, x, y, z), k);
}
/** Todo mundo acompanha o carro: chegando, freando na marca, e indo embora. */
function verOCarro(p: Pose, q: QuadroDoPit) {
  const { u, saiu } = q;
  const w = saiu === undefined ? 0 : Math.max(0, u - saiu);
  olhar(p, u < 0 ? -Math.min(14, 5 * u * u) : Math.min(16, 5.4 * w * w), 0.7, 0);
}
/** O serviço dele acabou: olha a roda que ainda falta. */
function verQuemFalta(p: Pose, cx: Contexto, k: number) {
  if (k <= 0) return;
  const { rodas } = cx.q;
  for (let i = 0; i < rodas.length; i += 1) {
    const t = rodas[i];
    const r = cx.rodas[i];
    if (!t || !r || !t.presa || t.livre === undefined) continue;
    mirar(p, r.x, 0.5, r.z, k * esforco(cx.q.u, t));
  }
}

// ---------- mãos ----------
function segurar(g: Pega, modo: Pega['modo'], x: number, y: number, z: number) {
  const longe = Math.hypot(x, y, z) || 1;
  g.modo = modo;
  por(g.eixo, x / longe, y / longe, z / longe);
  g.k = 1;
}
/** A mão de cada lado pega o ponto do seu lado: os braços não se cruzam. */
function duasMaos(p: Pose, a: Ponto, b: Ponto) {
  const aNaDireita = (a.x - b.x) * Math.sin(p.rumo) + (a.z - b.z) * Math.cos(p.rumo) > 0;
  copiar(p.maoD, aNaDireita ? a : b);
  copiar(p.maoE, aNaDireita ? b : a);
}
const [ALTO, BAIXO] = NO_PNEU;
/** A mão na banda, no ângulo `a` do pneu, com a palma para o meio dele. */
function naBanda(roda: ObjetoNoBox, a: number, r: number, z: number, x: 1 | -1, m: Ponto, g: Pega) {
  // O pneu rola um pouco no chão, mas a mão fica: o ângulo não conta o quanto ele já rolou.
  const w = (x > 0 ? a : Math.PI - a) - roda.arfa;
  pontoDo(roda, por(pega, r * Math.cos(w), r * Math.sin(w), z), m);
  direcaoDo(roda, por(pega, -Math.cos(w), -Math.sin(w), 0), g.eixo);
  g.modo = 'palma';
  g.k = 1;
}
/**
 * As mãos na banda do pneu, do lado de quem segura (`ladoX` = sinal de x; `s` = lado do carro):
 * uma alta, na borda de dentro, e a outra em `baixo`, na de fora.
 */
function noPneu(
  p: Pose,
  roda: ObjetoNoBox,
  raio: number,
  ladoX: 1 | -1,
  s: number,
  baixo: number,
  dentroEm = -0.1,
) {
  const r = raio + 0.02;
  // No eixo da roda, x troca de sinal do lado esquerdo do carro (ela está virada).
  const x = ladoX * s > 0 ? 1 : -1;
  naBanda(roda, ALTO, r, dentroEm, x, x > 0 ? p.maoD : p.maoE, x > 0 ? p.pegaD : p.pegaE);
  naBanda(roda, baixo, r, 0.1, x, x > 0 ? p.maoE : p.maoD, x > 0 ? p.pegaE : p.pegaD);
}
function noCabo(p: Pose, macaco: ObjetoNoBox) {
  const y = lerp(CABO_DO_MACACO.alto, CABO_DO_MACACO.baixo, macaco.acao);
  pontoDo(macaco, por(pega, CABO_DO_MACACO.x, y, CABO_DO_MACACO.z), aqui);
  pontoDo(macaco, por(pega, CABO_DO_MACACO.x, y, -CABO_DO_MACACO.z), ali);
  duasMaos(p, aqui, ali);
  // A barra corre atravessada: os polegares apontam um para o outro.
  const c = Math.cos(p.rumo);
  const s = Math.sin(p.rumo);
  segurar(p.pegaE, 'polegar', s, 0, c);
  segurar(p.pegaD, 'polegar', -s, 0, -c);
}
function naPistola(p: Pose, pistola: ObjetoNoBox) {
  pontoDo(pistola, NA_PISTOLA[0], p.maoD);
  pontoDo(pistola, NA_PISTOLA[1], p.maoE);
  // A direita fecha no punho, com o polegar para cima; a esquerda apoia o corpo da pistola.
  direcaoDo(pistola, por(pega, 0.16, 1, 0), aqui);
  segurar(p.pegaD, 'polegar', aqui.x, aqui.y, aqui.z);
  direcaoDo(pistola, por(pega, 0, -0.75, 0.65), aqui);
  segurar(p.pegaE, 'palma', aqui.x, aqui.y, aqui.z);
}
/** Uma mão solta vai para um ponto do corpo, com a palma para `palma` (frente, cima, direita). */
function soltar(
  p: Pose,
  direita: boolean,
  frente: number,
  y: number,
  lado: number,
  k: number,
  palmaFrente = 0.35,
  palmaCima = -0.6,
) {
  if (k <= 0) return;
  const s = direita ? 1 : -1;
  const mao = direita ? p.maoD : p.maoE;
  const g = direita ? p.pegaD : p.pegaE;
  doCorpo(p, frente, y, s * lado, aqui);
  levar(mao, aqui, k);
  const c = Math.cos(p.rumo);
  const d = Math.sin(p.rumo);
  const dentro = -s * 0.6;
  const longe = Math.hypot(palmaFrente, palmaCima, dentro);
  por(
    ali,
    (palmaFrente * c + dentro * d) / longe,
    palmaCima / longe,
    (dentro * c - palmaFrente * d) / longe,
  );
  if (g.k <= 0 || g.modo !== 'palma') copiar(g.eixo, ali);
  else levar(g.eixo, ali, k);
  g.modo = 'palma';
  g.k = 1;
}
/** As duas mãos à frente do corpo, abertas: `k` de quanto elas estão ali. */
function maosAFrente(p: Pose, frente: number, y: number, abre: number, k: number) {
  soltar(p, false, frente, y, abre, k);
  soltar(p, true, frente, y, abre, k);
}

// ---------- pés ----------
const jeito = (abre: number, avanco: number, n: number, direito: boolean): Jeito => ({
  abre,
  avanco,
  n,
  direito,
});
/** Prontos aqui, e não a cada quadro. O final diz que pé sai primeiro. */
const PISA = {
  tiraD: jeito(0.19, 0.15, 2, true),
  tiraE: jeito(0.19, 0.15, 2, false),
  poeD: jeito(0.19, 0.13, 2, true),
  poeE: jeito(0.19, 0.13, 2, false),
  estabilizaD: jeito(0.2, 0.14, 2, true),
  estabilizaE: jeito(0.2, 0.14, 2, false),
  asa: jeito(0.15, 0.06, 2, true),
  macaco: jeito(0.18, 0.14, 4, true),
};

// ---------- macacos ----------
/** De quem segura até o copo do macaco. */
const ATRAS = -CABO_DO_MACACO.x + 0.42;
/** Onde fica quem segura um macaco com o copo em (x, z), virado para `rumo`. */
function passosDoMacaco(
  p: Pose,
  u: number,
  t0: number,
  t1: number,
  x: number,
  z: number,
  rumo: number,
) {
  passos(p, u, t0, t1, x - Math.cos(rumo) * ATRAS, z + Math.sin(rumo) * ATRAS, rumo, PISA.macaco);
}
/** Atrás do cabo: os pés já pisaram; o corpo segue o macaco e joga o peso na alavanca. */
function noMacaco(p: Pose, macaco: ObjetoNoBox, quando: number, u: number, desce?: number) {
  pontoDo(macaco, por(pega, -ATRAS, 0, 0), aqui);
  p.x = aqui.x;
  p.z = aqui.z;
  p.rumo = macaco.rumo;
  const a = macaco.acao;
  // Cresce antes de descer, cai com o peso todo no cabo e alivia quando o carro para em cima.
  const arma = entre(u, quando - 0.4, quando - 0.05) * (1 - entre(u, quando, quando + 0.07));
  const peso = a * (1 - 0.45 * entre(u, quando + 0.3, quando + 0.8));
  const solta =
    desce === undefined
      ? 0
      : entre(u, desce, desce + 0.1) * (1 - entre(u, desce + 0.15, desce + 0.5));
  p.y = lerp(0.9, 0.83, a) + 0.03 * arma - 0.07 * peso + 0.02 * solta;
  p.inclina = 0.3 - 0.12 * arma + 0.2 * a + 0.28 * peso - 0.12 * solta;
  jogar(p, 0.04 * arma + 0.1 * peso - 0.05 * solta);
  noCabo(p, macaco);
}

export interface Contexto {
  q: QuadroDoPit;
  objetos: ObjetosDoBox;
  rodas: readonly RodaNoBox[];
  garagem: 1 | -1;
}

// ---------- cada função ----------
type Faz = (posto: Posto, onde: OndeEsta, cx: Contexto, p: Pose) => void;

const usarPistola: Faz = (posto, onde, { q, objetos, rodas }, p) => {
  const { u } = q;
  const i = posto.roda ?? 0;
  const r = rodas[i];
  const t = q.rodas[i];
  const pistola = objetos.pistolas[i];
  if (!r || !t || !pistola) return;
  const s = Math.sign(r.z);
  const levanta = levantou(u, t.livre);
  const k = agachou(u, i) * (1 - levanta);
  // Quanto a pistola está na porca, e o quadril que chega um tico antes dela.
  const perto = cl((Math.abs(r.z) + 0.78 - Math.abs(pistola.z)) / 0.6);
  const vai = Math.max(
    entre(u, t.encosta - 0.4, t.encosta - 0.03) * (1 - entre(u, t.solta, t.solta + 0.16)),
    entre(u, t.entrou - 0.12, t.assentou + 0.03) *
      (1 - entre(u, t.livre ?? 1e6, (t.livre ?? 1e6) + 0.3)),
  );
  const forca = esforco(u, t);
  const soca = soco(u, t);
  const tranco = coice(u, t);
  ajoelhar(
    p,
    onde.x,
    onde.z,
    onde.rumo,
    k,
    0.06 + 0.12 * vai + 0.03 * forca - 0.05 * soca - 0.03 * tranco,
  );
  const gira = pistola.acao * perto;
  p.inclina =
    lerp(0.12, lerp(0.34, 0.92, Math.min(1, 0.35 * vai + 0.65 * perto)), k) +
    0.08 * forca -
    0.16 * soca -
    0.06 * tranco;
  // O ombro direito empurra; o motor sacode o tronco, e o pneu preso sacode mais.
  p.torce =
    -0.16 * perto * k + (0.012 + 0.03 * forca) * gira * Math.sin(u * 47 + i) + 0.06 * tranco;
  p.tomba = 0.07 * perto * k + 0.1 * forca * Math.sin(u * 7.4 + i);
  naPistola(p, pistola);
  verOCarro(p, q);
  mirar(
    p,
    r.x,
    r.y,
    s * r.face,
    entre(u, -0.9, -0.45) * (1 - entre(u, q.saiu ?? 1e6, (q.saiu ?? 1e6) + 0.3)),
  );
  if (t.livre === undefined) return;
  // Roda presa no lugar: a mão esquerda sobe para avisar o chefe.
  const avisa =
    entre(u, t.livre + 0.12, t.livre + 0.52) * (1 - entre(u, t.livre + 1.05, t.livre + 1.4));
  soltar(p, false, 0.3, p.y + 1.0, 0.24, avisa, 1, 0.1);
  p.tomba += 0.08 * avisa;
};

const tirarRoda: Faz = (posto, onde, cx, p) => {
  const { q, objetos, rodas } = cx;
  const { u } = q;
  const i = posto.roda ?? 0;
  const r = rodas[i];
  const t = q.rodas[i];
  const velha = objetos.velhas[i];
  if (!r || !t || !velha) return;
  const s = Math.sign(r.z);
  const z = Math.abs(r.z);
  const x1 = r.x - 0.75;
  const z1 = z + 0.36;
  const x2 = r.x - AO_LADO - 0.6;
  const z2 = z + 0.77 + 0.12;
  pisar(p, onde.x, onde.z, onde.rumo, 0.2, 0.1);
  // Dois passos até a roda quando o carro para, um para fora com ela, e dois para trás.
  const abre = s < 0 ? PISA.tiraD : PISA.tiraE;
  passos(p, u, -0.42, 0, x1, s * z1, rumoPara(r.x - x1, s * (z - z1)), abre);
  passos(
    p,
    u,
    t.solta - 0.03,
    t.saiu + 0.05,
    x1 - 0.12,
    s * (z1 + 0.34),
    rumoPara(0.87, -s * 0.23),
    abre,
  );
  passos(p, u, t.saiu + 0.02, t.assentou + 0.2, x2, s * z2, rumoPara(0.6, -s * 0.12), abre);
  const pronto = entre(u, -2.4, -1.4);
  const agarra = entre(u, -0.34, 0.02);
  const puxa = entre(u, t.solta - 0.05, t.saiu + 0.02);
  const pousa = entre(u, t.assentou - 0.02, t.assentou + 0.22);
  const descansa = entre(u, t.assentou + 0.35, t.assentou + 0.95);
  // Agacha para agarrar; na hora de puxar o quadril vai para trás e o tronco levanta.
  p.y = lerp(lerp(0.9, 0.78, pronto), 0.66, agarra);
  p.y = lerp(lerp(p.y, 0.7, puxa), 0.66, pousa);
  p.y = lerp(p.y, 0.83, descansa);
  p.inclina = lerp(lerp(0.2, 0.55, pronto), 0.98, agarra);
  p.inclina = lerp(lerp(p.inclina, 0.72, puxa), 0.92, pousa);
  p.inclina = lerp(p.inclina, 0.74, descansa);
  jogar(p, -0.1 * puxa * (1 - pousa) + 0.04 * agarra * (1 - puxa));
  p.torce = -s * (0.18 * agarra * (1 - puxa) - 0.2 * puxa * (1 - pousa));
  p.tomba = s * 0.1 * puxa * (1 - pousa);
  noPneu(p, velha, r.raio, -1, s, lerp(BAIXO, 0.95, descansa));
  // Antes de o carro parar as mãos esperam abertas, na frente do corpo.
  maosAFrente(p, 0.42, lerp(0.95, 0.82, pronto), 0.2, 1 - agarra);
  verOCarro(p, q);
  mirar(p, r.x, r.y, r.z, entre(u, -0.8, -0.3));
  mirar(p, velha.x, velha.y, velha.z, puxa);
  mirar(p, 0, 0.6, 0, descansa);
  verQuemFalta(p, cx, descansa);
  if (q.saiu !== undefined && u > q.saiu) {
    copiar(ali, p.olha);
    verOCarro(p, q);
    mirar(p, ali.x, ali.y, ali.z, 1 - entre(u, q.saiu, q.saiu + 0.4));
  }
};

const porRoda: Faz = (posto, onde, cx, p) => {
  const { q, objetos, rodas } = cx;
  const { u } = q;
  const i = posto.roda ?? 0;
  const r = rodas[i];
  const t = q.rodas[i];
  const nova = objetos.novas[i];
  if (!r || !t || !nova) return;
  const s = Math.sign(r.z);
  const z = Math.abs(r.z);
  const x0 = r.x + ESPERA.lado + 0.42;
  const z0 = z + 0.89 + 0.28;
  const x1 = r.x + 0.44;
  const z1 = z + 0.52;
  const x2 = onde.x;
  const z2 = Math.abs(onde.z) + 0.2;
  const abre = s > 0 ? PISA.poeD : PISA.poeE;
  pisar(p, x0, s * z0, rumoPara(-0.42, -s * 0.28), 0.19, 0.12);
  passos(p, u, t.saiu - 0.06, t.entrou + 0.02, x1, s * z1, rumoPara(-0.44, -s * 0.3), abre);
  const forca = esforco(u, t);
  const recua = entre(u, t.assentou + 0.06, t.assentou + 0.55);
  passos(p, u, t.assentou + 0.06, t.assentou + 0.6, x2, s * z2, onde.rumo, abre);
  // A porca não pega: ele volta e segura a roda no cubo até soltar.
  const presa =
    t.presa && t.apertou !== undefined && t.livre !== undefined && t.livre - t.apertou > 0.7;
  if (presa && t.apertou !== undefined && t.livre !== undefined) {
    passos(
      p,
      u,
      t.apertou + 0.15,
      t.apertou + 0.6,
      r.x + 0.6,
      s * (z + 0.5),
      rumoPara(-0.6, -s * 0.36),
      abre,
    );
    passos(p, u, t.livre + 0.02, t.livre + 0.42, x2, s * z2, onde.rumo, abre);
  }
  const segura = presa ? forca * entre(u, (t.apertou ?? 0) + 0.3, (t.apertou ?? 0) + 0.65) : 0;
  const solto = recua * (1 - segura);
  const noAr = entre(u, -1.8, -0.8);
  const vem = entre(u, t.saiu - 0.04, t.entrou);
  const empurra =
    entre(u, t.entrou - 0.03, t.assentou) * (1 - entre(u, t.assentou + 0.02, t.assentou + 0.25));
  // Levanta o pneu com as pernas, entra baixo e empurra com o corpo.
  p.y = lerp(lerp(0.84, 0.74, noAr), 0.68, vem);
  p.y = lerp(p.y, lerp(0.9, 0.7, segura), recua);
  p.inclina = lerp(lerp(0.68, 0.74, noAr), 0.92, vem) + 0.08 * empurra;
  p.inclina = lerp(p.inclina, lerp(0.14, 0.95, segura), recua);
  jogar(
    p,
    -0.03 * noAr * (1 - vem) + 0.07 * empurra + 0.05 * segura * (1 + 0.4 * Math.sin(u * 9 + i)),
  );
  p.torce = s * (0.16 * noAr * (1 - vem) - 0.14 * empurra);
  noPneu(p, nova, r.raio, 1, s, lerp(1.05, BAIXO, noAr), lerp(0.08, -0.1, vem));
  if (!nova.visivel) {
    // Soltou: as mãos sobem para mostrar que a roda está no lugar, e depois descem.
    const mostra = 1 - entre(u, t.assentou + 1.1, t.assentou + 1.7);
    soltar(p, false, lerp(0.2, 0.36, mostra), lerp(0.98, 1.38, mostra), 0.27, solto, 1, 0.2);
    soltar(p, true, lerp(0.2, 0.36, mostra), lerp(0.98, 1.38, mostra), 0.27, solto, 1, 0.2);
  }
  verOCarro(p, q);
  mirar(
    p,
    r.x,
    r.y,
    r.z,
    entre(u, -0.7, -0.2) * (1 - entre(u, q.saiu ?? 1e6, (q.saiu ?? 1e6) + 0.3)),
  );
};

const macacoDaFrente: Faz = (_posto, _onde, { q, objetos, garagem }, p) => {
  const { u, colega, desce } = q;
  const { macacoFrente: m } = objetos;
  const { x } = NO_CARRO.macacoFrente;
  const deLado = Math.PI - garagem * CABO_DE_LADO;
  const espera = colega !== undefined && colega.chega < 0;
  if (espera) {
    pisar(
      p,
      x + 1.3 - Math.cos(deLado) * ATRAS,
      garagem * 1.55 + Math.sin(deLado) * ATRAS,
      deLado,
      0.18,
      0.14,
    );
    const vai = abreCaminho(colega.saiu);
    passosDoMacaco(p, u, vai, vai + 1.1, x, 0, Math.PI);
  } else pisar(p, x + ATRAS, 0, Math.PI, 0.18, 0.14);
  passosDoMacaco(p, u, GIRA.de - 0.05, GIRA.ate, x, 0, deLado);
  if (desce !== undefined)
    passosDoMacaco(
      p,
      u,
      desce + 0.04,
      (q.liberado ?? desce + 0.22) + 0.36,
      x + 1.55,
      garagem * 1.45,
      deLado,
    );
  noMacaco(p, m, 0, u, desce);
  // O bico chega no macaco: o tranco passa para os braços.
  // Com ele crescendo para cima, o corpo recua sem soltar o cabo.
  const recua = entre(u, -0.5, -0.03) * (1 - entre(u, 0.04, 0.3));
  jogar(p, -0.09 * recua);
  p.inclina -= 0.2 * recua;
  if (desce !== undefined) {
    // Solta e arranca o macaco de lado, puxando com o corpo.
    const puxa = entre(u, desce + 0.03, desce + 0.16) * (1 - entre(u, desce + 0.4, desce + 0.75));
    p.inclina -= 0.3 * puxa;
    jogar(p, -0.08 * puxa);
  }
  verOCarro(p, q);
  mirar(p, x, 0.25, 0, entre(u, -0.7, -0.2) * (1 - entre(u, 0.3, 0.6)));
  if (desce !== undefined)
    mirar(p, x, 0.25, 0, entre(u, desce - 0.15, desce) * (1 - entre(u, desce + 0.2, desce + 0.5)));
};

const macacoDeTras: Faz = (_posto, onde, { q, objetos, garagem }, p) => {
  const { u, colega, saiu } = q;
  const { x } = NO_CARRO.macacoTras;
  pisar(p, onde.x, onde.z, garagem * 0.4, 0.18, 0.14);
  passosDoMacaco(p, u, -0.76, 0.04, x, 0, 0);
  if (colega && colega.chega > 0 && saiu !== undefined)
    passosDoMacaco(p, u, saiu + 0.22, saiu + 1, -3.2, garagem * 2.2, garagem * 0.4);
  noMacaco(p, objetos.macacoTras, 0.02, u, q.desce);
  verOCarro(p, q);
  mirar(p, x, 0.4, 0, entre(u, -0.5, -0.1) * (1 - entre(u, saiu ?? 1e6, (saiu ?? 1e6) + 0.3)));
};

const estabilizar: Faz = (posto, onde, cx, p) => {
  const { q } = cx;
  const { u, desce } = q;
  const { estabiliza: e } = NO_CARRO;
  const s = posto.lado || 1;
  const longe = Math.abs(onde.z);
  const solta = desce === undefined ? 0 : entre(u, desce + 0.02, desce + 0.26);
  const abre = s > 0 ? PISA.estabilizaD : PISA.estabilizaE;
  pisar(p, onde.x, onde.z, onde.rumo, 0.2, 0.12);
  passos(p, u, -0.3, 0.06, onde.x, s * 1.16, onde.rumo, abre);
  if (desce !== undefined)
    passos(p, u, desce + 0.05, desce + 0.45, onde.x, s * (longe + 0.1), onde.rumo, abre);
  const vai = entre(u, -0.2, 0.08);
  const segura = vai * (1 - solta);
  // Agarra quando o carro sobe, trava os braços e segura o balanço de cada roda que sai.
  p.y = lerp(0.9, 0.85, segura);
  p.inclina = lerp(0.16, 0.74, segura);
  let puxao = 0;
  for (const t of q.rodas)
    puxao += entre(u, t.solta, t.solta + 0.08) * (1 - entre(u, t.solta + 0.08, t.solta + 0.4));
  jogar(p, 0.05 * segura - 0.02 * puxao * segura);
  p.tomba = s * 0.03 * puxao * segura;
  const y = e.y + (q.frente + q.tras) / 2;
  por(aqui, e.x - 0.17, y, s * e.z);
  por(ali, e.x + 0.17, y, s * e.z);
  duasMaos(p, aqui, ali);
  // As palmas na lateral da entrada de ar, meio por cima.
  segurar(p.pegaE, 'palma', 0, -0.6, -s * 0.8);
  segurar(p.pegaD, 'palma', 0, -0.6, -s * 0.8);
  maosAFrente(p, 0.36, 1.12, 0.21, 1 - segura);
  verOCarro(p, q);
  mirar(p, 0, 0.75, 0, entre(u, -0.4, -0.1) * (1 - solta));
  verQuemFalta(p, cx, 0.8 * segura);
};

const mexerNaAsa: Faz = (posto, onde, { q }, p) => {
  const { u } = q;
  const { flap } = NO_CARRO;
  const s = posto.lado || 1;
  const mexe = entre(u, 0.06, 0.3) * (1 - entre(u, 0.92, 1.12));
  const k = entre(u, -4.4, -3.6) * (1 - entre(u, 1.2, 1.75));
  ajoelhar(p, onde.x, onde.z, onde.rumo, k, 0.02 + 0.17 * mexe);
  // Pronto: levanta e abre espaço antes de o carro sair.
  passos(p, u, 1.7, 2.15, onde.x, onde.z + s * 0.25, onde.rumo, PISA.asa);
  p.inclina = lerp(0.1, lerp(0.3, 1.0, mexe), k);
  p.torce = -0.25 * mexe;
  const baixo = p.y + lerp(0.1, 0.14, k);
  soltar(p, true, lerp(0.16, 0.34, k), baixo, lerp(0.27, 0.13, k), 1);
  soltar(p, false, lerp(0.16, 0.3, k), baixo, lerp(0.27, 0.14, k), 1);
  // Gira a chave do flap: voltas curtas da mão.
  const volta = u * 15;
  por(
    ali,
    flap.x + 0.012 * Math.cos(volta),
    flap.y + q.frente + 0.02 * Math.sin(volta),
    s * flap.z,
  );
  levar(p.maoD, ali, mexe);
  if (mexe > 0) levar(p.pegaD.eixo, por(ali, 0, -1, 0), mexe);
  verOCarro(p, q);
  mirar(p, flap.x, flap.y, s * flap.z, entre(u, -0.5, 0) * (1 - entre(u, 1.05, 1.4)));
};

const reservar: Faz = (posto, onde, cx, p) => {
  const macaco = cx.objetos.reservas[posto.id.endsWith('frente') ? 0 : 1];
  pisar(p, onde.x, onde.z, onde.rumo, 0.17, 0.09);
  p.inclina = 0.13;
  if (macaco) noCabo(p, macaco);
  verOCarro(p, cx.q);
  verQuemFalta(p, cx, 1);
};

const chefiar: Faz = (posto, onde, cx, p) => {
  const { q } = cx;
  const { u, saiu, desce } = q;
  pisar(p, onde.x, onde.z, onde.rumo, 0.17);
  // Uma mão no rádio; a outra segura o carro até a hora de liberar.
  soltar(p, false, 0.21, 1.56, 0.24, 1);
  p.pegaE.k = 0;
  soltar(p, true, 0.16, 0.98, 0.29, 1);
  verOCarro(p, q);
  if (posto.funcao === 'vigia') {
    const troca =
      entre(u, -0.7, -0.2) * (saiu === undefined ? 1 : 1 - entre(u, saiu + 0.4, saiu + 0.8));
    // Quem vigia o pit lane só vira a cabeça e o ombro para o carro durante a troca.
    copiar(ali, p.olha);
    olhar(p, -14, 1.2, -cx.garagem * 3);
    mirar(p, ali.x, ali.y, ali.z, troca);
    p.torce = 0.3 * cx.garagem * troca;
    verQuemFalta(p, cx, 1);
    return;
  }
  const vai = saiu === undefined ? 0 : entre(u, saiu - 0.06, saiu + 0.12);
  const baixa = saiu === undefined ? 0 : entre(u, saiu + 1, saiu + 1.5);
  const segura = entre(u, -0.6, -0.2) * (1 - vai);
  soltar(p, true, 0.42, 1.28, 0.24, segura, 1, 0.1);
  // Liberado: o braço sobe num golpe e aponta a saída, com o corpo atrás dele.
  soltar(p, true, 0.18, 1.98, 0.22, vai * (1 - baixa), 1, 0.2);
  p.torce = 0.2 * vai * (1 - baixa);
  p.inclina = 0.06 + 0.1 * segura - 0.05 * vai;
  mirar(p, 0, 0.6, 0, entre(u, -0.4, 0) * (1 - vai));
  verQuemFalta(p, cx, 1);
  // Antes de liberar, confere quem vem no pit lane.
  if (desce !== undefined)
    mirar(p, -14, 1, -cx.garagem * 3, entre(u, desce - 0.1, desce + 0.05) * (1 - vai));
};

const FAZ: Record<Posto['funcao'], Faz> = {
  pistola: usarPistola,
  tira: tirarRoda,
  poe: porRoda,
  'macaco-frente': macacoDaFrente,
  'macaco-tras': macacoDeTras,
  estabiliza: estabilizar,
  asa: mexerNaAsa,
  reserva: reservar,
  chefe: chefiar,
  vigia: chefiar,
};

/** As quatro perfeitas: quem está de mãos livres soca o ar quando o carro vai embora. */
const COMEMORA: Partial<Record<Posto['funcao'], 'esquerda' | 'duas'>> = {
  pistola: 'esquerda',
  poe: 'duas',
  estabiliza: 'duas',
  asa: 'duas',
};
export function comemorar(p: Pose, posto: Posto, q: QuadroDoPit, i: number) {
  const maos = COMEMORA[posto.funcao];
  if (!maos || !q.perfeita || q.saiu === undefined) return;
  const t = q.u - q.saiu - 0.07 * (i % 5);
  const k = entre(t, 0.15, 0.45) * (1 - entre(t, 1.5, 1.9));
  if (k <= 0) return;
  const pulo = Math.sin(t * 11 + i);
  soltar(p, false, 0.16, p.y + 0.97 + 0.07 * pulo, 0.27, k, 0.6, 0.5);
  if (maos === 'duas') soltar(p, true, 0.16, p.y + 0.97 - 0.07 * pulo, 0.27, k, 0.6, 0.5);
  p.inclina = lerp(p.inclina, -0.04 + 0.05 * pulo, k);
  p.torce += 0.1 * pulo * k;
}

/** Ninguém fica parado como estátua: respira e troca o peso de perna, cada um no seu tempo. */
function respirar(p: Pose, u: number, i: number) {
  p.inclina += 0.013 * Math.sin(u * 1.9 + i * 1.7);
  p.torce += 0.03 * Math.sin(u * 0.8 + i * 2.3);
  p.tomba += 0.018 * Math.sin(u * 0.63 + i * 1.1);
  p.y -= 0.006 * (1 + Math.sin(u * 1.9 + i * 1.7 + 0.6));
}

// ---------- andando ----------
const andando = criarPose();
function pisada(
  p: Pose,
  c: Caminho,
  pe: PeNoCaminho,
  lado: 1 | -1,
  noPosto: Ponto,
  rumoNoPosto: number,
  saida: Ponto,
) {
  const rumo = c.rumoDoCaminho ?? c.rumo;
  const dx = Math.sin(rumo) * 0.1 * lado;
  const dz = Math.cos(rumo) * 0.1 * lado;
  const doPosto = pe.de <= 0;
  const k = pe.k;
  const y0 = doPosto ? noPosto.y : TORNOZELO;
  saida.x = lerp(doPosto ? noPosto.x : pe.x0 + dx, pe.x1 + dx, k);
  saida.z = lerp(doPosto ? noPosto.z : pe.z0 + dz, pe.z1 + dz, k);
  // k anda para longe do posto: na ida o tempo corre ao contrário.
  const t = c.volta ? k : 1 - k;
  const ar = Math.sin(Math.PI * k);
  saida.y = lerp(y0, TORNOZELO, k) + 0.12 * ar;
  const ponta = ar * (0.75 * (1 - t) - 0.3 * t);
  const vira = doPosto ? giro(rumoNoPosto, rumo, k) : rumo;
  if (lado > 0) {
    p.rumoPeD = vira;
    p.pontaD = ponta;
  } else {
    p.rumoPeE = vira;
    p.pontaE = ponta;
  }
}
function andar(posto: Posto, c: Caminho, cx: Contexto, p: Pose) {
  const fase = c.fase ?? 0;
  const ritmo = c.ritmo ?? 1;
  const corre = c.volta ? 0.6 : 1;
  pisar(p, c.x, c.z, c.rumo);
  // O corpo cai para a frente, sobe em cada apoio e gira o ombro contra o quadril.
  p.inclina = ritmo * 0.2 * corre;
  p.y = EM_PE - 0.05 * ritmo + 0.022 * ritmo * Math.cos(2 * fase);
  p.torce = 0.12 * ritmo * Math.sin(fase);
  p.tomba = 0.03 * ritmo * Math.sin(fase);
  // O braço vai ao contrário da perna.
  const balanco = Math.sin(fase) * ritmo * corre * (c.volta ? -1 : 1);
  soltar(p, false, 0.14 - balanco * 0.26, 1.02 + 0.07 * Math.abs(balanco), 0.27, 1, 0, 0);
  soltar(p, true, 0.14 + balanco * 0.26, 1.02 + 0.07 * Math.abs(balanco), 0.27, 1, 0, 0);
  // Andando a mão vai solta, reta com o braço.
  p.pegaE.k = p.pegaD.k = 0;
  doCorpo(p, 6, 1.5, 0, p.olha);
  // Quem leva alguma coisa fica com as mãos nela.
  const { objetos: o } = cx;
  const i = posto.roda ?? 0;
  const raio = cx.rodas[i]?.raio ?? 0.36;
  const pistola = o.pistolas[i];
  const velha = o.velhas[i];
  const nova = o.novas[i];
  if (posto.funcao === 'pistola' && pistola) naPistola(p, pistola);
  else if (posto.funcao === 'tira' && velha?.visivel) {
    p.inclina = 0.5;
    p.y = 0.86;
    // As mãos seguem o corpo, não o pneu: assim elas não trocam de lado quando ele vira.
    doCorpo(p, 0.5, raio * 2 + 0.02, 0.12, p.maoD);
    doCorpo(p, 0.5, raio * 2 + 0.02, -0.12, p.maoE);
    segurar(p.pegaE, 'palma', 0, -1, 0);
    segurar(p.pegaD, 'palma', 0, -1, 0);
  } else if (posto.funcao === 'poe' && nova?.visivel) {
    p.inclina = 0.04;
    doCorpo(p, 0.45, nova.y - raio * 0.7, 0.2, p.maoD);
    doCorpo(p, 0.45, nova.y - raio * 0.7, -0.2, p.maoE);
    // Por baixo do pneu, dos dois lados: as palmas apontam para o meio dele.
    const dentro = Math.sin(p.rumo) * 0.6;
    const atravessa = Math.cos(p.rumo) * 0.6;
    segurar(p.pegaE, 'palma', dentro, 0.8, atravessa);
    segurar(p.pegaD, 'palma', -dentro, 0.8, -atravessa);
  } else if (posto.funcao === 'macaco-frente') noCabo(p, o.macacoFrente);
  else if (posto.funcao === 'macaco-tras') noCabo(p, o.macacoTras);
  else if (posto.funcao === 'reserva') {
    const macaco = o.reservas[posto.id.endsWith('frente') ? 0 : 1];
    if (macaco) noCabo(p, macaco);
  }
}

const peE: Ponto = { x: 0, y: 0, z: 0 };
const peD: Ponto = { x: 0, y: 0, z: 0 };
/** A pose de uma pessoa agora: no posto, andando, ou no meio dos dois. */
export function posar(posto: Posto, onde: OndeEsta, c: Caminho, cx: Contexto, p: Pose) {
  const maos = MAOS[posto.funcao];
  p.pegaE.k = p.pegaD.k = andando.pegaE.k = andando.pegaD.k = 0;
  p.pegaE.vira = viraDaMao(maos.E);
  p.pegaD.vira = viraDaMao(maos.D);
  FAZ[posto.funcao](posto, onde, cx, p);
  comemorar(p, posto, cx.q, indiceDo(posto.id));
  const { pes } = c;
  if (c.andando > 0 && pes) {
    andar(posto, c, cx, andando);
    pisada(andando, c, pes[0], -1, p.peE, p.rumoPeE, peE);
    pisada(andando, c, pes[1], 1, p.peD, p.rumoPeD, peD);
    misturarPose(p, andando, c.andando);
    // Os pés não se misturam: cada um está pisando num lugar certo.
    copiar(p.peE, peE);
    copiar(p.peD, peD);
    p.rumoPeE = andando.rumoPeE;
    p.rumoPeD = andando.rumoPeD;
    p.pontaE = andando.pontaE;
    p.pontaD = andando.pontaD;
  }
  respirar(p, cx.q.u, indiceDo(posto.id));
  assentar(p);
  return p;
}
