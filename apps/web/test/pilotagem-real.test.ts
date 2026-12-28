import { CIRCUITOS_DA_CORRIDA, VOLTAS_DE_REFERENCIA, velocidadeMedia } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { marchaCerta } from '../src/features/corrida/primeira-pessoa/cambio';
import { pistaDoCircuito } from '../src/features/corrida/pista';

/**
 * A volta do jogo contra a telemetria real (pole de 2026): velocidade nas
 * curvas, número de freadas fortes, força da freada e marcha.
 */
const AMOSTRAS = 2000;

function voltaDoJogo(id: string) {
  const circuito = CIRCUITOS_DA_CORRIDA.find((c) => c.id === id);
  const pista = pistaDoCircuito(id);
  if (!circuito || !pista) throw new Error(id);
  const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
  const kmh = Array.from({ length: AMOSTRAS }, (_, k) =>
    pista.velocidadeNaVolta(pista.distanciaNoTempo(k / AMOSTRAS) % 1, media),
  );
  const dt = circuito.tempoDaVolta / AMOSTRAS;
  const g = kmh.map(
    (_, k) =>
      ((kmh[(k + 3) % AMOSTRAS] ?? 0) - (kmh[(k - 3 + AMOSTRAS) % AMOSTRAS] ?? 0)) /
      3.6 /
      (6 * dt) /
      9.81,
  );
  return { kmh, g, circuito };
}

/** Freadas que tiram pelo menos 60 km/h (50 contando do ponto em que já passou de −1,5 g). */
function freadasFortes(g: readonly number[], kmh: readonly number[]) {
  let freadas = 0;
  let entrada = 0;
  let freando = false;
  for (const [i, x] of g.entries()) {
    const v = kmh[i] ?? 0;
    if (!freando && x < -1.5) {
      freando = true;
      entrada = v;
    } else if (freando && x > -0.3) {
      freando = false;
      if (entrada - v >= 50) freadas += 1;
    }
  }
  return freadas;
}

/** Fração do TEMPO da volta real em que vale a condição (os pontos são de distância). */
function noTempoReal(id: string, vale: (kmh: number, marcha: number) => boolean) {
  const ref = VOLTAS_DE_REFERENCIA[id];
  if (!ref) return 0;
  let total = 0;
  let dentro = 0;
  for (const [i, v] of ref.kmh.entries()) {
    const peso = 1 / Math.max(20, v);
    total += peso;
    if (vale(v, Number(ref.marchas[i]))) dentro += peso;
  }
  return dentro / total;
}

/** Freadas da volta real que tiram pelo menos 60 km/h. */
function freadasReais(id: string) {
  const ref = VOLTAS_DE_REFERENCIA[id];
  if (!ref) return 0;
  const n = ref.kmh.length;
  let freadas = 0;
  for (let i = 0; i < n; i += 1) {
    if (ref.freio[i] !== '1' || ref.freio[(i - 1 + n) % n] === '1') continue;
    let menor = ref.kmh[i] ?? 0;
    for (let j = i; j < i + 25; j += 1) menor = Math.min(menor, ref.kmh[j % n] ?? 0);
    if ((ref.kmh[i] ?? 0) - menor >= 60) freadas += 1;
  }
  return freadas;
}

describe('pilotagem real (telemetria de 2026)', () => {
  for (const id of ['silverstone', 'monza', 'monaco', 'hungaroring', 'spa']) {
    it(`${id}: curvas, freadas e marchas como na volta real`, () => {
      const { kmh, g, circuito } = voltaDoJogo(id);
      const ref = VOLTAS_DE_REFERENCIA[id];
      if (!ref) throw new Error(id);
      const escala = ref.volta / circuito.tempoDaVolta;
      // A curva mais lenta da volta, na escala do tempo do jogo.
      const menorReal = Math.min(...ref.kmh) * escala;
      // (o desenho fecha um pouco mais as curvas; o carro nunca passa do que o raio aguenta)
      expect(Math.abs(Math.min(...kmh) - menorReal)).toBeLessThan(17);
      // E a marcha nela: a mesma da telemetria (±1).
      const marchaReal = Number(ref.marchas[ref.kmh.indexOf(Math.min(...ref.kmh))]);
      expect(Math.abs(marchaCerta(Math.min(...kmh)) - marchaReal)).toBeLessThanOrEqual(1);
      // Freadas fortes: as da volta real (±2), não uma em cada zigue-zague do desenho.
      expect(Math.abs(freadasFortes(g, kmh) - freadasReais(id))).toBeLessThanOrEqual(2);
      // Freio de 2026: de 3 a ~5 g no máximo.
      expect(Math.min(...g)).toBeGreaterThan(-5.8);
      expect(Math.min(...g)).toBeLessThan(-2.5);
      // O tempo abaixo de 120 km/h: o mesmo da volta real (±4% da volta).
      const devagar = kmh.filter((v) => v < 120 * escala).length / AMOSTRAS;
      const devagarReal = noTempoReal(id, (v) => v < 120);
      expect(Math.abs(devagar - devagarReal)).toBeLessThan(0.04);
    });
  }

  it('Silverstone: Maggotts/Becketts/Chapel de pé no fundo, sem 1ª nem 2ª', () => {
    const { kmh } = voltaDoJogo('silverstone');
    // Antes eram 18 freadas e curvas a 80–92 km/h em 1ª/2ª na volta.
    const emPrimeiraOuSegunda = kmh.filter((v) => marchaCerta(v) <= 2).length / AMOSTRAS;
    const real = noTempoReal('silverstone', (_, marcha) => marcha <= 2);
    expect(Math.abs(emPrimeiraOuSegunda - real)).toBeLessThan(0.05);
  });
});
