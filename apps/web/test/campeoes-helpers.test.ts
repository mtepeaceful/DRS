import { describe, expect, it } from 'vitest';
import { ehACampea, ehOCampeao } from '../src/features/campeonato/campeoes';

const campeoes = {
  ano: 2026,
  piloto: { id: 'antonelli', nome: 'Andrea Kimi Antonelli', equipe: 'Mercedes' },
  construtor: { id: 'mercedes', nome: 'Mercedes' },
};

describe('quem é campeão', () => {
  it('reconhece pelo id da Jolpica quando os dois lados têm id', () => {
    expect(ehOCampeao(campeoes, 'Outro nome', 'antonelli')).toBe(true);
    expect(ehOCampeao(campeoes, 'Andrea Kimi Antonelli', 'russell')).toBe(false);
    expect(ehACampea(campeoes, 'Mercedes', 'mercedes')).toBe(true);
  });

  it('sem id, compara o nome sem acento e sem maiúsculas', () => {
    expect(ehOCampeao(campeoes, 'andréa kimi antonelli')).toBe(true);
    expect(ehACampea(campeoes, 'Ferrari')).toBe(false);
  });

  it('sem campeões decididos, ninguém é campeão', () => {
    expect(ehOCampeao(null, 'Andrea Kimi Antonelli')).toBe(false);
    expect(ehACampea({ ...campeoes, construtor: null }, 'Mercedes')).toBe(false);
  });
});
