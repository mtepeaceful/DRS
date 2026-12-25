// Pit stop em 3D: o que cada uma das 22 pessoas faz com o corpo em `u`. As mãos vão atrás dos
// objetos (objetos.ts); aqui se decide onde o corpo fica, como se dobra e para onde olha.
// Conta pura de (quadro, objetos): nada fica guardado de um quadro para o outro.
import { cl, entre, giro, lerp, rumoPara } from './contas';
import type { Pose } from './esqueleto';
import { criarPose, misturarPose, TORNOZELO } from './esqueleto';
import { CABO_DO_MACACO, NA_PISTOLA, NO_CARRO, NO_PNEU, pontoDo, type Ponto } from './pontos';
import type { Caminho, OndeEsta } from './postos';
import type { ObjetoNoBox, ObjetosDoBox, Posto, QuadroDoPit, RodaNoBox } from './tipos';

const EM_PE = 0.93;
const AJOELHADO = 0.5;
const aqui: Ponto = { x: 0, y: 0, z: 0 };
const ali: Ponto = { x: 0, y: 0, z: 0 };
const pega: Ponto = { x: 0, y: 0, z: 0 };
const por = (o: Ponto, x: number, y: number, z: number) => {
  o.x = x;
  o.y = y;
  o.z = z;
  return o;
};

/** Um ponto em relação ao corpo: `frente` e `direita` metros do quadril, na altura `y`. */
function doCorpo(p: Pose, frente: number, y: number, direita: number, saida: Ponto) {
  const c = Math.cos(p.rumo);
  const s = Math.sin(p.rumo);
  saida.x = p.x + frente * c + direita * s;
  saida.y = y;
  saida.z = p.z - frente * s + direita * c;
}
const copiar = (o: Ponto, de: Ponto) => por(o, de.x, de.y, de.z);
const olhar = (p: Pose, x: number, y: number, z: number) => {
  por(p.olha, x, y, z);
};
function corpo(p: Pose, x: number, z: number, rumo: number, y: number, inclina: number) {
  p.x = x;
  p.y = y;
  p.z = z;
  p.rumo = rumo;
  p.inclina = inclina;
  p.torce = 0;
  p.tomba = 0;
}
/** Os dois pés no chão, abertos; `avanco` põe o esquerdo à frente e o direito atrás. */
function emPe(p: Pose, abre = 0.15, avanco = 0) {
  doCorpo(p, avanco, TORNOZELO, -abre, p.peE);
  doCorpo(p, -avanco, TORNOZELO, abre, p.peD);
  p.pontaE = p.pontaD = 0;
}
/** Joelho direito no chão, pé esquerdo à frente. `k` de 0 (em pé) a 1. */
function ajoelhar(p: Pose, k: number) {
  p.y = lerp(EM_PE, AJOELHADO, k);
  doCorpo(p, 0.3 * k, TORNOZELO, -0.16, p.peE);
  doCorpo(p, -0.4 * k, lerp(TORNOZELO, 0.11, k), 0.14, p.peD);
  p.pontaE = 0;
  p.pontaD = 1.1 * k;
}
/** A mão de cada lado pega o ponto do seu lado: os braços não se cruzam. */
function duasMaos(p: Pose, a: Ponto, b: Ponto) {
  const aNaDireita = (a.x - b.x) * Math.sin(p.rumo) + (a.z - b.z) * Math.cos(p.rumo) > 0;
  copiar(p.maoD, aNaDireita ? a : b);
  copiar(p.maoE, aNaDireita ? b : a);
}
const [ALTO, BAIXO] = NO_PNEU;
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
  const x = ladoX * s * r;
  const dentro = ladoX * s > 0 ? p.maoD : p.maoE;
  const fora = ladoX * s > 0 ? p.maoE : p.maoD;
  pontoDo(roda, por(pega, x * Math.cos(ALTO), r * Math.sin(ALTO), dentroEm), dentro);
  pontoDo(roda, por(pega, x * Math.cos(baixo), r * Math.sin(baixo), 0.1), fora);
}
function noCabo(p: Pose, macaco: ObjetoNoBox) {
  const y = lerp(CABO_DO_MACACO.alto, CABO_DO_MACACO.baixo, macaco.acao);
  pontoDo(macaco, por(pega, CABO_DO_MACACO.x, y, CABO_DO_MACACO.z), aqui);
  pontoDo(macaco, por(pega, CABO_DO_MACACO.x, y, -CABO_DO_MACACO.z), ali);
  duasMaos(p, aqui, ali);
}
/** Leva a mão até o ponto (0 = fica, 1 = chega). */
function levar(mao: Ponto, x: Ponto, k: number) {
  mao.x = lerp(mao.x, x.x, k);
  mao.y = lerp(mao.y, x.y, k);
  mao.z = lerp(mao.z, x.z, k);
}
/** As duas mãos à frente do corpo, abertas: `k` de quanto elas estão ali. */
function maosAFrente(p: Pose, frente: number, y: number, abre: number, k: number) {
  if (k <= 0) return;
  doCorpo(p, frente, y, -abre, aqui);
  levar(p.maoE, aqui, k);
  doCorpo(p, frente, y, abre, aqui);
  levar(p.maoD, aqui, k);
}
/** Atrás do cabo do macaco, a um braço dele. */
function atrasDoMacaco(p: Pose, macaco: ObjetoNoBox) {
  pontoDo(macaco, por(pega, CABO_DO_MACACO.x - 0.42, 0, 0), aqui);
  corpo(p, aqui.x, aqui.z, macaco.rumo, lerp(EM_PE, 0.82, macaco.acao), 0.3 + 0.35 * macaco.acao);
  emPe(p, 0.17, 0.14);
  noCabo(p, macaco);
}

export interface Contexto {
  q: QuadroDoPit;
  objetos: ObjetosDoBox;
  rodas: readonly RodaNoBox[];
  garagem: 1 | -1;
}

/** No posto, sem contar o andar. */
function noPosto(posto: Posto, onde: OndeEsta, cx: Contexto, p: Pose) {
  const { q, objetos } = cx;
  const { u } = q;
  const i = posto.roda ?? 0;
  const r = cx.rodas[i];
  const t = q.rodas[i];
  switch (posto.funcao) {
    case 'pistola': {
      const pistola = objetos.pistolas[i];
      if (!r || !t || !pistola) return;
      // Ajoelhado antes de o carro chegar; dobra o tronco quando a pistola vai à porca.
      const levanta = t.livre === undefined ? 0 : entre(u, t.livre + 0.45, t.livre + 1);
      const s = Math.sign(r.z);
      const perto = cl((Math.abs(r.z) + 0.78 - Math.abs(pistola.z)) / 0.6);
      corpo(
        p,
        onde.x,
        onde.z + s * (0.14 * levanta - 0.06 - 0.13 * perto),
        onde.rumo,
        0,
        lerp(lerp(0.3, 0.95, perto), 0.2, levanta),
      );
      ajoelhar(p, 1 - levanta);
      pontoDo(pistola, NA_PISTOLA[0], p.maoD);
      pontoDo(pistola, NA_PISTOLA[1], p.maoE);
      if (u < -1.5) olhar(p, -12, 0.6, 0);
      else olhar(p, r.x, r.y, s * r.face);
      return;
    }
    case 'tira': {
      const velha = objetos.velhas[i];
      if (!r || !t || !velha) return;
      const s = Math.sign(r.z);
      const agarra = entre(u, -0.3, 0.06);
      const leva = entre(u, t.solta, t.assentou + 0.1);
      // Chega na roda, puxa e recua com ela para trás.
      const x = lerp(lerp(onde.x, r.x - 0.75, agarra), velha.x - 0.6, leva);
      const z = lerp(
        lerp(Math.abs(onde.z), Math.abs(r.z) + 0.32, agarra),
        Math.abs(velha.z) + 0.12,
        leva,
      );
      const rumo = rumoPara(velha.x - x, velha.z - s * z);
      const descansa = entre(u, t.assentou + 0.2, t.assentou + 0.7);
      corpo(p, x, s * z, rumo, lerp(0.74, 0.62, agarra), lerp(0.55, 1, agarra));
      p.y = lerp(p.y, 0.78, descansa);
      p.inclina = lerp(p.inclina, 0.75, descansa);
      emPe(p, 0.18, 0.16);
      noPneu(p, velha, r.raio, -1, s, lerp(BAIXO, 0.95, descansa));
      // Antes de o carro parar as mãos esperam abertas, na frente do corpo.
      maosAFrente(p, 0.5, 0.8, 0.2, 1 - agarra);
      if (u < -1.5) olhar(p, -12, 0.6, 0);
      else olhar(p, velha.x, velha.y, velha.z);
      return;
    }
    case 'poe': {
      const nova = objetos.novas[i];
      if (!r || !t || !nova) return;
      const s = Math.sign(r.z);
      const larga = entre(u, t.assentou + 0.02, t.assentou + 0.45);
      const vem = entre(u, t.saiu, t.entrou);
      // Na hora de encaixar os braços fazem parte do caminho.
      const empurra = entre(u, t.entrou, t.assentou);
      const x = lerp(nova.x + 0.42, onde.x, larga);
      const z = lerp(
        Math.abs(nova.z) + lerp(0.28, 0.14, vem) + 0.2 * empurra,
        Math.abs(onde.z) + 0.2,
        larga,
      );
      corpo(p, x, s * z, rumoPara(nova.x - x, nova.z - s * z), lerp(0.69, 0.9, larga), 0);
      p.rumo = giro(p.rumo, onde.rumo, larga);
      p.inclina = lerp(lerp(0.8, 0.9, vem), 0.15, larga);
      emPe(p, 0.18, 0.14);
      noPneu(p, nova, r.raio, 1, s, BAIXO, lerp(0.08, -0.1, vem));
      // Soltou: as mãos sobem para mostrar que a roda está no lugar.
      maosAFrente(p, 0.38, 1.25, 0.24, larga);
      if (u < -1.5) olhar(p, -12, 0.6, 0);
      else olhar(p, r.x, r.y, r.z);
      return;
    }
    case 'macaco-frente':
      atrasDoMacaco(p, objetos.macacoFrente);
      olhar(p, 1.5, 0.4, 0);
      return;
    case 'macaco-tras':
      atrasDoMacaco(p, objetos.macacoTras);
      olhar(p, NO_CARRO.macacoTras.x, 0.4, 0);
      return;
    case 'estabiliza': {
      const { estabiliza: e } = NO_CARRO;
      const solta = q.desce === undefined ? 0 : entre(u, q.desce, q.desce + 0.25);
      const segura = entre(u, -0.05, 0.1) * (1 - solta);
      const z = lerp(Math.abs(onde.z) + 0.1, 1.14, segura);
      corpo(p, onde.x, posto.lado * z, onde.rumo, lerp(0.9, 0.84, segura), lerp(0.15, 0.8, segura));
      emPe(p, 0.2, 0.12);
      const y = e.y + (q.frente + q.tras) / 2;
      por(aqui, e.x - 0.17, y, posto.lado * e.z);
      por(ali, e.x + 0.17, y, posto.lado * e.z);
      duasMaos(p, aqui, ali);
      maosAFrente(p, 0.42, 1.1, 0.2, 1 - segura);
      olhar(p, 0, 0.7, 0);
      return;
    }
    case 'asa': {
      const { flap } = NO_CARRO;
      const mexe = entre(u, 0.1, 0.35) * (1 - entre(u, 0.95, 1.25));
      const levanta = q.liberado === undefined ? 0 : entre(u, q.liberado + 0.2, q.liberado + 0.8);
      corpo(p, onde.x, onde.z, onde.rumo, 0, lerp(0.35, 1, mexe) * (1 - levanta));
      ajoelhar(p, 1 - levanta);
      doCorpo(p, 0.32, p.y + 0.12, 0.12, p.maoD);
      doCorpo(p, 0.26, p.y + 0.12, -0.12, p.maoE);
      p.maoD.x = lerp(p.maoD.x, flap.x, mexe);
      p.maoD.y = lerp(p.maoD.y, flap.y + q.frente, mexe);
      p.maoD.z = lerp(p.maoD.z, posto.lado * flap.z, mexe);
      if (u < -1.5) olhar(p, -12, 0.6, 0);
      else olhar(p, flap.x, flap.y, posto.lado * flap.z);
      return;
    }
    case 'reserva': {
      const macaco = objetos.reservas[posto.id.endsWith('frente') ? 0 : 1];
      corpo(p, onde.x, onde.z, onde.rumo, EM_PE, 0.12);
      emPe(p, 0.16, 0.08);
      if (macaco) noCabo(p, macaco);
      olhar(p, 0, 0.6, 0);
      return;
    }
    default: {
      // Chefe e vigia: em pé, uma mão no rádio; o chefe levanta o braço quando libera.
      corpo(p, onde.x, onde.z, onde.rumo, EM_PE, 0.05);
      emPe(p, 0.17);
      const sinal =
        posto.funcao === 'chefe' && q.saiu !== undefined
          ? entre(u, q.saiu - 0.05, q.saiu + 0.15) * (1 - entre(u, q.saiu + 0.9, q.saiu + 1.2))
          : 0;
      doCorpo(p, 0.12, 1.5, -0.2, p.maoE);
      doCorpo(p, lerp(0.3, 0.25, sinal), lerp(1.12, 1.95, sinal), 0.22, p.maoD);
      if (posto.funcao === 'vigia' && !(u > -0.5 && !q.verde)) olhar(p, -30, 1, 0);
      else olhar(p, 0, 0.6, 0);
    }
  }
}

const andando = criarPose();
/** Comprimento de um passo (m) e quanto o pé sobe. */
const PASSO = 0.72;
function passada(p: Pose, pe: Ponto, mao: Ponto, lado: 1 | -1, fase: number) {
  const balanco = Math.sin(fase);
  doCorpo(p, (balanco * PASSO) / 2, TORNOZELO + 0.13 * Math.max(0, Math.cos(fase)), lado * 0.1, pe);
  // O braço vai ao contrário da perna.
  doCorpo(p, 0.08 - balanco * 0.24, 0.98 + 0.05 * Math.abs(balanco), lado * 0.27, mao);
}
function andar(posto: Posto, c: Caminho, cx: Contexto, p: Pose) {
  corpo(p, c.x, c.z, c.rumo, EM_PE - 0.02, 0.14);
  const fase = (c.andou / PASSO) * Math.PI;
  passada(p, p.peE, p.maoE, -1, fase);
  passada(p, p.peD, p.maoD, 1, fase + Math.PI);
  p.y += 0.025 * Math.abs(Math.cos(fase));
  p.pontaE = 0.35 * Math.max(0, -Math.sin(fase));
  p.pontaD = 0.35 * Math.max(0, Math.sin(fase));
  doCorpo(p, 6, 1.5, 0, p.olha);
  // Quem leva alguma coisa fica com as mãos nela.
  const { objetos: o } = cx;
  const i = posto.roda ?? 0;
  const raio = cx.rodas[i]?.raio ?? 0.36;
  const pistola = o.pistolas[i];
  const velha = o.velhas[i];
  const nova = o.novas[i];
  if (posto.funcao === 'pistola' && pistola) {
    pontoDo(pistola, NA_PISTOLA[0], p.maoD);
    pontoDo(pistola, NA_PISTOLA[1], p.maoE);
  } else if (posto.funcao === 'tira' && velha?.visivel) {
    p.inclina = 0.5;
    p.y = 0.86;
    // As mãos seguem o corpo, não o pneu: assim elas não trocam de lado quando ele vira.
    doCorpo(p, 0.5, raio * 2, 0.12, p.maoD);
    doCorpo(p, 0.5, raio * 2, -0.12, p.maoE);
  } else if (posto.funcao === 'poe' && nova?.visivel) {
    doCorpo(p, 0.45, nova.y - raio * 0.7, 0.2, p.maoD);
    doCorpo(p, 0.45, nova.y - raio * 0.7, -0.2, p.maoE);
  } else if (posto.funcao === 'macaco-frente') noCabo(p, o.macacoFrente);
  else if (posto.funcao === 'macaco-tras') noCabo(p, o.macacoTras);
  else if (posto.funcao === 'reserva') {
    const macaco = o.reservas[posto.id.endsWith('frente') ? 0 : 1];
    if (macaco) noCabo(p, macaco);
  }
}

/** A pose de uma pessoa agora: no posto, andando, ou no meio dos dois. */
export function posar(posto: Posto, onde: OndeEsta, c: Caminho, cx: Contexto, p: Pose) {
  if (c.andando < 1) noPosto(posto, onde, cx, p);
  if (c.andando <= 0) return p;
  andar(posto, c, cx, andando);
  return misturarPose(p, andando, c.andando);
}
