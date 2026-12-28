/**
 * A câmera do capacete: a cabeça do piloto. Ela deita para dentro da curva, olha para onde a
 * curva vai, cai para a frente na freada e pula na zebra. A T-Cam e a do halo ficam firmes no
 * carro; aqui quem balança é a pessoa.
 */
export interface ForcasNoPiloto {
  /** g de lado (+ = curva para a esquerda) e na reta (freada < 0). */
  gLado: number;
  gReta: number;
  /** Esterço das rodas (rad, + = esquerda). */
  esterco: number;
  /** A batida da zebra (−1 a 1; 0 = fora dela). */
  zebra: number;
}

export interface Cabeca {
  /** Quanto deita (rad, + = para a esquerda) e quanto vira o olhar (rad, + = esquerda). */
  deita: number;
  vira: number;
  /** Para a frente e para cima (m). */
  frente: number;
  cima: number;
  /** Para onde o olhar desce (rad, + = para baixo). */
  abaixa: number;
}

export const novaCabeca = (): Cabeca => ({ deita: 0, vira: 0, frente: 0, cima: 0, abaixa: 0 });

const prender = (v: number, max: number) => Math.max(-max, Math.min(max, v));

/** Um passo do pescoço. `calmo` (movimento reduzido): a cabeça não mexe. */
export function mexerCabeca(c: Cabeca, f: ForcasNoPiloto, dt: number, calmo = false) {
  const h = Math.min(dt, 0.05);
  const seguir = (de: number, alvo: number, rapidez: number) =>
    de + ((calmo ? 0 : alvo) - de) * Math.min(1, h * rapidez);
  // Até ~8° numa curva de 4 g ou mais.
  c.deita = seguir(c.deita, prender(f.gLado * 0.035, 0.14), 5);
  c.vira = seguir(c.vira, prender(f.esterco * 1.1, 0.3), 5);
  c.frente = seguir(c.frente, Math.max(-0.02, Math.min(0.045, -f.gReta * 0.011)), 7);
  c.abaixa = seguir(c.abaixa, Math.max(-0.012, Math.min(0.045, -f.gReta * 0.01)), 6);
  c.cima = seguir(c.cima, prender(f.zebra, 1) * 0.012, 22);
  return c;
}
