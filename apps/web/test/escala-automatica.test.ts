import { describe, expect, it } from 'vitest';
import { criarEscalaAutomatica } from '../src/features/corrida/primeira-pessoa/escala-automatica';

/** Uma placa de mentira: o quadro custa mais quanto maior a escala; a tela é de 60 Hz. */
function rodar(segundos: number, custoEm: (t: number, escala: number) => number, hz = 60) {
  const auto = criarEscalaAutomatica(60);
  let escala = 1;
  let t = 0;
  const mudancas: { t: number; escala: number }[] = [];
  while (t < segundos * 1000) {
    const vsync = 1000 / hz;
    t += Math.ceil(custoEm(t / 1000, escala) / vsync - 1e-9) * vsync;
    const ajuste = auto.quadro(t, escala < 1);
    if (ajuste === 'baixar') escala = Math.max(0.5, escala * 0.85);
    if (ajuste === 'subir') escala = Math.min(1, escala / 0.85);
    if (ajuste) mudancas.push({ t: t / 1000, escala });
  }
  return { escala, mudancas };
}

describe('a resolução que se ajusta sozinha', () => {
  it('não mexe em nada quando a placa dá conta', () => {
    expect(rodar(120, () => 10).mudancas).toEqual([]);
  });

  it('não conta os primeiros quadros, que sobem texturas', () => {
    expect(rodar(60, (t) => (t < 2.5 ? 60 : 10)).mudancas).toEqual([]);
  });

  it('volta à resolução cheia depois de uma hora pesada, numa tela de 60 Hz', () => {
    const r = rodar(120, (t) => (t > 5 && t < 9 ? 30 : 10));
    expect(r.mudancas.some((m) => m.escala < 1)).toBe(true);
    expect(r.escala).toBe(1);
  });

  it('numa placa fraca, tenta subir cada vez menos em vez de ficar indo e vindo', () => {
    // Só cabe em 60 quadros com a escala até 0,8.
    const { mudancas } = rodar(600, (_, escala) => (escala > 0.8 ? 20 : 14));
    const subidas = mudancas.filter((m, i) => i > 0 && m.escala > (mudancas[i - 1]?.escala ?? 1));
    expect(subidas.length).toBeGreaterThan(0);
    expect(subidas.length).toBeLessThanOrEqual(6);
  });
});
