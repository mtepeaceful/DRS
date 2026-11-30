import { describe, expect, it } from 'vitest';
import { comReserva } from '../../src/application/reserva/com-reserva.js';
import { ReservaRepositoryEmMemoria } from '../../src/infra/memoria/repositorios-em-memoria.js';

const validar = (dados: unknown) => (Array.isArray(dados) ? (dados as string[]) : null);

describe('comReserva', () => {
  it('guarda a lista quando a fonte responde e a devolve quando ela falha', async () => {
    const reserva = new ReservaRepositoryEmMemoria();
    let fora = false;
    const listar = comReserva(
      async () => {
        if (fora) throw new Error('Jolpica fora do ar');

        return ['Ferrari', 'McLaren'];
      },
      { reserva, chave: 'equipes', validar },
    );

    await expect(listar()).resolves.toEqual(['Ferrari', 'McLaren']);
    fora = true;
    await expect(listar()).resolves.toEqual(['Ferrari', 'McLaren']);
  });

  it('sem cópia guardada, repassa o erro da fonte', async () => {
    const listar = comReserva(() => Promise.reject(new Error('Jolpica fora do ar')), {
      reserva: new ReservaRepositoryEmMemoria(),
      chave: 'equipes',
      validar,
    });

    await expect(listar()).rejects.toThrow('Jolpica fora do ar');
  });

  it('ignora uma cópia que não passa na validação', async () => {
    const reserva = new ReservaRepositoryEmMemoria();
    await reserva.guardar('equipes', { formato: 'antigo' });
    const listar = comReserva(() => Promise.reject(new Error('fora')), {
      reserva,
      chave: 'equipes',
      validar,
    });

    await expect(listar()).rejects.toThrow('fora');
  });

  it('grava no máximo uma vez por intervalo e não guarda lista vazia', async () => {
    const gravacoes: unknown[] = [];
    const reserva = {
      ler: async () => null,
      guardar: async (_chave: string, dados: unknown) => {
        gravacoes.push(dados);
      },
    };
    let relogio = 0;
    let resposta = ['A'];
    const listar = comReserva(async () => resposta, {
      reserva,
      chave: 'x',
      validar,
      intervalo: 1000,
      agora: () => relogio,
    });

    await listar();
    relogio = 500;
    await listar();
    relogio = 1500;
    resposta = [];
    await listar();
    resposta = ['B'];
    await listar();

    expect(gravacoes).toEqual([['A'], ['B']]);
  });

  it('se o banco falhar ao gravar, a lista ainda volta e tenta de novo depois', async () => {
    let tentativas = 0;
    const listar = comReserva(async () => ['A'], {
      reserva: {
        ler: async () => null,
        guardar: async () => {
          tentativas++;
          throw new Error('banco fora');
        },
      },
      chave: 'x',
      validar,
    });

    await expect(listar()).resolves.toEqual(['A']);
    await expect(listar()).resolves.toEqual(['A']);
    expect(tentativas).toBe(2);
  });
});
