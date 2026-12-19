/* eslint-disable @typescript-eslint/no-non-null-assertion, no-console -- gerador offline, roda à mão */
// Gera src/voltas-de-referencia.ts a partir da telemetria oficial (OpenF1, car_data)
// da volta da pole de cada pista.
// Uso: node scripts/voltas-de-referencia.ts <pasta com <id>.json do car_data>
// Cada <id>.json é a lista crua do car_data (speed, n_gear, brake, date) da volta.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A volta de cada pista: sessão do OpenF1, piloto, início e tempo da volta. */
const VOLTAS: Record<string, { sessao: number; piloto: string; inicio?: string; volta: number }> = {
  albert_park: {
    sessao: 11230,
    piloto: 'Russell',
    inicio: '2026-03-07T06:17:43.028',
    volta: 78.518,
  },
  shanghai: {
    sessao: 11241,
    piloto: 'Antonelli',
    inicio: '2026-03-14T07:57:40.679',
    volta: 92.064,
  },
  suzuka: { sessao: 11249, piloto: 'Antonelli', inicio: '2026-03-28T06:49:01.042', volta: 88.778 },
  // Bahrein e Jidá não correram em 2026: pole de 2025.
  bahrain: {
    sessao: 10010,
    piloto: 'Piastri (2025)',
    inicio: '2025-04-12T17:08:36.987',
    volta: 89.841,
  },
  jeddah: {
    sessao: 10018,
    piloto: 'Verstappen (2025)',
    inicio: '2025-04-19T18:08:31.365',
    volta: 87.294,
  },
  miami: { sessao: 11276, piloto: 'Antonelli', inicio: '2026-05-02T20:55:34.586', volta: 87.798 },
  villeneuve: {
    sessao: 11287,
    piloto: 'Russell',
    inicio: '2026-05-23T20:59:11.757',
    volta: 72.578,
  },
  monaco: { sessao: 11295, piloto: 'Antonelli', volta: 72.051 },
  catalunya: { sessao: 11303, piloto: 'Russell', inicio: '2026-06-13T15:10:01.229', volta: 74.679 },
  red_bull_ring: {
    sessao: 11311,
    piloto: 'Russell',
    inicio: '2026-06-27T14:59:40.658',
    volta: 66.113,
  },
  silverstone: { sessao: 11322, piloto: 'Antonelli', volta: 88.111 },
  spa: { sessao: 11330, piloto: 'Antonelli', volta: 104.361 },
  hungaroring: { sessao: 11338, piloto: 'Verstappen', volta: 77.207 },
  zandvoort: {
    sessao: 11349,
    piloto: 'Verstappen',
    inicio: '2026-08-22T14:55:02.026',
    volta: 71.163,
  },
  monza: { sessao: 11357, piloto: 'Gasly', volta: 81.786 },
  madring: {
    sessao: 11365,
    piloto: 'Verstappen',
    inicio: '2026-09-12T14:58:42.680',
    volta: 91.824,
  },
  baku: { sessao: 11373, piloto: 'Russell', inicio: '2026-09-25T13:02:17.911', volta: 102.526 },
  marina_bay: {
    sessao: 11384,
    piloto: 'Verstappen',
    inicio: '2026-10-10T14:19:02.216',
    volta: 91.373,
  },
  americas: {
    sessao: 11392,
    piloto: 'Antonelli',
    inicio: '2026-10-24T21:49:51.657',
    volta: 94.035,
  },
  rodriguez: {
    sessao: 11400,
    piloto: 'Hamilton',
    inicio: '2026-10-31T22:05:56.551',
    volta: 76.514,
  },
  // Classificação de Interlagos 2026 foi com chuva (87,5 s): TL3 no seco.
  interlagos: {
    sessao: 11407,
    piloto: 'Verstappen (TL3)',
    inicio: '2026-11-07T15:14:52.613',
    volta: 71.622,
  },
  vegas: { sessao: 11416, piloto: 'Antonelli', inicio: '2026-11-21T05:01:57.813', volta: 93.893 },
  losail: { sessao: 11424, piloto: 'Russell', inicio: '2026-11-28T18:51:42.792', volta: 81.695 },
  yas_marina: { sessao: 11432, piloto: 'Hadjar', inicio: '2026-12-05T14:58:04.405', volta: 83.956 },
};

const PONTOS = 200;

interface Amostra {
  date: string;
  speed: number;
  n_gear: number;
  brake: number;
}

const pasta = process.argv[2];
if (!pasta) throw new Error('Uso: node scripts/voltas-de-referencia.ts <pasta>');

const linhas: string[] = [];
for (const [id, info] of Object.entries(VOLTAS)) {
  const cru = JSON.parse(readFileSync(join(pasta, `${id}.json`), 'utf8')) as Amostra[];
  const zero = Date.parse(info.inicio ? `${info.inicio}Z` : cru[0]!.date);
  const t = cru.map((a) => (Date.parse(a.date) - zero) / 1000);
  // Velocidade no tempo (linear entre amostras), integrada de 0 ao fim da volta.
  const kmhEm = (s: number) => {
    let i = t.findIndex((x) => x > s);
    if (i <= 0) i = i === 0 ? 1 : t.length - 1;
    const a = cru[i - 1]!;
    const b = cru[i]!;
    const u = Math.min(1, Math.max(0, (s - t[i - 1]!) / (t[i]! - t[i - 1]! || 1)));
    return { kmh: a.speed + (b.speed - a.speed) * u, perto: u < 0.5 ? a : b };
  };
  const PASSO = 0.02;
  const passos = Math.round(info.volta / PASSO);
  const dist = [0];
  const amostras = [kmhEm(0)];
  for (let k = 1; k <= passos; k += 1) {
    const agora = kmhEm(k * PASSO);
    dist.push(dist[k - 1]! + (((amostras[k - 1]!.kmh + agora.kmh) / 2) * PASSO) / 3.6);
    amostras.push(agora);
  }
  const metros = dist.at(-1)!;
  const kmh: number[] = [];
  const marcha: number[] = [];
  const freio: number[] = [];
  let j = 0;
  for (let p = 0; p < PONTOS; p += 1) {
    const alvo = (p / PONTOS) * metros;
    while (j < passos && dist[j + 1]! < alvo) j += 1;
    const a = amostras[j]!;
    kmh.push(Math.round(a.kmh));
    marcha.push(a.perto.n_gear);
    freio.push(a.perto.brake > 0 ? 1 : 0);
  }
  linhas.push(
    `  ${id}: {`,
    `    fonte: 'OpenF1 car_data, sessão ${info.sessao}, ${info.piloto}',`,
    `    volta: ${info.volta},`,
    `    metros: ${Math.round(metros)},`,
    `    kmh: [${kmh.join(', ')}],`,
    `    marchas: '${marcha.join('')}',`,
    `    freio: '${freio.join('')}',`,
    `  },`,
  );
}

const texto = [
  '// Gerado por `node scripts/voltas-de-referencia.ts <pasta>`. Não editar à mão.',
  '// Telemetria oficial da volta da pole (OpenF1 car_data): km/h, marcha e freio',
  `// em ${PONTOS} pontos iguais de distância, a partir da linha de chegada.`,
  '',
  'export interface VoltaDeReferencia {',
  '  fonte: string;',
  '  /** Tempo da volta da pole (s). */',
  '  volta: number;',
  '  /** Metros andados na volta (integral da velocidade). */',
  '  metros: number;',
  '  kmh: readonly number[];',
  '  /** Marcha em cada ponto (um dígito por ponto). */',
  '  marchas: string;',
  '  /** 1 onde o piloto estava freando. */',
  '  freio: string;',
  '}',
  '',
  `export const PONTOS_DA_REFERENCIA = ${PONTOS};`,
  '',
  'export const VOLTAS_DE_REFERENCIA: Record<string, VoltaDeReferencia> = {',
  ...linhas,
  '};',
  '',
].join('\n');
writeFileSync(new URL('../src/voltas-de-referencia.ts', import.meta.url), texto);
console.log(`${Object.keys(VOLTAS).length} pistas`);
