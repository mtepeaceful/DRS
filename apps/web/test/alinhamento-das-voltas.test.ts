import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALINHAMENTO_DAS_VOLTAS, CIRCUITOS_DA_CORRIDA, VOLTAS_DE_REFERENCIA } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { perfilFisico } from '../src/features/corrida/primeira-pessoa/fisica';
import { alturaDaPista } from '../src/features/corrida/primeira-pessoa/relevo';
import { pistaDoCircuito } from '../src/features/corrida/pista';

/**
 * Casa a volta real (telemetria) com o desenho de cada pista: as curvas do
 * desenho (pela curvatura, a física antiga) com as freadas de verdade.
 * 1) o deslocamento da volta inteira que mais casa as duas curvas de velocidade;
 * 2) um ajuste fino em 16 nós (até ±3% da volta), liso.
 * Com GERAR=1 reescreve packages/contracts/src/alinhamento-das-voltas.ts.
 */
const B = 400;
const NOS = 16;

const normalizar = (a: readonly number[]) => {
  const l = a.map((x) => Math.log(Math.max(20, x)));
  const m = l.reduce((s, x) => s + x, 0) / l.length;
  const dp = Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / l.length) || 1;
  return l.map((x) => (x - m) / dp);
};
const em = (a: readonly number[], q: number) => {
  const n = a.length;
  const f = ((q % n) + n) % n;
  const i = Math.floor(f);
  const u = f - i;
  return (a[i] ?? 0) * (1 - u) + (a[(i + 1) % n] ?? 0) * u;
};

function alinhar(id: string) {
  const circuito = CIRCUITOS_DA_CORRIDA.find((c) => c.id === id);
  const ref = VOLTAS_DE_REFERENCIA[id];
  const pista = pistaDoCircuito(id);
  const t = pista?.tracado;
  if (!circuito || !ref || !t) return null;
  const { Y } = alturaDaPista(id, t.N, t.PASSO, t.X, t.Z);
  const antigo = perfilFisico({ ...t, ...t.LINHA_DO_ALINHAMENTO }, circuito.tempoDaVolta, 330, Y);
  const jogo = Array.from({ length: B }, (_, b) => {
    let s = 0;
    const de = Math.floor((b / B) * t.N);
    const ate = Math.max(de + 1, Math.floor(((b + 1) / B) * t.N));
    for (let i = de; i < ate; i += 1) s += antigo.kmh[i] ?? 0;
    return s / (ate - de);
  });
  const g = normalizar(jogo);
  const r = normalizar(Array.from({ length: B }, (_, i) => em(ref.kmh, (i / B) * ref.kmh.length)));
  let melhor = -Infinity;
  let desloc = 0;
  for (let s = 0; s < B; s += 1) {
    let c = 0;
    for (let i = 0; i < B; i += 1) c += (g[i] ?? 0) * (r[(i + s) % B] ?? 0);
    if (c > melhor) {
      melhor = c;
      desloc = s;
    }
  }
  const brutos: number[] = [];
  for (let k = 0; k < NOS; k += 1) {
    const centro = (k * B) / NOS;
    let bom = -Infinity;
    let ajuste = 0;
    for (let o = -12; o <= 12; o += 1) {
      let c = -Math.abs(o) * 0.3;
      for (let d = -20; d <= 20; d += 1) {
        const i = (centro + d + B) % B;
        c += (g[i] ?? 0) * em(r, i + desloc + o);
      }
      if (c > bom) {
        bom = c;
        ajuste = o;
      }
    }
    brutos.push(ajuste);
  }
  const lisos = brutos.map(
    (_, k) =>
      ((brutos[(k - 1 + NOS) % NOS] ?? 0) + 2 * (brutos[k] ?? 0) + (brutos[(k + 1) % NOS] ?? 0)) /
      4,
  );
  return {
    inicio: Number(((desloc + (lisos[0] ?? 0)) / B).toFixed(4)),
    ajustes: lisos.map((x) => Number((x / B).toFixed(4))),
    correlacao: melhor / B,
  };
}

describe('alinhamento da volta real com o desenho', () => {
  it('cada pista com telemetria está alinhada (e o arquivo está em dia)', () => {
    const novos: Record<string, { inicio: number; ajustes: number[] }> = {};
    for (const id of Object.keys(VOLTAS_DE_REFERENCIA)) {
      const a = alinhar(id);
      if (!a) continue;
      novos[id] = { inicio: a.inicio, ajustes: a.ajustes };
    }
    if (process.env.GERAR) {
      const linhas = Object.entries(novos).map(
        ([id, a]) => `  ${id}: { inicio: ${a.inicio}, ajustes: [${a.ajustes.join(', ')}] },`,
      );
      writeFileSync(
        resolve(process.cwd(), '../../packages/contracts/src/alinhamento-das-voltas.ts'),
        [
          '// Gerado por `GERAR=1 pnpm --filter @drs/web exec vitest run test/alinhamento-das-voltas.test.ts`.',
          '// Onde a volta do jogo começa na volta real (fração da distância real) e os ajustes',
          '// de cada trecho (16 nós, fração da volta) que casam as curvas do desenho com as reais.',
          '',
          'export const ALINHAMENTO_DAS_VOLTAS: Record<string, { inicio: number; ajustes: readonly number[] }> = {',
          ...linhas,
          '};',
          '',
        ].join('\n'),
      );
      return;
    }
    for (const [id, a] of Object.entries(novos)) {
      const guardado = ALINHAMENTO_DAS_VOLTAS[id];
      expect(guardado, id).toBeDefined();
      expect(Math.abs((guardado?.inicio ?? 0) - a.inicio), id).toBeLessThan(0.004);
    }
  }, 120_000);
});
