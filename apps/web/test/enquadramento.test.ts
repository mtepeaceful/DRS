import { describe, expect, it } from 'vitest';
import { enquadrar, focoDaFoto } from '../src/shared/ui/enquadramento';

describe('Enquadramento dos retratos', () => {
  it('acha o ponto do rosto pelo endereço da página do Commons', () => {
    expect(
      focoDaFoto('https://commons.wikimedia.org/wiki/File:Rafael_C%C3%A2mara_in_2022.jpg'),
    ).toMatchObject({ x: 0.45, y: 0.335 });
    expect(focoDaFoto('https://commons.wikimedia.org/wiki/File:Desconhecida.jpg')).toBeUndefined();
  });

  it('aproxima a cabeça no círculo sem deixar sobra nas bordas', () => {
    const estilo = enquadrar({ x: 0.5, y: 0.2, altura: 0.3, proporcao: 0.75 }, 1, 0.78);
    const largura = Number.parseFloat(String(estilo.width));
    const altura = Number.parseFloat(String(estilo.height));
    const esquerda = Number.parseFloat(String(estilo.left));
    const topo = Number.parseFloat(String(estilo.top));

    expect(altura / largura).toBeCloseTo(1 / 0.75);
    expect(largura).toBeGreaterThan(100);
    expect(esquerda).toBeLessThanOrEqual(0);
    expect(topo).toBeLessThanOrEqual(0);
    expect(esquerda + largura).toBeGreaterThanOrEqual(100);
    expect(topo + altura).toBeGreaterThanOrEqual(100);
  });

  it('não amplia quando a cabeça já é grande e encosta no alto da foto', () => {
    const estilo = enquadrar({ x: 0.5, y: 0.1, altura: 0.6, proporcao: 0.75 }, 4 / 5, 0.5);

    expect(estilo).toMatchObject({ width: '100%', top: '0%' });
  });
});
