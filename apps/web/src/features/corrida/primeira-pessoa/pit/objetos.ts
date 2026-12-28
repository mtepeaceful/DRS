// Pit stop em 3D: onde está cada pistola, roda e macaco em `u`. Os objetos vêm antes das
// pessoas: a mão segue a ferramenta (pessoas.ts), nunca o contrário.
import { cl, chega, entre, giro, lerp } from './contas';
import { NO_CARRO, PORCA_PARA_DENTRO } from './pontos';
import type { Caminho } from './postos';
import { indiceDo } from './postos';
import {
  CANTOS,
  type ObjetoNoBox,
  type ObjetosDoBox,
  type QuadroDoPit,
  type RodaNoBox,
  type TempoDaRoda,
} from './tipos';

const objeto = (): ObjetoNoBox => ({
  x: 0,
  y: 0,
  z: 0,
  rumo: 0,
  arfa: 0,
  acao: 0,
  visivel: true,
});

export const criarObjetos = (): ObjetosDoBox => ({
  pistolas: CANTOS.map(objeto),
  velhas: CANTOS.map(objeto),
  novas: CANTOS.map(objeto),
  macacoFrente: objeto(),
  macacoTras: objeto(),
  reservas: [objeto(), objeto()],
});

/** O índice da pessoa de cada objeto (a ordem de POSTOS). */
export const DONOS = {
  pistola: CANTOS.map((c) => indiceDo(`pistola-${c}`)),
  tira: CANTOS.map((c) => indiceDo(`tira-${c}`)),
  poe: CANTOS.map((c) => indiceDo(`poe-${c}`)),
  macacoFrente: indiceDo('macaco-frente'),
  macacoTras: indiceDo('macaco-tras'),
  reservas: [indiceDo('reserva-frente'), indiceDo('reserva-tras')],
} as const;

/** Andando, o objeto vai junto da pessoa: `frente` metros à frente dela, na altura `y`. */
function carregar(o: ObjetoNoBox, c: Caminho, frente: number, y: number, rumo: number, arfa = 0) {
  const w = c.andando;
  if (w <= 0) return;
  o.x = lerp(o.x, c.x + Math.cos(c.rumo) * frente, w);
  o.y = lerp(o.y, y, w);
  o.z = lerp(o.z, c.z - Math.sin(c.rumo) * frente, w);
  o.rumo = giro(o.rumo, rumo, w);
  o.arfa = lerp(o.arfa, arfa, w);
  o.tomba = (o.tomba ?? 0) * (1 - w);
}

/** Quanto a roda sai do cubo antes de andar de lado (m). */
const FORA = 0.47;
/** De lado, até onde a velha vai (para trás) e de onde a nova vem (para a frente e para fora). */
export const AO_LADO = 0.82;
export const ESPERA = { lado: 0.62, fora: 0.42 };
/** Um momento que não chega, para as contas com o que ainda não aconteceu. */
const AINDA_NAO = 1e6;

/** Quem usa a pistola espera em pé e ajoelha quando o carro entra no pit lane. */
export const agachou = (u: number, i: number) =>
  entre(u, -4.6 + (i % 4) * 0.16, -3.7 + (i % 4) * 0.16);
/** Trabalho feito: a pistola sai, a mão sobe, e só depois ele levanta. */
export const levantou = (u: number, livre: number | undefined) =>
  livre === undefined ? 0 : entre(u, livre + 0.65, livre + 1.35);

/** Pneu preso: de tanto em tanto ele tira a pistola um palmo e soca de volta na porca. */
const SOCO = 0.85;
export function soco(u: number, { apertou, livre, presa }: TempoDaRoda) {
  if (!presa || apertou === undefined || livre === undefined || u < apertou || u >= livre) return 0;
  const inteiros = Math.floor((livre - apertou - 0.25) / SOCO);
  const t = (u - apertou) / SOCO;
  if (Math.floor(t) >= inteiros) return 0;
  const k = t - Math.floor(t);
  // Sai devagar e volta com tudo.
  return entre(k, 0.5, 0.78) * (1 - cl((k - 0.82) / 0.12) ** 2);
}
/** Quando cada soco pega na porca: `x` o primeiro, `y` o intervalo e `z` quantos (0 = nenhum). */
export function instantesDoSoco(
  { apertou, livre, presa }: TempoDaRoda,
  saida: { x: number; y: number; z: number },
) {
  const vale = presa && apertou !== undefined && livre !== undefined;
  saida.x = vale ? apertou + SOCO * 0.94 : AINDA_NAO;
  saida.y = SOCO;
  saida.z = vale ? Math.max(0, Math.floor((livre - apertou - 0.25) / SOCO)) : 0;
}
/** Está fazendo força no pneu preso (0 a 1). */
export const esforco = (u: number, { apertou, livre, presa }: TempoDaRoda) =>
  presa && apertou !== undefined && livre !== undefined
    ? entre(u, apertou + 0.05, apertou + 0.3) * (1 - entre(u, livre, livre + 0.12))
    : 0;

/** O coice da pistola quando a porca trava: num estalo, e volta devagar (0 a 1). */
export function coice(u: number, { apertou }: TempoDaRoda) {
  const t = apertou === undefined ? -1 : u - apertou;
  return t <= 0 || t >= 0.34 ? 0 : cl(t / 0.035) * (1 - cl((t - 0.035) / 0.305)) ** 2;
}

/** A batida que morre depressa: no contato, no encaixe, no chão. */
const batida = (t: number, hz: number, dura: number) =>
  t <= 0 || t >= dura ? 0 : Math.sin(t * hz * Math.PI * 2) * (1 - t / dura) ** 2;

/** O macaco da frente no meio da parada: quem segura fica de lado, fora da frente do carro. */
export const CABO_DE_LADO = 0.75;
export const GIRA = { de: 0.5, ate: 1.3 };
/** Com o colega no box os macacos esperam do lado da garagem e entram atrás dele. */
const ENCOSTADO = { x: 1.3, z: 1.55 };
/** Quando o macaco da frente entra: com o carro do colega já inteiro para lá dele. */
export const abreCaminho = (saiu: number) => Math.min(saiu + 1, -1.5);

export function moverObjetos(
  q: QuadroDoPit,
  rodas: readonly RodaNoBox[],
  garagem: 1 | -1,
  caminhos: readonly Caminho[],
  o: ObjetosDoBox,
) {
  const { u } = q;
  rodas.forEach((r, i) => {
    const t = q.rodas[i];
    const pistola = o.pistolas[i];
    const velha = o.velhas[i];
    const nova = o.novas[i];
    if (!t || !pistola || !velha || !nova) return;
    const s = Math.sign(r.z);
    const z = Math.abs(r.z);
    const alto = r.y + (r.x > 0 ? q.frente : q.tras);

    // A pistola: na porca, sai da frente enquanto a roda troca, volta e aperta.
    const solto = t.livre ?? AINDA_NAO;
    const volta = entre(u, t.entrou - 0.03, t.assentou + 0.05);
    const naPorca =
      entre(u, t.encosta - 0.3, t.encosta) * (1 - entre(u, t.solta, t.solta + 0.12)) +
      volta * (1 - entre(u, solto, solto + 0.25));
    const naMao = 1 - agachou(u, i);
    const pronto = Math.max(naMao, levantou(u, t.livre));
    const espera = 0.78;
    const socando = soco(u, t);
    pistola.acao =
      (u >= t.encosta && u < t.solta) || (u >= t.assentou + 0.05 && u < solto && socando < 0.05)
        ? 1
        : 0;
    // O tranco quando o soquete encosta, e o tremor do motor enquanto gira.
    const bate = batida(u - t.encosta, 9, 0.16) + batida(u - t.assentou - 0.05, 9, 0.16);
    const tranco = coice(u, t);
    const treme = pistola.acao * Math.sin(u * 190 + i) * naPorca;
    pistola.x = r.x;
    pistola.y = lerp(0.72 + 0.3 * pronto, alto, naPorca) + 0.003 * treme;
    pistola.z =
      s * (lerp(z + espera, r.face - PORCA_PARA_DENTRO, naPorca) + 0.13 * socando + 0.06 * tranco);
    pistola.rumo = (s * Math.PI) / 2;
    // Arma um pouco para cima antes de atacar a porca.
    const arma = entre(u, t.encosta - 0.55, t.encosta - 0.3) * (1 - naPorca);
    pistola.arfa =
      lerp(0.42 + 0.12 * arma, 0, cl(naPorca)) + 0.035 * bate + 0.006 * treme + 0.1 * tranco;
    pistola.visivel = true;

    // A velha: arranca do cubo, cai com o próprio peso para o lado de quem puxou e quica.
    const rumo = s > 0 ? 0 : Math.PI;
    const saiu = entre(u, t.solta, t.saiu);
    const deLado = entre(u, t.saiu - 0.02, t.assentou + 0.04);
    const pousa = t.assentou + 0.12;
    const cai = cl((u - t.saiu) / (pousa - t.saiu));
    velha.visivel = u >= t.solta;
    velha.x = r.x - AO_LADO * deLado;
    velha.y =
      lerp(alto, r.raio, cai * cai) + 0.045 * Math.abs(batida(u - pousa, 2.6, 0.55)) * cl(cai);
    velha.z = s * (z + FORA * saiu + 0.3 * deLado);
    velha.rumo = rumo;
    // No ar ela sai um pouco deitada para quem puxa; no chão ele a põe em pé e ela rola um tico.
    velha.tomba = 0.16 * entre(u, t.solta, t.saiu) * (1 - entre(u, pousa - 0.05, pousa + 0.35));
    velha.arfa = -s * 0.35 * entre(u, t.saiu, pousa + 0.3);

    // A nova: descansa no chão, sobe para a mão quando o carro chega e entra no cubo.
    const vem = entre(u, t.saiu - 0.02, t.entrou);
    const encaixa = chega((u - t.entrou) / Math.max(1e-4, t.assentou - t.entrou));
    const noAr = entre(u, -1.7, -0.75);
    nova.visivel = u < t.assentou;
    nova.x = r.x + ESPERA.lado * (1 - vem);
    nova.y = lerp(r.raio + 0.14 * noAr, alto, vem);
    nova.z = s * (z + (FORA + ESPERA.fora * (1 - vem)) * (1 - encaixa));
    nova.rumo = rumo;
    nova.arfa = 0;
    nova.tomba = 0.1 * noAr * (1 - entre(u, t.saiu, t.entrou));

    const cPistola = caminhos[DONOS.pistola[i] ?? 0];
    const cTira = caminhos[DONOS.tira[i] ?? 0];
    const cPoe = caminhos[DONOS.poe[i] ?? 0];
    if (cPistola) carregar(pistola, cPistola, 0.45, 0.98, cPistola.rumo, -0.3);
    // O eixo do pneu fica atravessado no caminho: ele rola (a velha) ou vai no colo (a nova).
    // O giro é sempre o mesmo quarto de volta; atrás do rumo da pessoa ele daria a volta num quadro.
    if (cTira) {
      const rola = Math.cos(rumo + Math.PI / 2 - cTira.rumo) > 0 ? -1 : 1;
      const jaRolou = (rola * cTira.andou) / r.raio;
      // Rola o que andou, em qualquer ponto da mistura entre parado e andando.
      const parada = velha.arfa;
      carregar(velha, cTira, 0.55, r.raio, rumo + Math.PI / 2);
      if (cTira.andando > 0) velha.arfa = parada + jaRolou;
    }
    if (cPoe) carregar(nova, cPoe, 0.5, 0.95, rumo + Math.PI / 2);
  });

  // Macaco da frente: o bico encosta nele. No meio da parada o cabo já está de lado e, quando
  // o carro desce, ele sai do caminho para o lado da garagem.
  const { macacoFrente: mf, macacoTras: mt } = o;
  const gira = entre(u, GIRA.de, GIRA.ate);
  const sai =
    q.desce === undefined ? 0 : entre(u, q.desce + 0.08, (q.liberado ?? q.desce + 0.22) + 0.32);
  const { colega } = q;
  const antes = colega && colega.chega < 0 ? abreCaminho(colega.saiu) : -AINDA_NAO;
  const depois = colega && colega.chega > 0 && q.saiu !== undefined ? q.saiu : AINDA_NAO;
  // O outro carro da equipe ainda está (ou vem vindo): os dois macacos ficam do lado.
  const encostado = 1 - entre(u, antes, antes + 1.1);
  mf.x = NO_CARRO.macacoFrente.x + 1.55 * sai + ENCOSTADO.x * encostado;
  mf.y = 0;
  mf.z = garagem * (1.45 * sai + ENCOSTADO.z * encostado);
  mf.rumo = Math.PI - garagem * CABO_DE_LADO * Math.max(gira, encostado);
  mf.arfa = 0;
  mf.acao = u > 0 ? cl(q.frente / 0.06) : 0;
  // Macaco de trás: entra atrás do carro que chega e fica (o carro sai para a frente).
  const entra = entre(u, -0.72, 0.02) * (1 - entre(u, depois + 0.25, depois + 0.95));
  mt.x = lerp(-3.2, NO_CARRO.macacoTras.x, entra);
  mt.y = 0;
  mt.z = garagem * 2.2 * (1 - entra);
  mt.rumo = garagem * 0.4 * (1 - entra);
  mt.arfa = 0;
  mt.acao = u > 0 ? cl(q.tras / 0.06) : 0;
  const cf = caminhos[DONOS.macacoFrente];
  const ct = caminhos[DONOS.macacoTras];
  if (cf) carregar(mf, cf, 1.5, 0, cf.rumo);
  if (ct) carregar(mt, ct, 1.5, 0, ct.rumo);
  o.reservas.forEach((m, i) => {
    const c = caminhos[DONOS.reservas[i] ?? 0];
    if (!c) return;
    m.x = c.x + Math.cos(c.rumo) * 1.5;
    m.y = 0;
    m.z = c.z - Math.sin(c.rumo) * 1.5;
    m.rumo = c.rumo;
    m.acao = 0;
  });
}
