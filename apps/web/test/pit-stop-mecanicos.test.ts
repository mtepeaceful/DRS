import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PINTURAS } from '../src/features/garagem/pinturas';
import { MAOS, vestirEquipe } from '../src/features/corrida/primeira-pessoa/pit/corpo';
import { NO_REPOUSO, osso, OSSOS } from '../src/features/corrida/primeira-pessoa/pit/esqueleto';
import { modelarCorpo } from '../src/features/corrida/primeira-pessoa/pit/malha-do-corpo';
import { POSTOS } from '../src/features/corrida/primeira-pessoa/pit/postos';
import { coresDoUniforme } from '../src/features/corrida/primeira-pessoa/pit/uniforme';
import { NIVEIS_DA_CORRIDA } from '../src/features/corrida/primeira-pessoa/nivel-da-corrida';

// O jsdom não tem canvas: a folha do uniforme é conferida nos prints.
vi.mock('../src/features/corrida/primeira-pessoa/pit/uniforme', async (original) => ({
  ...(await original<object>()),
  materialDoUniforme: () => new THREE.MeshBasicMaterial(),
}));

const JEITOS = [...new Set(Object.values(MAOS))];
/** Triângulos por pessoa: são 22, e a sombra desenha todas de novo. */
const TETO = { leve: 3500, medio: 6000, alto: 9000, ultra: 17000 };

describe('o corpo dos mecânicos', () => {
  it.each(NIVEIS_DA_CORRIDA)('%s: malha inteira, presa aos ossos e dentro do teto', (nivel) => {
    for (const maos of JEITOS) {
      const g = modelarCorpo(nivel, maos);
      const pos = g.getAttribute('position');
      const pesos = g.getAttribute('skinWeight');
      const indices = g.getAttribute('skinIndex');
      expect((g.index?.count ?? 0) / 3).toBeLessThan(TETO[nivel]);
      expect(Array.from(pos.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
      for (let i = 0; i < pos.count; i += 1) {
        const soma = pesos.getX(i) + pesos.getY(i) + pesos.getZ(i) + pesos.getW(i);
        expect(Math.abs(soma - 1)).toBeLessThan(1e-3);
        expect(indices.getX(i)).toBeLessThan(OSSOS.length);
      }
      // Da sola no chão ao alto do capacete.
      g.computeBoundingBox();
      expect(Math.abs(g.boundingBox?.min.y ?? 1)).toBeLessThan(0.005);
      expect(g.boundingBox?.max.y).toBeGreaterThan(1.75);
      expect(g.boundingBox?.max.y).toBeLessThan(1.9);
      g.dispose();
    }
  });

  it('as faces olham para fora', () => {
    const g = modelarCorpo('alto', { E: 'solta', D: 'solta' });
    const malha = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    const alvos = ['quadril', 'peito', 'cabeca', 'antebracoE', 'canelaD'] as const;
    for (const nome of alvos)
      for (const [x, z] of [
        [1, 0.01],
        [-1, 0.01],
      ] as const) {
        const de = (NO_REPOUSO[osso(nome)] ?? new THREE.Vector3()).clone();
        de.add(new THREE.Vector3(x, 0.03, z));
        // Só acha a frente das faces: virada, a primeira batida seria do outro lado do corpo.
        const [primeira] = new THREE.Raycaster(de, new THREE.Vector3(-x, 0, 0)).intersectObject(
          malha,
        );
        expect(primeira?.distance).toBeLessThan(1);
      }
  });

  it('quem segura igual divide a mesma malha, e a equipe toda o mesmo material', () => {
    const corpoDe = vestirEquipe({ cor: '#ff8000', cor2: '#17171b', nivel: 'leve' });
    const corpos = POSTOS.map(corpoDe);
    expect(new Set(corpos.map((c) => c.geometria)).size).toBe(JEITOS.length);
    expect(new Set(corpos.map((c) => c.material)).size).toBe(1);
  });
});

describe('o uniforme', () => {
  const base = { cor: '#123456', cor2: '#17171b', nivel: 'alto' } as const;
  it.each(Object.keys(PINTURAS))('%s tem o seu', (equipe) => {
    expect(coresDoUniforme({ ...base, equipe }).nome).not.toBe('');
  });
  it('sem equipe conhecida, veste a cor do carro', () => {
    expect(coresDoUniforme(base).tronco).toBe('#123456');
    expect(coresDoUniforme({ ...base, equipe: 'kart:3' }).tronco).toBe('#123456');
  });
});
