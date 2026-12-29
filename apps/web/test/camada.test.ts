import { describe, expect, it } from 'vitest';
import {
  camadaDoAdesivo,
  FORA_DA_CAMADA,
  LADO,
  marcarCarenagem,
  SEM_MEDIDA,
  type Superficie,
} from '../src/features/garagem/camada';
import { projetar } from '../src/features/garagem/projecao';

type Ponto = readonly [number, number, number];

/** Uma chapa virada para cima, feita de quadradinhos, com a altura que a conta der. */
function chapa(
  [x0, x1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  altura: (x: number, z: number) => number,
): Superficie {
  const partes = 24;
  const pontos: number[] = [];
  const canto = (i: number, j: number): Ponto => {
    const x = x0 + ((x1 - x0) * i) / partes;
    const z = z0 + ((z1 - z0) * j) / partes;
    return [x, altura(x, z), z];
  };
  for (let i = 0; i < partes; i += 1) {
    for (let j = 0; j < partes; j += 1) {
      const [a, b, c, d] = [
        canto(i, j),
        canto(i + 1, j),
        canto(i + 1, j + 1),
        canto(i, j + 1),
      ] as const;
      pontos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const direcoes = new Int8Array((pontos.length / 3) * 4);
  for (let i = 0; i < direcoes.length; i += 4) direcoes[i + 1] = 127;
  return { pontos: new Float32Array(pontos), direcoes, indice: null };
}

const caixa = projetar({ ponto: [0, 0.6, 0], normal: [0, 1, 0], tamanho: 1, giro: 0 }, 1);
const alturaEm = (camada: Float32Array, u: number, v: number) =>
  camada[Math.floor((v + 0.5) * LADO) * LADO + Math.floor((u + 0.5) * LADO)] as number;

describe('o adesivo fica na peça em que foi colado', () => {
  // A carenagem de cima acaba no meio do adesivo; o assoalho segue por baixo.
  const deCima = chapa([-2, 0.2], [-1, 1], () => 0.6);
  const assoalho = chapa([-2, 2], [-1, 1], () => 0.45);

  it('não desce para a peça de baixo na beirada', () => {
    const camada = camadaDoAdesivo([assoalho, deCima], caixa);
    const valores = new Set([...camada].map((valor) => Math.round(valor * 100) / 100));
    expect(valores).toEqual(new Set([0, FORA_DA_CAMADA]));
    // Uma parte do adesivo passa da peça: ali ele não aparece.
    const fora = [...camada].filter((valor) => valor === FORA_DA_CAMADA).length;
    expect(fora / camada.length).toBeGreaterThan(0.2);
    expect(fora / camada.length).toBeLessThan(0.35);
  });

  it('acompanha a curva da carroceria', () => {
    const curva = chapa([-1, 1], [-1, 1], (x, z) => 0.6 - (x * x + z * z) * 0.6);
    const camada = camadaDoAdesivo([curva], caixa);
    expect([...camada].every((valor) => valor !== FORA_DA_CAMADA)).toBe(true);
    expect(alturaEm(camada, 0, 0)).toBeCloseTo(0, 2);
    expect(alturaEm(camada, 0.45, 0)).toBeLessThan(-0.1);
  });

  it('passa por cima da fresta entre dois painéis', () => {
    const outro = chapa([0.22, 2], [-1, 1], () => 0.6);
    const camada = camadaDoAdesivo([deCima, outro, assoalho], caixa);
    expect([...camada].every((valor) => Math.abs(valor) < 0.01)).toBe(true);
  });

  it('sem carro por perto, não esconde o adesivo', () => {
    expect(camadaDoAdesivo([], caixa).every((valor) => valor === SEM_MEDIDA)).toBe(true);
  });
});

describe('o carbono que entra na pintura', () => {
  const aVista = ({ direcoes }: Superficie) =>
    direcoes.filter((_, i) => i % 4 === 3).filter((valor) => valor > 0).length;

  it('é só o da carenagem à vista: nem o que está por baixo, nem assoalho, nem asa', () => {
    const tampa = chapa([-1.1, -0.2], [-0.2, 0.2], () => 0.9);
    const porBaixo = chapa([-1, -0.3], [-0.1, 0.1], () => 0.7);
    const assoalho = chapa([-1.5, 1.5], [-0.7, 0.7], () => 0.1);
    const asa = chapa([-2.4, -2], [-0.5, 0.5], () => 0.9);
    const todas = [tampa, porBaixo, assoalho, asa];
    marcarCarenagem(todas, todas);
    expect(aVista(tampa)).toBe(tampa.pontos.length / 3);
    expect(aVista(porBaixo)).toBe(0);
    expect(aVista(assoalho)).toBe(0);
    expect(aVista(asa)).toBe(0);
  });
});
