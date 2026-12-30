import { describe, expect, it } from 'vitest';
import { diarioSchema, diarioVazio } from '../src/diario.js';
import {
  guardarPremios,
  idDoPremioDaMissao,
  limparRecebidos,
  premioDaMissao,
  premioDoContrato,
  premiosDeTeste,
  receberPremios,
} from '../src/premios.js';
import { contratosDoDia } from '../src/progressao-diaria.js';
import { missoesDoDia } from '../src/recompensas.js';

const AGORA = Date.parse('2026-12-30T15:00:00Z');
const DIA = 24 * 60 * 60 * 1000;
const HOJE = '2026-12-30';
const [missao = 'corridas'] = missoesDoDia(HOJE);
const contrato = { id: 'c1', tipo: 'top', alvo: 5, creditos: 110 } as const;

function comDois() {
  return guardarPremios(diarioVazio(), [
    premioDaMissao(HOJE, missao, AGORA),
    premioDoContrato(contrato, AGORA),
  ]);
}

/** Recebe e devolve o diário de depois. */
function recebido(diario: ReturnType<typeof diarioVazio>, id?: string) {
  const pego = receberPremios(diario, AGORA, id);
  if (!pego) throw new Error('nada para receber');
  return pego;
}

describe('prêmios para receber', () => {
  it('recebe um por vez, só uma vez, e a missão passa de receber para recebido', () => {
    const diario = comDois();
    const id = idDoPremioDaMissao(HOJE, missao);
    const estado = (d: typeof diario) =>
      contratosDoDia(HOJE, {}, d).find((item) => item.id === missao)?.premio;
    expect(estado(diario)).toBe('receber');

    const pego = recebido(diario, id);
    expect(pego).toMatchObject({ quantos: 1, creditos: 50, xp: 100 });
    expect(estado(pego.diario)).toBe('recebido');
    expect(receberPremios(pego.diario, AGORA + 6, id)).toBeNull();
    // O estado sobrevive ao que é guardado na conta.
    expect(estado(diarioSchema.parse(JSON.parse(JSON.stringify(pego.diario))))).toBe('recebido');
  });

  it('resgatar tudo soma os que esperam', () => {
    const pego = recebido(comDois());
    expect(pego).toMatchObject({ quantos: 2, creditos: 160, xp: 100 });
    expect(receberPremios(pego.diario, AGORA)).toBeNull();
  });

  it('o mesmo prêmio não entra duas vezes', () => {
    const diario = comDois();
    expect(guardarPremios(diario, [premioDaMissao(HOJE, missao, AGORA + 9)])).toBe(diario);
  });

  it('no outro dia o recebido some e o que falta receber continua', () => {
    const pego = recebido(comDois(), idDoPremioDaMissao(HOJE, missao));
    const amanha = limparRecebidos(pego.diario, AGORA + DIA);
    expect(amanha.premios).toMatchObject([{ origem: 'contrato', recebidoEm: null }]);
  });

  it('conta antiga, que já recebeu na hora, não recebe de novo', () => {
    const feito = Object.fromEntries(missoesDoDia(HOJE).map((id) => [id, 99]));
    const estados = contratosDoDia(HOJE, feito, diarioVazio())
      .filter(({ id }) => id !== 'melhorar-peca')
      .map(({ premio }) => premio);
    expect(new Set(estados)).toEqual(new Set(['recebido']));
  });

  it('no god mode os prêmios de teste voltam depois de um minuto', () => {
    const pronto = premiosDeTeste(diarioVazio(), AGORA);
    expect(pronto.premios).toHaveLength(4);
    const pego = recebido(pronto).diario;
    expect(receberPremios(premiosDeTeste(pego, AGORA + 5_000), AGORA)).toBeNull();
    expect(receberPremios(premiosDeTeste(pego, AGORA + 61_000), AGORA)?.quantos).toBe(4);
  });
});
