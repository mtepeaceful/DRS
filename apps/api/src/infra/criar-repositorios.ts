import type { DBAdapterInstance } from 'better-auth/types';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { memoryAdapter } from 'better-auth/adapters/memory';
import type { Repositorios } from '../app.js';
import type { ConfiguracaoDeArmazenamento } from '../env.js';
import { conectar } from './database/client.js';
import * as schema from './database/schema.js';
import { CampeoesRepositoryDrizzle } from './database/campeoes-repository-drizzle.js';
import { EquipeRepositoryDrizzle } from './database/equipe-repository-drizzle.js';
import {
  type AvisoDeReparo,
  CarteiraRepositoryDrizzle,
} from './database/carteira-repository-drizzle.js';
import { CorridaRepositoryDrizzle } from './database/corrida-repository-drizzle.js';
import { GaragemRepositoryDrizzle } from './database/garagem-repository-drizzle.js';
import { ImportacaoRepositoryDrizzle } from './database/importacao-repository-drizzle.js';
import { PilotoRepositoryDrizzle } from './database/piloto-repository-drizzle.js';
import { ReservaRepositoryDrizzle } from './database/reserva-repository-drizzle.js';
import { TrocaRepositoryDrizzle } from './database/troca-repository-drizzle.js';
import {
  CampeoesRepositoryEmMemoria,
  CarteiraRepositoryEmMemoria,
  CorridaRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  GaragemRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
  ReservaRepositoryEmMemoria,
  TrocaRepositoryEmMemoria,
  type UsuarioEmMemoria,
} from './memoria/repositorios-em-memoria.js';

export interface Armazenamento {
  repositorios: Repositorios;
  /** Onde a biblioteca de login guarda usuários, sessões e links de verificação. */
  bancoDaConta: DBAdapterInstance;
  fechar: () => Promise<void>;
}

export function criarRepositorios(
  configuracao: ConfiguracaoDeArmazenamento,
  avisarReparo?: AvisoDeReparo,
): Armazenamento {
  switch (configuracao.ARMAZENAMENTO) {
    case 'postgres': {
      const { db, fechar } = conectar(configuracao.DATABASE_URL);

      return {
        repositorios: {
          pilotos: new PilotoRepositoryDrizzle(db),
          equipes: new EquipeRepositoryDrizzle(db),
          importacoes: new ImportacaoRepositoryDrizzle(db),
          campeoes: new CampeoesRepositoryDrizzle(db),
          reserva: new ReservaRepositoryDrizzle(db),
          garagens: new GaragemRepositoryDrizzle(db),
          carteiras: new CarteiraRepositoryDrizzle(db, avisarReparo),
          corridas: new CorridaRepositoryDrizzle(db),
          trocas: new TrocaRepositoryDrizzle(db, avisarReparo),
        },
        bancoDaConta: drizzleAdapter(db, { provider: 'pg', schema }),
        fechar,
      };
    }

    case 'memoria': {
      const equipes = new EquipeRepositoryEmMemoria();
      const dadosDaConta = novoBancoDaConta();
      const garagens = new GaragemRepositoryEmMemoria(() => dadosDaConta.usuarios);
      const carteiras = new CarteiraRepositoryEmMemoria();

      return {
        repositorios: {
          pilotos: new PilotoRepositoryEmMemoria(equipes),
          equipes,
          importacoes: new ImportacaoRepositoryEmMemoria(),
          campeoes: new CampeoesRepositoryEmMemoria(),
          reserva: new ReservaRepositoryEmMemoria(),
          garagens,
          carteiras,
          corridas: new CorridaRepositoryEmMemoria(
            () => dadosDaConta.usuarios,
            garagens,
            carteiras,
          ),
          trocas: new TrocaRepositoryEmMemoria(() => dadosDaConta.usuarios, carteiras),
        },
        bancoDaConta: bancoDaContaEmMemoria(dadosDaConta),
        fechar: async () => {},
      };
    }
  }
}

/** As tabelas da conta quando tudo fica em memória (testes e desenvolvimento). */
export function novoBancoDaConta() {
  return {
    usuarios: [] as UsuarioEmMemoria[],
    sessoes: [] as unknown[],
    acessos: [] as unknown[],
    verificacoes: [] as unknown[],
  };
}

export function bancoDaContaEmMemoria(dados = novoBancoDaConta()) {
  return memoryAdapter(dados as unknown as Parameters<typeof memoryAdapter>[0]);
}
