// Pit stop em 3D: o jeito de o carro chegar, parar e arrancar. O motor da corrida diz onde ele
// está e para onde aponta; aqui se diz só como a carroceria e as rodas mexem por cima disso.
// Nada volta para o motor. Conta pura do quadro: pausar, acelerar e voltar dão a mesma imagem.
import { cl, entre } from './contas';
import { DESCIDA } from './tempo';
import type { QuadroDoPit } from './tipos';

export interface GingaDoCarro {
  /** Bico para cima (rad), rolagem (rad, como rotation.x) e quanto a carroceria sobe (m). */
  arfa: number;
  rola: number;
  sobe: number;
  /** A traseira que escapa: giro em volta do eixo da frente (rad, como rotation.y). */
  guina: number;
  /** Roda da frente (rad, como rotation.y). */
  esterco: number;
  /** Quanto as rodas de trás já giraram em falso (rad). */
  patinou: number;
  /** As rodas da frente travadas na freada final. */
  travada: boolean;
}
export const criarGinga = (): GingaDoCarro => ({
  arfa: 0,
  rola: 0,
  sobe: 0,
  guina: 0,
  esterco: 0,
  patinou: 0,
  travada: false,
});

/** Vai e volta uma vez entre `a` e `b`, sem canto nas pontas. */
const lombada = (u: number, a: number, b: number) => Math.sin(Math.PI * cl((u - a) / (b - a))) ** 2;

/** As rodas da frente travam um instante antes de parar (s). */
const TRAVA = { de: -0.62, ate: -0.34 };
/** Mergulho da freada e agachada da arrancada (rad), e onde a carroceria gira (m do meio). */
const MERGULHO = 0.019;
const AGACHA = 0.02;
const GIRA_EM = 1.25;
/** Por quanto tempo as rodas de trás patinam depois de o carro andar (s). */
export const PATINA = 1.1;

/** `calmo` (movimento reduzido): sem o tremor antes de sair. */
export function gingar(q: QuadroDoPit, garagem: 1 | -1, g: GingaDoCarro, calmo = false) {
  const { u, desce, saiu } = q;
  // Entra na vaga: vira para a garagem, desfaz e chega com a roda reta.
  const entra = lombada(u, -1.85, -1.3);
  const desfaz = lombada(u, -1.3, -0.12);
  // Freia de bico baixo; ao parar a mola devolve e a carroceria balança até sossegar.
  const freia = entre(u, -1.35, -0.4);
  const mola = u <= 0 ? 1 : Math.exp(-4.5 * u) * Math.cos(15 * u) * (1 - entre(u, 0.3, 0.6));
  const mergulho = MERGULHO * freia * mola;
  const t = saiu === undefined ? -1 : u - saiu;
  // Senta na traseira ao arrancar e levanta quando o pneu pega.
  const senta = AGACHA * entre(t, 0, 0.2) * (1 - entre(t, 0.9, 1.9));
  // Já no chão, com o motor cheio, ele vibra até o verde.
  const noChao = desce === undefined ? 0 : entre(u, desce + DESCIDA * 0.7, desce + DESCIDA);
  const treme = calmo || t > 0.3 ? 0 : noChao * (1 - entre(t, 0, 0.3));
  g.arfa = senta - mergulho + 0.0014 * treme * Math.sin(u * 163);
  g.sobe = GIRA_EM * (senta + mergulho) + 0.0035 * treme * Math.sin(u * 131);
  g.rola =
    garagem * (0.012 * (desfaz - entra) + 0.01 * (lombada(t, 0.1, 1.5) - lombada(t, 1.4, 2.3)));
  g.guina = t <= 0 ? 0 : 0.05 * Math.sin(t * 8.5) * Math.exp(-1.5 * t) * (1 - entre(t, 1, 1.8));
  // Na saída a roda da frente aponta para fora da vaga e corrige a traseira.
  g.esterco =
    garagem *
      (0.26 * desfaz - 0.17 * entra + 0.2 * lombada(t, 0.1, 1.5) - 0.13 * lombada(t, 1.4, 2.3)) -
    2 * g.guina;
  g.patinou = t <= 0 ? 0 : 24 * (1 - Math.exp(-2.2 * t));
  g.travada = u > TRAVA.de && u < TRAVA.ate;
  return g;
}
