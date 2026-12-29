import { describe, expect, it } from 'vitest';
import {
  atualizarTimers,
  CARROS,
  comTudoLiberado,
  COSMETICOS,
  inventarioVazio,
  nivelQueLibera,
  pilotoNovo,
  semEspera,
  semOEmprestado,
  slotsDoNivel,
  TOKENS,
} from '../src/index.js';

const AGORA = Date.UTC(2026, 11, 29, 18);

describe('god mode', () => {
  it('libera tudo o que existe nas listas do jogo', () => {
    const { colecao, piloto, pecas } = comTudoLiberado(inventarioVazio());

    const daColecao = [
      ...COSMETICOS.filter(({ gratis }) => !gratis),
      ...CARROS.filter(({ origem }) => origem !== 'base'),
    ];
    expect(Object.keys(colecao ?? {}).sort()).toEqual(daColecao.map(({ id }) => id).sort());
    expect(Object.keys(piloto?.tokens ?? {}).sort()).toEqual(TOKENS.map(({ id }) => id).sort());
    expect(Object.keys(pecas).length).toBeGreaterThan(20);
  });

  it('sem mudança, nada do emprestado fica guardado', () => {
    const antes = {
      ...inventarioVazio(),
      pecas: { 'motor:evolucao': 3 },
      piloto: { ...pilotoNovo(), trofeus: 2 },
    };
    const depois = semOEmprestado(antes, comTudoLiberado(antes));

    expect(depois.pecas).toEqual(antes.pecas);
    expect(depois.piloto).toEqual(antes.piloto);
    expect(depois.colecao).toEqual({});
  });

  it('guarda só o que a pessoa mudou', () => {
    const antes = inventarioVazio();
    const tudo = comTudoLiberado(antes);
    const depois = semOEmprestado(antes, {
      ...tudo,
      pecas: { ...tudo.pecas, 'motor:evolucao': 2 },
    });

    expect(depois.pecas).toEqual({ 'motor:evolucao': 2 });
  });

  it('os prêmios ficam sempre prontos', () => {
    const { diario } = atualizarTimers(inventarioVazio(), { usuario: 'u1', agora: AGORA });
    const pronto = semEspera({ ...diario, bauGratis: AGORA }, AGORA);

    expect(pronto.bauGratis).toBeNull();
    expect(pronto.contratos.patrocinador).toBe(false);
    expect(semEspera(pronto, AGORA)).toEqual(pronto);
  });

  it('abre todos os slots do piloto', () => {
    expect(nivelQueLibera(false, 1)).toBe(1);
    expect(slotsDoNivel(nivelQueLibera(true, 1))).toBe(slotsDoNivel(999));
  });
});
