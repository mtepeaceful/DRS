import { describe, expect, it } from 'vitest';
import {
  type ContratoDTO,
  contratoCumprido,
  contratosIniciais,
  sortearContrato,
} from '../src/contratos.js';
import { CIRCUITOS_DA_CORRIDA } from '../src/corrida.js';
import {
  DADOS_DAS_DIVISOES,
  DIVISOES_DA_CARREIRA,
  divisoesAte,
  gridDaDivisao,
  proximaDivisaoDaCarreira,
} from '../src/divisoes.js';
import { montagemPadrao } from '../src/garagem.js';
import { temporadaDoRival } from '../src/jornada.js';
import { bonusDaMaestria, comMaestria, GANHO_POR_NIVEL, maestriaDaPeca } from '../src/maestria.js';

const resultado = {
  posicao: 4,
  largou: 9,
  circuito: 'spa',
  choveu: true,
  voltaMaisRapida: false,
  ultrapassagens: 6,
  paradas: 1,
  abandonou: false,
  frenteDoRival: true,
  carros: 22,
};

describe('carreira em divisões', () => {
  it('sobe Kart → F4 → F3 → F2 → F1 e libera as anteriores', () => {
    expect(proximaDivisaoDaCarreira('kart')).toBe('f4');
    expect(proximaDivisaoDaCarreira('f2')).toBe('f1');
    expect(proximaDivisaoDaCarreira('f1')).toBeNull();
    expect(divisoesAte('f3')).toEqual(['kart', 'f4', 'f3']);
  });

  it('cada divisão tem o grid dela, na faixa de nota, com a pintura de uma equipe da F1', () => {
    for (const divisao of DIVISOES_DA_CARREIRA.filter((d) => d !== 'f1')) {
      const { grid, pinturas, nomesDasEquipes } = gridDaDivisao(divisao, 42);
      const [minima, maxima] = DADOS_DAS_DIVISOES[divisao].nota;
      expect(grid.pilotos.length).toBeGreaterThanOrEqual(18);
      expect(grid.pilotos.every((piloto) => piloto.id.startsWith(`${divisao}_`))).toBe(true);
      expect(new Set(grid.pilotos.map((piloto) => piloto.numero)).size).toBe(grid.pilotos.length);
      for (const equipe of grid.equipes) {
        expect(equipe.nota).toBeGreaterThanOrEqual(minima - 3);
        expect(equipe.nota).toBeLessThanOrEqual(maxima + 3);
        expect(pinturas[equipe.id]).not.toMatch(/^(kart|f\d)-/);
        expect(nomesDasEquipes[equipe.id]).toEqual(expect.any(String));
      }
    }
  });

  it('no Kart os pilotos mudam a cada carreira; na F2 são os de verdade', () => {
    const a = gridDaDivisao('kart', 1).grid.pilotos.map((piloto) => piloto.nome);
    const b = gridDaDivisao('kart', 2).grid.pilotos.map((piloto) => piloto.nome);
    expect(a).not.toEqual(b);
    expect(gridDaDivisao('kart', 1).grid.pilotos.map((piloto) => piloto.nome)).toEqual(a);
    const f2 = gridDaDivisao('f2', 1).grid.pilotos.map((piloto) => piloto.nome);
    expect(f2).toEqual(gridDaDivisao('f2', 99).grid.pilotos.map((piloto) => piloto.nome));
  });

  it('as metas de pontos crescem a cada divisão', () => {
    const metas = ['kart', 'f4', 'f3', 'f2'].map(
      (divisao) => DADOS_DAS_DIVISOES[divisao as 'kart'].metaDePontos,
    );
    expect([...metas].sort((x, y) => x - y)).toEqual(metas);
  });
});

describe('contratos', () => {
  it('confere cada tipo pelo resultado da corrida', () => {
    const contrato = (dados: Partial<ContratoDTO>): ContratoDTO => ({
      id: 'x',
      tipo: 'top',
      creditos: 100,
      ...dados,
    });
    expect(contratoCumprido(contrato({ tipo: 'ganhar-posicoes', alvo: 5 }), resultado)).toBe(true);
    expect(contratoCumprido(contrato({ tipo: 'top', alvo: 3 }), resultado)).toBe(false);
    expect(
      contratoCumprido(contrato({ tipo: 'top-na-pista', alvo: 5, circuito: 'spa' }), resultado),
    ).toBe(true);
    expect(
      contratoCumprido(contrato({ tipo: 'top-na-pista', alvo: 5, circuito: 'monza' }), resultado),
    ).toBe(false);
    expect(contratoCumprido(contrato({ tipo: 'top-na-chuva', alvo: 8 }), resultado)).toBe(true);
    expect(contratoCumprido(contrato({ tipo: 'volta-mais-rapida' }), resultado)).toBe(false);
    expect(contratoCumprido(contrato({ tipo: 'ultrapassagens', alvo: 5 }), resultado)).toBe(true);
    expect(contratoCumprido(contrato({ tipo: 'frente-do-rival' }), resultado)).toBe(true);
    expect(contratoCumprido(contrato({ tipo: 'uma-parada', alvo: 10 }), resultado)).toBe(true);
    expect(
      contratoCumprido(contrato({ tipo: 'top', alvo: 10 }), { ...resultado, abandonou: true }),
    ).toBe(false);
  });

  it('sorteia 3 contratos de tipos diferentes, sempre os mesmos para a mesma semente', () => {
    const lista = contratosIniciais('mello:2026-12-18');
    expect(lista).toHaveLength(3);
    expect(new Set(lista.map((contrato) => contrato.tipo)).size).toBe(3);
    expect(contratosIniciais('mello:2026-12-18')).toEqual(lista);
    const pista = sortearContrato('pista', ['ganhar-posicoes', 'top', 'top-na-chuva']);
    if (pista.circuito) {
      expect(CIRCUITOS_DA_CORRIDA.map((circuito) => circuito.id)).toContain(pista.circuito);
    }
  });
});

describe('maestria na pista', () => {
  const montagem = { ...montagemPadrao(), 'asa-traseira': 'arrasto' };
  const monza = CIRCUITOS_DA_CORRIDA.find((circuito) => circuito.id === 'monza');
  const monaco = CIRCUITOS_DA_CORRIDA.find((circuito) => circuito.id === 'monaco');

  it('sem voltas não soma nada; no nível 3 soma no atributo forte, o dobro onde combina', () => {
    if (!monza || !monaco) throw new Error('sem pista');
    expect(bonusDaMaestria(montagem, {}, monza)).toEqual({});
    const voltas = { 'asa-traseira:arrasto': 450 };
    const emMonza = bonusDaMaestria(montagem, voltas, monza);
    const emMonaco = bonusDaMaestria(montagem, voltas, monaco);
    expect(emMonaco.reta).toBeCloseTo(2 * GANHO_POR_NIVEL);
    expect(emMonza.reta).toBeCloseTo(4 * GANHO_POR_NIVEL);
    expect(comMaestria({ reta: 60, curva: 60 }, emMonza)).toEqual({ reta: 62.4, curva: 60 });
  });

  it('mostra a barra até o próximo nível e as pistas que combinam', () => {
    const peca = maestriaDaPeca('asa-traseira', 'arrasto', 200);
    expect(peca).toMatchObject({ atributo: 'reta', nivel: 2, faltam: 250 });
    expect(peca.pistas).toContain('monza');
    expect(peca.pistas).not.toContain('monaco');
  });
});

describe('rival do mês', () => {
  it('a temporada é o mês em Brasília', () => {
    expect(temporadaDoRival(new Date('2027-01-01T02:00:00Z'))).toBe('2026-12');
    expect(temporadaDoRival(new Date('2027-01-01T04:00:00Z'))).toBe('2027-01');
  });
});
