import { CIRCUITOS_DA_CORRIDA } from '@drs/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  circuitosComAcervo,
  comListaPropria,
  equipesComAcervo,
  historiaComAcervo,
} from '../../src/application/acervo/com-acervo.js';
import { AcervoF1db } from '../../src/infra/acervo/acervo-f1db.js';
import { configuracaoDeTeste } from '../support/configuracao.js';

const acervo = new AcervoF1db();
const foraDoAr = () => Promise.reject(new Error('fora do ar'));

describe('AcervoF1db', () => {
  it('tem todas as pistas do calendário, com o traçado', () => {
    const semPista = CIRCUITOS_DA_CORRIDA.map(({ id }) => id).filter((id) => !acervo.circuito(id));

    expect(semPista).toEqual([]);
  });

  it('bate com números conhecidos da história', () => {
    const { ate, periodos } = acervo.recordes();
    const geral = periodos.find(({ decada }) => decada === null);

    expect(ate.ano).toBe(2026);
    expect(geral?.pilotos.vitorias[0]).toMatchObject({ id: 'hamilton' });
    expect(geral?.pilotos.voltasRapidas[0]).toMatchObject({
      id: 'michael_schumacher',
      valor: 77,
    });
    expect(geral?.pilotos.grandChelem[0]).toMatchObject({ id: 'clark', valor: 8 });
    expect(geral?.pilotos.vitoriasSeguidas[0]).toMatchObject({ id: 'max_verstappen', valor: 10 });
    expect(acervo.carreira('senna')).toMatchObject({ corridas: 161, vitorias: 41, poles: 65 });
  });

  it('a tabela de recordes e a ficha contam a mesma coisa', () => {
    const geral = acervo.recordes().periodos.find(({ decada }) => decada === null);

    for (const { id, valor } of geral?.pilotos.poles ?? []) {
      expect(acervo.carreira(id ?? '')?.poles, id ?? '').toBe(valor);
    }

    for (const { id, valor } of geral?.equipes.vitorias ?? []) {
      expect(acervo.numerosDaEquipe(id ?? '')?.vitorias, id ?? '').toBe(valor);
    }
  });

  it('guarda a linhagem, os parentes e os traçados', () => {
    expect(acervo.equipe('mercedes')?.linhagem.map(({ nome }) => nome)).toEqual([
      'Tyrrell',
      'BAR',
      'Honda',
      'Brawn',
      'Mercedes',
    ]);
    expect(acervo.piloto('max_verstappen')?.parentes).toContainEqual(
      expect.objectContaining({ id: 'verstappen', tipo: 'PARENT' }),
    );
    expect(acervo.circuito('silverstone')?.tracados.length).toBeGreaterThan(3);
    expect(acervo.piloto('ninguem')).toBeNull();
  });
});

describe('comListaPropria', () => {
  const propria = [{ id: 'a', nome: 'A' }];

  it('acrescenta só quem falta', async () => {
    const listar = comListaPropria(propria, async () => [
      { id: 'a', nome: 'Outro A' },
      { id: 'b', nome: 'B' },
    ]);

    expect(await listar()).toEqual([
      { id: 'a', nome: 'A' },
      { id: 'b', nome: 'B' },
    ]);
  });

  it('não espera a fonte lenta e não insiste numa fonte fora do ar', async () => {
    let agora = 0;
    const lenta = comListaPropria(propria, () => new Promise(() => undefined), { espera: 5 });
    const buscar = vi.fn(foraDoAr);
    const caida = comListaPropria(propria, buscar, { agora: () => agora });

    expect(await lenta()).toEqual(propria);
    expect(await caida()).toEqual(propria);
    await caida();
    expect(buscar).toHaveBeenCalledTimes(1);
    agora = 11 * 60_000;
    await caida();
    expect(buscar).toHaveBeenCalledTimes(2);
  });
});

describe('fontes com o acervo de reserva', () => {
  it('seguram as fichas quando a fonte externa cai', async () => {
    const historia = historiaComAcervo(
      { ...configuracaoDeTeste.historia, buscarCarreira: foraDoAr, listarPilotos: foraDoAr },
      acervo,
    );
    const equipes = equipesComAcervo({ listar: foraDoAr, numeros: foraDoAr }, acervo);
    const circuitos = circuitosComAcervo({ listar: foraDoAr, vencedores: foraDoAr }, acervo);

    expect((await historia.listarPilotos()).length).toBeGreaterThan(800);
    expect(await historia.buscarCarreira('senna')).toMatchObject({ vitorias: 41 });
    expect(await equipes.numeros('ferrari')).toMatchObject({ vitorias: 250 });
    expect((await circuitos.vencedores('interlagos')).length).toBeGreaterThan(30);
    await expect(historia.buscarCarreira('ninguem')).rejects.toThrow('fora do ar');
  });
});
