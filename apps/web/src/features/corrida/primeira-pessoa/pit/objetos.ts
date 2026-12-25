// Pit stop em 3D: onde está cada pistola, roda e macaco em `u`. Os objetos vêm antes das
// pessoas: a mão segue a ferramenta (pessoas.ts), nunca o contrário.
import { cl, chega, entre, lerp } from './contas';
import { NO_CARRO, PORCA_PARA_DENTRO } from './pontos';
import type { Caminho } from './postos';
import { indiceDo } from './postos';
import {
  CANTOS,
  type ObjetoNoBox,
  type ObjetosDoBox,
  type QuadroDoPit,
  type RodaNoBox,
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
function carregar(o: ObjetoNoBox, c: Caminho, frente: number, y: number, rumo: number) {
  const w = c.andando;
  if (w <= 0) return;
  o.x = lerp(o.x, c.x + Math.cos(c.rumo) * frente, w);
  o.y = lerp(o.y, y, w);
  o.z = lerp(o.z, c.z - Math.sin(c.rumo) * frente, w);
  o.rumo += Math.atan2(Math.sin(rumo - o.rumo), Math.cos(rumo - o.rumo)) * w;
  o.arfa *= 1 - w;
}

/** Quanto a roda sai do cubo antes de andar de lado (m). */
const FORA = 0.47;
/** De lado, até onde a velha vai (para trás) e de onde a nova vem (para a frente e para fora). */
const AO_LADO = 0.82;
const ESPERA = { lado: 0.62, fora: 0.42 };
/** Um momento que não chega, para as contas com o que ainda não aconteceu. */
const AINDA_NAO = 1e6;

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
    // Trabalho feito: levanta com a pistola na mão.
    const pronto = entre(u, solto + 0.45, solto + 1);
    const espera = 0.78;
    pistola.x = r.x;
    pistola.y = lerp(0.74 + 0.3 * pronto, alto, naPorca);
    pistola.z = s * lerp(z + espera, r.face - PORCA_PARA_DENTRO, naPorca);
    pistola.rumo = (s * Math.PI) / 2;
    pistola.arfa = 0.5 * (1 - naPorca);
    pistola.acao = (u >= t.encosta && u < t.solta) || (u >= t.assentou + 0.05 && u < solto) ? 1 : 0;
    pistola.visivel = true;

    // A velha: sai reto do cubo, vai para trás da roda e fica em pé no chão, com quem tirou.
    const rumo = s > 0 ? 0 : Math.PI;
    const saiu = entre(u, t.solta, t.saiu);
    const deLado = entre(u, t.saiu - 0.02, t.assentou + 0.04);
    velha.visivel = u >= t.solta;
    velha.x = r.x - AO_LADO * deLado;
    velha.y = lerp(alto, r.raio, entre(u, t.saiu, t.assentou + 0.2));
    velha.z = s * (z + FORA * saiu + 0.3 * deLado);
    velha.rumo = rumo;
    velha.arfa = 0;

    // A nova: espera na mão, na frente da roda, e entra pelo mesmo caminho.
    const vem = entre(u, t.saiu - 0.02, t.entrou);
    const encaixa = chega((u - t.entrou) / Math.max(1e-4, t.assentou - t.entrou));
    nova.visivel = u < t.assentou;
    nova.x = r.x + ESPERA.lado * (1 - vem);
    nova.y = lerp(r.raio + 0.14, alto, vem);
    nova.z = s * (z + (FORA + ESPERA.fora * (1 - vem)) * (1 - encaixa));
    nova.rumo = rumo;
    nova.arfa = 0;

    const cPistola = caminhos[DONOS.pistola[i] ?? 0];
    const cTira = caminhos[DONOS.tira[i] ?? 0];
    const cPoe = caminhos[DONOS.poe[i] ?? 0];
    if (cPistola) carregar(pistola, cPistola, 0.45, 0.95, cPistola.rumo);
    // O eixo do pneu fica atravessado no caminho: ele rola (a velha) ou vai no colo (a nova).
    // O giro é sempre o mesmo quarto de volta; atrás do rumo da pessoa ele daria a volta num quadro.
    if (cTira) carregar(velha, cTira, 0.55, r.raio, rumo + Math.PI / 2);
    if (cPoe) carregar(nova, cPoe, 0.5, 0.95, rumo + Math.PI / 2);
  });

  // Macaco da frente: o bico encosta nele. No meio da parada o cabo já está de lado e, quando
  // o carro desce, ele sai do caminho para o lado da garagem.
  const { macacoFrente: mf, macacoTras: mt } = o;
  const gira = entre(u, 0.5, 1.3);
  const sai =
    q.desce === undefined ? 0 : entre(u, q.desce + 0.08, (q.liberado ?? q.desce + 0.22) + 0.32);
  mf.x = NO_CARRO.macacoFrente.x + 1.0 * sai;
  mf.y = 0;
  mf.z = garagem * 1.75 * sai;
  mf.rumo = Math.PI - garagem * 0.75 * gira;
  mf.arfa = 0;
  mf.acao = u > 0 ? cl(q.frente / 0.06) : 0;
  // Macaco de trás: entra atrás do carro que chega e fica (o carro sai para a frente).
  const entra = entre(u, -0.5, 0.02);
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
