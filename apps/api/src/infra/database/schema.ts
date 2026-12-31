import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const equipes = pgTable(
  'equipes',
  {
    id: uuid().primaryKey().defaultRandom(),
    nome: varchar({ length: 100 }).notNull(),
    cor: varchar({ length: 7 }).notNull(),
    corSecundaria: varchar('cor_secundaria', { length: 7 }).notNull(),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    uniqueIndex('equipes_nome_unico').on(sql`lower(${tabela.nome})`),
    check('equipes_cor_valida', sql`${tabela.cor} ~ '^#[0-9a-f]{6}$'`),
    check('equipes_cor_secundaria_valida', sql`${tabela.corSecundaria} ~ '^#[0-9a-f]{6}$'`),
  ],
);

export const pilotos = pgTable(
  'pilotos',
  {
    id: uuid().primaryKey().defaultRandom(),
    nome: varchar({ length: 255 }).notNull(),
    numero: smallint().notNull().unique('pilotos_numero_unico'),
    pais: char({ length: 2 }).notNull(),
    titulos: smallint().notNull().default(0),
    equipeId: uuid('equipe_id')
      .notNull()
      .references(() => equipes.id, { onDelete: 'restrict' }),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
    fotoUrl: text('foto_url'),
    fotoPagina: text('foto_pagina'),
    fotoAutor: text('foto_autor'),
    fotoLicenca: text('foto_licenca'),
    fotoAtualizadaEm: timestamp('foto_atualizada_em', { withTimezone: true }),
  },
  (tabela) => [
    check('pilotos_numero_valido', sql`${tabela.numero} between 0 and 99`),
    check('pilotos_pais_valido', sql`${tabela.pais} ~ '^[A-Z]{2}$'`),
    check('pilotos_titulos_validos', sql`${tabela.titulos} >= 0`),
    index('pilotos_equipe_id_idx').on(tabela.equipeId),
  ],
);

export const campeoes = pgTable(
  'campeoes',
  {
    ano: smallint().primaryKey(),
    sigla: char({ length: 3 }),
    piloto: varchar({ length: 255 }).notNull(),
    pais: char({ length: 2 }),
    equipe: varchar({ length: 100 }).notNull(),
    pontos: real().notNull(),
    vitorias: smallint().notNull(),
    construtor: varchar({ length: 100 }),
    construtorPontos: real('construtor_pontos'),
    construtorVitorias: smallint('construtor_vitorias'),
  },
  (tabela) => [
    check('campeoes_ano_valido', sql`${tabela.ano} between 1950 and 2100`),
    check('campeoes_sigla_valida', sql`${tabela.sigla} ~ '^[A-Z]{3}$'`),
  ],
);

export const importacoes = pgTable(
  'importacoes',
  {
    id: uuid().primaryKey().defaultRandom(),
    executadaEm: timestamp('executada_em', { withTimezone: true }).notNull(),
  },
  (tabela) => [index('importacoes_executada_em_idx').on(tabela.executadaEm)],
);

export const reservas = pgTable('reservas', {
  chave: varchar({ length: 60 }).primaryKey(),
  dados: jsonb().notNull(),
  atualizadaEm: timestamp('atualizada_em', { withTimezone: true }).notNull().defaultNow(),
});

/*
 * Contas do site (biblioteca Better Auth). As propriedades seguem os nomes que
 * a biblioteca espera; as tabelas e colunas ficam em português.
 */
export const usuarios = pgTable('usuarios', {
  id: text().primaryKey(),
  name: text('nome').notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean('email_confirmado').notNull().default(false),
  image: text('imagem'),
  username: text('apelido').unique(),
  displayUsername: text('apelido_exibido'),
  newsletter: boolean().notNull().default(false),
  /** A chave do god mode. Só vale para os emails de EMAILS_DO_GOD_MODE. */
  godModeLigado: boolean('god_mode_ligado').notNull().default(false),
  createdAt: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
});

export const sessoes = pgTable(
  'sessoes',
  {
    id: text().primaryKey(),
    token: text().notNull().unique(),
    expiresAt: timestamp('expira_em', { withTimezone: true }).notNull(),
    ipAddress: text('ip'),
    userAgent: text('navegador'),
    userId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    createdAt: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [index('sessoes_usuario_id_idx').on(tabela.userId)],
);

export const acessos = pgTable(
  'acessos',
  {
    id: text().primaryKey(),
    accountId: text('conta_id').notNull(),
    providerId: text('provedor').notNull(),
    userId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    accessToken: text('token_de_acesso'),
    refreshToken: text('token_de_renovacao'),
    idToken: text('token_de_identidade'),
    accessTokenExpiresAt: timestamp('token_de_acesso_expira_em', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('token_de_renovacao_expira_em', { withTimezone: true }),
    scope: text('escopo'),
    password: text('senha_hash'),
    createdAt: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [index('acessos_usuario_id_idx').on(tabela.userId)],
);

export const verificacoes = pgTable(
  'verificacoes',
  {
    id: text().primaryKey(),
    identifier: text('identificador').notNull(),
    value: text('valor').notNull(),
    expiresAt: timestamp('expira_em', { withTimezone: true }).notNull(),
    createdAt: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [index('verificacoes_identificador_idx').on(tabela.identifier)],
);

/** Os carros guardados de cada usuário e qual fica exposto no perfil. */
export const garagens = pgTable(
  'garagens',
  {
    usuarioId: text('usuario_id')
      .primaryKey()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    vagas: jsonb().notNull(),
    exposto: smallint(),
    /** A vaga que corre em cada liga: {"KART": 0, "F1": 2}. */
    escalados: jsonb(),
    atualizadaEm: timestamp('atualizada_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check('garagens_exposto_valido', sql`${tabela.exposto} is null or ${tabela.exposto} >= 0`),
  ],
);

/** Quem curtiu a garagem de quem. A chave garante uma curtida por pessoa. */
export const curtidas = pgTable(
  'curtidas',
  {
    quemId: text('quem_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    donoId: text('dono_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    primaryKey({ columns: [tabela.quemId, tabela.donoId] }),
    index('curtidas_dono').on(tabela.donoId),
    check('curtidas_de_outra_pessoa', sql`${tabela.quemId} <> ${tabela.donoId}`),
  ],
);

/** Créditos e peças de cada usuário (economia da garagem). */
export const carteiras = pgTable(
  'carteiras',
  {
    usuarioId: text('usuario_id')
      .primaryKey()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    creditos: integer().notNull(),
    inventario: jsonb().notNull(),
    /** O dia (AAAA-MM-DD, horário de Brasília) da conta de corridas premiadas. */
    dia: varchar({ length: 10 }),
    corridasHoje: smallint('corridas_hoje').notNull().default(0),
    /** Ranking das corridas valendo. */
    pontos: integer().notNull().default(0),
    vitorias: integer().notNull().default(0),
    corridasValendo: integer('corridas_valendo').notNull().default(0),
    atualizadaEm: timestamp('atualizada_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [check('carteiras_creditos_positivos', sql`${tabela.creditos} >= 0`)],
);

/**
 * A cópia do inventário que veio com defeito, como estava antes do conserto,
 * para dar para devolver o que se perdeu.
 */
export const inventariosComDefeito = pgTable('inventarios_com_defeito', {
  id: uuid().primaryKey().defaultRandom(),
  usuarioId: text('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  inventario: jsonb().notNull(),
  /** O caminho de cada pedaço estragado. */
  defeitos: jsonb().notNull(),
  criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
});

/** Os convites de troca de cartas entre amigos (`feitaEm` nulo: sem resposta). */
export const trocasDeCartas = pgTable(
  'trocas_de_cartas',
  {
    id: uuid().primaryKey().defaultRandom(),
    deId: text('de_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    paraId: text('para_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    /** A peça (`categoria:peça`) de quem convida e a que ela pede. */
    da: varchar({ length: 60 }).notNull(),
    quer: varchar({ length: 60 }).notNull(),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
    feitaEm: timestamp('feita_em', { withTimezone: true }),
  },
  (tabela) => [
    index('trocas_de_cartas_de').on(tabela.deId),
    index('trocas_de_cartas_para').on(tabela.paraId),
  ],
);

/**
 * As corridas entre usuários (valendo pontos e desafios). Guarda só o que
 * refaz a simulação: pista, semente e os carros como estavam na largada.
 */
export const corridas = pgTable(
  'corridas',
  {
    id: uuid().primaryKey().defaultRandom(),
    tipo: varchar({ length: 12 }).notNull(),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
    circuito: varchar({ length: 40 }).notNull(),
    semente: integer().notNull(),
    pilotoId: text('piloto_id').references(() => usuarios.id, { onDelete: 'set null' }),
    adversarioId: text('adversario_id').references(() => usuarios.id, { onDelete: 'set null' }),
    /**
     * 1 = simulação de uma vez; 2 = corrida ao vivo (1 carro por equipe);
     * 3 = corrida ao vivo com os pilotos (2 por equipe) e o clima escolhido.
     */
    versao: smallint().notNull().default(1),
    voltas: smallint(),
    /** O clima escolhido na largada (versão 3). */
    clima: varchar({ length: 8 }),
    carros: jsonb().notNull(),
    /** O carro do adversário em `carros`. */
    rival: smallint(),
    /** As decisões de quem largou, volta a volta (versão 2). */
    decisoes: jsonb(),
    /** 0 = quem largou chegou na frente do adversário; 1 = o adversário. */
    vencedor: smallint().notNull(),
    pontos: smallint(),
    /** O grid da classificação e as reações às luzes. */
    largada: jsonb(),
  },
  (tabela) => [
    index('corridas_piloto_idx').on(tabela.pilotoId, tabela.criadaEm),
    index('corridas_adversario_idx').on(tabela.adversarioId, tabela.criadaEm),
  ],
);

/**
 * Os links de desafio de amigo. Guarda o carro de quem desafiou como estava na
 * hora, para o amigo correr contra ele mesmo que a garagem mude depois.
 */
export const desafios = pgTable(
  'desafios',
  {
    codigo: varchar({ length: 16 }).primaryKey(),
    criadorId: text('criador_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
    circuito: varchar({ length: 40 }).notNull(),
    carro: jsonb().notNull(),
    nota: smallint().notNull(),
  },
  (tabela) => [index('desafios_criador_idx').on(tabela.criadorId, tabela.criadoEm)],
);

/** As tentativas do desafio da semana (até 3 por pessoa; vale a melhor). */
export const tentativasDaSemana = pgTable(
  'tentativas_da_semana',
  {
    id: uuid().primaryKey().defaultRandom(),
    /** A segunda-feira da semana (AAAA-MM-DD, em Brasília). */
    semana: char({ length: 10 }).notNull(),
    usuarioId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    posicao: smallint().notNull(),
    /** Segundos atrás do vencedor da corrida (0 = venceu). */
    diferenca: real().notNull(),
    carro: varchar({ length: 40 }).notNull(),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [index('tentativas_da_semana_idx').on(tabela.semana, tabela.usuarioId)],
);

/** As semanas que já pagaram o prêmio dos 3 primeiros. */
export const semanasPremiadas = pgTable('semanas_premiadas', {
  semana: char({ length: 10 }).primaryKey(),
  premiadaEm: timestamp('premiada_em', { withTimezone: true }).notNull().defaultNow(),
});

/** O modo carreira: 6 GPs, o rival, os pontos de todos e o que já correu. */
export const carreiras = pgTable(
  'carreiras',
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    vaga: smallint().notNull(),
    carro: varchar({ length: 40 }).notNull(),
    semente: integer().notNull(),
    calendario: jsonb().notNull(),
    rival: jsonb().notNull(),
    gp: smallint().notNull().default(0),
    pontos: jsonb().notNull(),
    nomes: jsonb().notNull(),
    resultados: jsonb().notNull(),
    objetivo: jsonb(),
    terminada: boolean().notNull().default(false),
    posicaoFinal: smallint('posicao_final'),
    /** O carro como estava quando a carreira começou: ele corre todos os GPs. */
    carroGuardado: jsonb('carro_guardado'),
    /** A divisão (kart, f4, f3, f2, f1); as carreiras antigas são da F1. */
    divisao: varchar({ length: 4 }).notNull().default('f1'),
    /** A corrida de promoção: nenhuma, pendente, promovido ou falhou. */
    promocao: varchar({ length: 10 }).notNull().default('nenhuma'),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
    terminadaEm: timestamp('terminada_em', { withTimezone: true }),
  },
  (tabela) => [
    index('carreiras_usuario_idx').on(tabela.usuarioId, tabela.terminada),
    index('carreiras_campeoes_idx').on(tabela.terminada, tabela.posicaoFinal),
  ],
);

/**
 * A corrida ao vivo em andamento de cada usuário (uma por vez): a semente, os
 * carros e as decisões. Com ela a corrida volta de onde parou depois de um F5,
 * de sair ou de o servidor reiniciar.
 */
export const corridasEmAndamento = pgTable('corridas_em_andamento', {
  usuarioId: text('usuario_id')
    .primaryKey()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  id: uuid().notNull(),
  dados: jsonb().notNull(),
  atualizadaEm: timestamp('atualizada_em', { withTimezone: true }).notNull().defaultNow(),
});

/** O nível, as missões do dia e a sequência de dias de cada jogador. */
export const progressoDosJogadores = pgTable('progresso_dos_jogadores', {
  usuarioId: text('usuario_id')
    .primaryKey()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  xp: integer().notNull().default(0),
  sequencia: integer().notNull().default(0),
  /** O último dia (AAAA-MM-DD, Brasília) em que correu. */
  ultimoDia: varchar('ultimo_dia', { length: 10 }),
  /** As missões do dia: o dia, o que já contou e quais foram cumpridas. */
  missoes: jsonb().notNull().default({}),
  /** Créditos das conquistas no dia (com teto). */
  creditosDoDia: integer('creditos_do_dia').notNull().default(0),
});

/**
 * A jornada de cada piloto: a divisão da carreira já liberada, os contratos
 * ativos e o rival do mês com o placar cara a cara.
 */
export const jornadaDoPiloto = pgTable('jornada_do_piloto', {
  usuarioId: text('usuario_id')
    .primaryKey()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  divisao: varchar({ length: 4 }).notNull().default('kart'),
  contratos: jsonb().notNull(),
  rival: jsonb(),
  atualizadaEm: timestamp('atualizada_em', { withTimezone: true }).notNull().defaultNow(),
});
