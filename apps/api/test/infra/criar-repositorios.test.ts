import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/env.js';
import { criarRepositorios } from '../../src/infra/criar-repositorios.js';
import { EquipeRepositoryDrizzle } from '../../src/infra/database/equipe-repository-drizzle.js';
import { PilotoRepositoryDrizzle } from '../../src/infra/database/piloto-repository-drizzle.js';
import {
  EquipeRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { dadosDaEquipe } from '../support/dados.js';

const conta = { SEGREDO_DA_CONTA: 'segredo-de-teste-com-mais-de-32-caracteres' };

describe('loadEnv', () => {
  it('usa o PostgreSQL quando o armazenamento não é informado', () => {
    const env = loadEnv({
      ...conta,
      DATABASE_URL: 'postgres://drs:senha@localhost:5433/drs',
    });

    expect(env).toMatchObject({ ARMAZENAMENTO: 'postgres', PORT: 3333 });
  });

  it('exige DATABASE_URL no PostgreSQL', () => {
    expect(() => loadEnv({ ...conta, ARMAZENAMENTO: 'postgres' })).toThrow();
  });

  it('dispensa DATABASE_URL no modo memória', () => {
    expect(loadEnv({ ...conta, ARMAZENAMENTO: 'memoria' })).toMatchObject({
      ARMAZENAMENTO: 'memoria',
    });
  });

  it('roda as tarefas em segundo plano a menos que sejam desligadas', () => {
    const memoria = { ...conta, ARMAZENAMENTO: 'memoria' };

    expect(loadEnv(memoria).TAREFAS_EM_SEGUNDO_PLANO).toBe(true);
    expect(
      loadEnv({ ...memoria, TAREFAS_EM_SEGUNDO_PLANO: 'false' }).TAREFAS_EM_SEGUNDO_PLANO,
    ).toBe(false);
    expect(() => loadEnv({ ...memoria, TAREFAS_EM_SEGUNDO_PLANO: 'talvez' })).toThrow();
  });

  it('recusa um armazenamento desconhecido', () => {
    expect(() => loadEnv({ ...conta, ARMAZENAMENTO: 'mysql' })).toThrow();
  });

  it('liga o Brevo só com chave e remetente, e ignora variáveis vazias', () => {
    const memoria = { ...conta, ARMAZENAMENTO: 'memoria' };

    expect(
      loadEnv({ ...memoria, BREVO_CHAVE: '', EMAIL_REMETENTE: '' }).BREVO_CHAVE,
    ).toBeUndefined();
    expect(() => loadEnv({ ...memoria, BREVO_CHAVE: 'chave' })).toThrow(/EMAIL_REMETENTE/);
    expect(
      loadEnv({
        ...memoria,
        BREVO_CHAVE: 'chave',
        EMAIL_REMETENTE: 'drs@exemplo.com',
        BREVO_LISTA_DA_NEWSLETTER: '3',
      }),
    ).toMatchObject({ BREVO_LISTA_DA_NEWSLETTER: 3 });
  });

  it('exige um segredo da conta comprido e usa o site local por padrão', () => {
    const memoria = { ARMAZENAMENTO: 'memoria' };

    expect(() => loadEnv(memoria)).toThrow();
    expect(() => loadEnv({ ...memoria, SEGREDO_DA_CONTA: 'curto' })).toThrow();
    expect(loadEnv({ ...memoria, ...conta }).URL_DO_SITE).toBe('http://localhost:5173');
  });
});

describe('criarRepositorios', () => {
  it('cria os repositórios em memória, ligados entre si', async () => {
    const { repositorios, fechar } = criarRepositorios({ ARMAZENAMENTO: 'memoria' });

    expect(repositorios.equipes).toBeInstanceOf(EquipeRepositoryEmMemoria);
    expect(repositorios.pilotos).toBeInstanceOf(PilotoRepositoryEmMemoria);

    const equipe = await repositorios.equipes.criar(dadosDaEquipe('Ferrari'));
    const piloto = await repositorios.pilotos.criar({
      nome: 'Charles Leclerc',
      numero: 16,
      pais: 'MC',
      equipeId: equipe.id,
      titulos: 0,
    });

    expect(piloto.equipe).toEqual(equipe);
    await fechar();
  });

  it('cria os repositórios PostgreSQL sem abrir conexão antes da primeira consulta', async () => {
    const { repositorios, fechar } = criarRepositorios({
      ARMAZENAMENTO: 'postgres',
      DATABASE_URL: 'postgres://drs:senha@localhost:1/drs',
    });

    expect(repositorios.equipes).toBeInstanceOf(EquipeRepositoryDrizzle);
    expect(repositorios.pilotos).toBeInstanceOf(PilotoRepositoryDrizzle);
    await fechar();
  });
});
