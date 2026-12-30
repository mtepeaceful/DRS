import { describe, expect, it } from 'vitest';
import {
  type BauNaVagaDTO,
  type DiarioDTO,
  diarioVazio,
  ESPERA_DO_BAU_GRATIS,
  HORA,
} from '../src/diario.js';
import { type InventarioDTO, inventarioVazio } from '../src/economia.js';
import { CARTAS_DO_BAU } from '../src/oficina.js';
import {
  atualizarTimers,
  bauDaCorrida,
  COMPONENTES,
  componenteDaCategoria,
  contarMelhoria,
  contratosDoDia,
  estadoDaVaga,
  guardarNaVaga,
  painelDiario,
  precoParaAbrir,
  PREMIOS_DO_CHECK_IN,
  prontosParaPegar,
  reivindicarRecompensaDiaria,
  viradaDoDia,
} from '../src/progressao-diaria.js';
import { MISSOES, missoesDoDia } from '../src/recompensas.js';

/** Meio-dia em Brasília. */
const AGORA = Date.parse('2026-12-28T15:00:00Z');
const DIA = 24 * HORA;
const momento = (agora = AGORA) => ({ usuario: 'ana', agora });

const vaga = (abreEm: number | null, tipo: BauNaVagaDTO['tipo'] = 'comum'): BauNaVagaDTO => ({
  id: 'b1',
  tipo,
  ganhoEm: AGORA,
  abreEm,
});

function comPecas(quantas: number): InventarioDTO {
  return {
    ...inventarioVazio(),
    pecas: Object.fromEntries(
      CARTAS_DO_BAU.slice(0, quantas).map(({ categoria, peca }) => [`${categoria}:${peca.id}`, 1]),
    ),
  };
}

describe('os 6 componentes', () => {
  it('cada categoria entra em um só, e a de composto fica de fora', () => {
    const todas = COMPONENTES.flatMap(({ categorias }) => [...categorias]);
    expect(COMPONENTES).toHaveLength(6);
    expect(new Set(todas).size).toBe(todas.length);
    expect(componenteDaCategoria('ecu')).toBe('motor');
    expect(componenteDaCategoria('rodas')).toBe('pneus');
    expect(componenteDaCategoria('altura')).toBeNull();
  });
});

describe('timers', () => {
  it('o dia vira à meia-noite de Brasília', () => {
    expect(new Date(viradaDoDia(AGORA)).toISOString()).toBe('2026-12-29T03:00:00.000Z');
    const quase = Date.parse('2026-12-29T02:59:59.999Z');
    expect(viradaDoDia(quase)).toBe(quase + 1);
  });

  it('chamar de novo na mesma hora não muda nada', () => {
    const uma = atualizarTimers(comPecas(5), momento());
    expect(atualizarTimers(uma, momento())).toEqual(uma);
  });

  it('no dia seguinte zera os contratos e troca a loja; as vagas ficam', () => {
    const hoje = atualizarTimers(comPecas(8), momento());
    const usado: InventarioDTO = {
      ...hoje,
      diario: {
        ...hoje.diario,
        contratos: { ...hoje.diario.contratos, melhorias: 2, pago: true, patrocinador: true },
        vagas: [vaga(AGORA + HORA), null, null, null],
      },
    };
    const { diario } = atualizarTimers(usado, momento(AGORA + DIA));
    expect(diario.contratos).toEqual({
      dia: '2026-12-29',
      melhorias: 0,
      pago: false,
      patrocinador: false,
    });
    expect(diario.loja?.dia).toBe('2026-12-29');
    expect(diario.loja).not.toEqual(hoje.diario.loja);
    expect(diario.vagas[0]).toEqual(vaga(AGORA + HORA));
  });
});

describe('loja do dia', () => {
  it('tem 4 ofertas: 3 de cartas de peças da pessoa e 1 peça nova com desconto', () => {
    const inventario = comPecas(8);
    const ofertas = atualizarTimers(inventario, momento()).diario.loja?.ofertas ?? [];
    expect(ofertas).toHaveLength(4);
    expect(new Set(ofertas.map(({ id }) => id)).size).toBe(4);
    const tem = (oferta: { categoria: string; peca: string }) =>
      `${oferta.categoria}:${oferta.peca}` in inventario.pecas;
    expect(ofertas.filter(({ tipo }) => tipo === 'cartas').every(tem)).toBe(true);
    expect(ofertas.filter(({ tipo }) => tipo === 'peca').some(tem)).toBe(false);
    expect(ofertas.map(({ tipo }) => tipo)).toEqual(['cartas', 'cartas', 'cartas', 'peca']);
  });

  it('quem não tem peça vê 4 peças novas; quem tem todas, 4 de cartas', () => {
    const tipos = (inventario: InventarioDTO) =>
      atualizarTimers(inventario, momento()).diario.loja?.ofertas.map(({ tipo }) => tipo);
    expect(tipos(comPecas(0))).toEqual(['peca', 'peca', 'peca', 'peca']);
    expect(tipos(comPecas(99))).toEqual(['cartas', 'cartas', 'cartas', 'cartas']);
  });

  it('cada pessoa tem a sua loja, sempre a mesma no mesmo dia', () => {
    const loja = (usuario: string) =>
      atualizarTimers(comPecas(8), { usuario, agora: AGORA }).diario.loja;
    expect(loja('ana')).toEqual(loja('ana'));
    expect(loja('ana')).not.toEqual(loja('bia'));
  });
});

describe('check-in de 7 dias', () => {
  it('anda um dia por dia, chega ao baú lendário e recomeça', () => {
    let checkIn = diarioVazio().checkIn;
    const dias: number[] = [];
    for (let vez = 0; vez < 8; vez += 1) {
      const resgate = reivindicarRecompensaDiaria(checkIn, AGORA + vez * DIA);
      if (!resgate) throw new Error('Esperava um prêmio.');
      expect(resgate.premio).toEqual(PREMIOS_DO_CHECK_IN[resgate.checkIn.dia - 1]);
      ({ checkIn } = resgate);
      dias.push(checkIn.dia);
    }
    expect(dias).toEqual([1, 2, 3, 4, 5, 6, 7, 1]);
    expect(checkIn.sequencia).toBe(8);
    expect(PREMIOS_DO_CHECK_IN[6]).toEqual({ tipo: 'bau', bau: 'lendario' });
  });

  it('não paga duas vezes no dia, e quem falta volta ao dia 1', () => {
    const primeiro = reivindicarRecompensaDiaria(
      { dia: 3, ultimo: '2026-12-27', sequencia: 3 },
      AGORA,
    );
    expect(primeiro?.checkIn.dia).toBe(4);
    expect(reivindicarRecompensaDiaria(primeiro?.checkIn ?? diarioVazio().checkIn, AGORA)).toBe(
      null,
    );
    const faltou = reivindicarRecompensaDiaria(
      { dia: 3, ultimo: '2026-12-26', sequencia: 3 },
      AGORA,
    );
    expect(faltou?.checkIn).toMatchObject({ dia: 1, sequencia: 1 });
  });

  it('voltar o relógio não dá outro prêmio do mesmo dia nem recupera a sequência', () => {
    const { checkIn } = reivindicarRecompensaDiaria(diarioVazio().checkIn, AGORA) ?? {
      checkIn: diarioVazio().checkIn,
    };
    expect(reivindicarRecompensaDiaria(checkIn, AGORA - 2 * HORA)).toBeNull();
  });
});

describe('vagas de baú', () => {
  it('vai de fechado a abrindo e a pronto na hora certa', () => {
    expect(estadoDaVaga(null, AGORA)).toBe('vazia');
    expect(estadoDaVaga(vaga(null), AGORA)).toBe('fechado');
    expect(estadoDaVaga(vaga(AGORA + 1), AGORA)).toBe('abrindo');
    expect(estadoDaVaga(vaga(AGORA), AGORA)).toBe('pronto');
  });

  it('o preço para abrir já cai a cada hora que passa', () => {
    expect(precoParaAbrir(vaga(null, 'lendario'), AGORA)).toBe(360);
    expect(precoParaAbrir(vaga(AGORA + 2 * HORA + 1), AGORA)).toBe(90);
    expect(precoParaAbrir(vaga(AGORA + 1), AGORA)).toBe(30);
    expect(precoParaAbrir(vaga(AGORA), AGORA)).toBe(0);
  });

  it('usa a primeira vaga livre e recusa a 5ª', () => {
    let vagas: DiarioDTO['vagas'] = [null, vaga(null), null, null];
    vagas = guardarNaVaga(vagas, vaga(null, 'ouro')) ?? vagas;
    expect(vagas[0]?.tipo).toBe('ouro');
    expect(guardarNaVaga([vaga(null), vaga(null), vaga(null), vaga(null)], vaga(null))).toBeNull();
  });

  it('o baú acompanha o resultado', () => {
    const fim = { posicao: 1, abandonou: false, cumpriuOGp: false };
    expect(bauDaCorrida(fim, 0.1)).toBe('lendario');
    expect(bauDaCorrida(fim, 0.9)).toBe('ouro');
    expect(bauDaCorrida({ ...fim, posicao: 3 }, 0.1)).toBe('ouro');
    expect(bauDaCorrida({ ...fim, posicao: 15 }, 0.1)).toBe('comum');
    expect(bauDaCorrida({ ...fim, posicao: 15, cumpriuOGp: true }, 0.1)).toBe('ouro');
    expect(bauDaCorrida({ ...fim, abandonou: true, andou: 0.49 }, 0.1)).toBeNull();
    // Bateu depois da metade: leva o comum, mesmo que estivesse na frente.
    expect(bauDaCorrida({ ...fim, abandonou: true, andou: 0.5 }, 0.1)).toBe('comum');
  });
});

describe('contratos e painel', () => {
  /** Um dia em que "melhorar peça" é um dos contratos. */
  const comMelhoria = Array.from({ length: 30 }, (_, n) => AGORA + n * DIA).find((agora) =>
    missoesDoDia(new Date(agora).toISOString().slice(0, 10)).includes('melhorar-peca'),
  ) as number;
  const dia = new Date(comMelhoria).toISOString().slice(0, 10);

  it('todo dia tem 3 contratos diferentes, dois deles simples', () => {
    for (let n = 0; n < 60; n += 1) {
      const ids = missoesDoDia(new Date(AGORA + n * DIA).toISOString().slice(0, 10));
      expect(new Set(ids).size).toBe(3);
      const simples = ['corridas', 'jogos-de-pneus', 'melhorar-peca'];
      expect(ids.filter((id) => simples.includes(id))).toHaveLength(2);
    }
  });

  it('melhorar uma peça cumpre o contrato e o prêmio fica para receber, uma vez só', () => {
    const { diario } = atualizarTimers(inventarioVazio(), momento(comMelhoria));
    const uma = contarMelhoria(diario, comMelhoria);
    expect(uma.premios).toHaveLength(1);
    expect(contarMelhoria(uma, comMelhoria).premios).toHaveLength(1);
    const contrato = contratosDoDia(dia, {}, uma).find(({ id }) => id === 'melhorar-peca');
    expect(contrato).toMatchObject({ cumprida: true, premio: 'receber' });
  });

  it('o painel libera o Baú do Patrocinador só com os 3 cumpridos, uma vez', () => {
    const tudo = Object.fromEntries(missoesDoDia(dia).map((id) => [id, MISSOES[id].meta]));
    const base = atualizarTimers(inventarioVazio(), momento(comMelhoria));
    const melhorou = { ...base, diario: contarMelhoria(base.diario, comMelhoria) };
    expect(painelDiario(base, tudo, momento(comMelhoria)).contratos.pronto).toBe(false);
    expect(painelDiario(melhorou, tudo, momento(comMelhoria)).contratos.pronto).toBe(true);
    const aberto = {
      ...melhorou,
      diario: {
        ...melhorou.diario,
        contratos: { ...melhorou.diario.contratos, patrocinador: true },
      },
    };
    expect(painelDiario(aberto, tudo, momento(comMelhoria)).contratos).toMatchObject({
      pronto: false,
      resgatado: true,
    });
  });

  it('conta o que está pronto para pegar', () => {
    const novo = painelDiario(inventarioVazio(), {}, momento());
    expect(novo.checkIn).toMatchObject({ dia: 1, resgatado: false });
    expect(prontosParaPegar(novo)).toBe(2);
    const { diario } = atualizarTimers(inventarioVazio(), momento());
    const usado: InventarioDTO = {
      ...inventarioVazio(),
      diario: {
        ...diario,
        bauGratis: AGORA,
        checkIn: { dia: 1, ultimo: '2026-12-28', sequencia: 1 },
        vagas: [vaga(AGORA - 1), vaga(AGORA + 1), null, null],
      },
    };
    const painel = painelDiario(usado, {}, momento());
    expect(prontosParaPegar(painel)).toBe(1);
    expect(painel.bauGratis).toEqual({ pronto: false, prontoEm: AGORA + ESPERA_DO_BAU_GRATIS });
    expect(painel.vagas.map((item) => item?.estado ?? null)).toEqual([
      'pronto',
      'abrindo',
      null,
      null,
    ]);
  });
});
