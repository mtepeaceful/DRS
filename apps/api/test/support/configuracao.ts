import type { ConfiguracaoDoApp } from '../../src/app.js';
import type { FonteDeDadosDaF1 } from '../../src/application/ports/fonte-de-dados-da-f1.js';

export const semCalendario = {
  buscarCalendario: async () => [],
  buscarResultado: async () => null,
  buscarParticipacoes: async () => [],
};

const fonteVazia: FonteDeDadosDaF1 = {
  buscarTemporadaAtual: async () => ({ ano: 2026, equipes: [], pilotos: [] }),
};

export const configuracaoDeTeste: ConfiguracaoDoApp = {
  fonteDeDados: fonteVazia,
  historia: {
    buscarCampeoes: async () => [],
    buscarTemporada: () => Promise.reject(new Error('sem histórico nos testes')),
    listarPilotos: async () => [],
    buscarCarreira: () => Promise.reject(new Error('sem carreira nos testes')),
  },
  campeonato: {
    buscarCampeonato: async () => ({
      ano: 2026,
      totalDeRodadas: 0,
      rodadasDisputadas: 0,
      proximaCorrida: null,
      pilotos: [],
      construtores: [],
      ultimaCorrida: null,
    }),
    ...semCalendario,
  },
  noticias: { buscarNoticias: async () => [] },
  equipesDaHistoria: {
    listar: async () => [],
    numeros: () => Promise.reject(new Error('sem equipes nos testes')),
  },
  circuitos: {
    listar: async () => [],
    vencedores: () => Promise.reject(new Error('sem circuitos nos testes')),
  },
  enciclopedia: { verbete: async () => null },
  galeria: { foto: async () => null },
  // As luzes e a classificação da sala andam rápido nos testes.
  tempoDasLuzes: () => 30,
  temposDaSala: { decidir: 400, sessao: () => 20, luzes: () => 30, reacao: 1000 },
};
