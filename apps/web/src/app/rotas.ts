import type { RouteObject } from 'react-router';
import { HomePage } from '../features/home/HomePage';
import { ApenasAdministrador } from '../features/sessao/ApenasAdministrador';
import { CarregandoPagina } from '../shared/ui/CarregandoPagina';
import { Layout } from '../shared/ui/Layout';
import { NaoEncontrada } from '../shared/ui/NaoEncontrada';

export const rotas: RouteObject[] = [
  {
    Component: Layout,
    HydrateFallback: CarregandoPagina,
    children: [
      { index: true, Component: HomePage },
      {
        path: 'calendario',
        lazy: () =>
          import('../features/calendario/CalendarioPage').then((m) => ({
            Component: m.CalendarioPage,
          })),
      },
      {
        path: 'calendario/:rodada',
        lazy: () =>
          import('../features/calendario/ResultadoPage').then((m) => ({
            Component: m.ResultadoPage,
          })),
      },
      {
        path: 'classificacao',
        lazy: () =>
          import('../features/campeonato/ClassificacaoPage').then((m) => ({
            Component: m.ClassificacaoPage,
          })),
      },
      {
        path: 'carro',
        lazy: () =>
          import('../features/carro-explicado/CarroExplicadoPage').then((m) => ({
            Component: m.CarroExplicadoPage,
          })),
      },
      {
        path: 'volante',
        lazy: () =>
          import('../features/volante/VolantePage').then((m) => ({
            Component: m.VolantePage,
          })),
      },
      {
        path: 'circuitos',
        lazy: () =>
          import('../features/circuitos/CircuitosPage').then((m) => ({
            Component: m.CircuitosPage,
          })),
      },
      {
        path: 'circuitos/:id',
        lazy: () =>
          import('../features/circuitos/FichaDoCircuitoPage').then((m) => ({
            Component: m.FichaDoCircuitoPage,
          })),
      },
      {
        path: 'comparar',
        lazy: () =>
          import('../features/comparar/ComparacaoPage').then((m) => ({
            Component: m.ComparacaoPage,
          })),
      },
      {
        path: 'pilotos',
        lazy: () =>
          import('../features/pilotos/PilotosPage').then((m) => ({ Component: m.PilotosPage })),
      },
      {
        path: 'pilotos/:id',
        lazy: () =>
          import('../features/pilotos/PilotoDetalhesPage').then((m) => ({
            Component: m.PilotoDetalhesPage,
          })),
      },
      {
        path: 'garagem',
        lazy: () =>
          import('../features/montagem/MontagemPage').then((m) => ({ Component: m.MontagemPage })),
      },
      {
        path: 'meu-carro',
        lazy: () =>
          import('../features/montagem/MeuCarroPage').then((m) => ({
            Component: m.MeuCarroPage,
          })),
      },
      {
        path: 'pilotos/:id/garagem',
        lazy: () =>
          import('../features/garagem/GaragemPage').then((m) => ({ Component: m.GaragemPage })),
      },
      {
        path: 'entrar',
        lazy: () =>
          import('../features/sessao/EntrarPage').then((m) => ({ Component: m.EntrarPage })),
      },
      {
        Component: ApenasAdministrador,
        children: [
          {
            path: 'pilotos/novo',
            lazy: () =>
              import('../features/pilotos/PilotoFormPage').then((m) => ({
                Component: m.PilotoFormPage,
              })),
          },
          {
            path: 'equipes/gerenciar',
            lazy: () =>
              import('../features/equipes/GerenciarEquipesPage').then((m) => ({
                Component: m.GerenciarEquipesPage,
              })),
          },
          {
            path: 'pilotos/:id/editar',
            lazy: () =>
              import('../features/pilotos/PilotoFormPage').then((m) => ({
                Component: m.PilotoFormPage,
              })),
          },
        ],
      },
      {
        path: 'equipes',
        lazy: () =>
          import('../features/dicionario/EquipesPage').then((m) => ({ Component: m.EquipesPage })),
      },
      {
        path: 'equipes/:id',
        lazy: () =>
          import('../features/dicionario/FichaDaEquipePage').then((m) => ({
            Component: m.FichaDaEquipePage,
          })),
      },
      {
        path: 'glossario',
        lazy: () =>
          import('../features/glossario/GlossarioPage').then((m) => ({
            Component: m.GlossarioPage,
          })),
      },
      {
        path: 'historia',
        lazy: () =>
          import('../features/historia/HistoriaPage').then((m) => ({
            Component: m.HistoriaPage,
          })),
      },
      {
        path: 'historia/carros',
        lazy: () =>
          import('../features/carros/HistoriaDosCarrosPage').then((m) => ({
            Component: m.HistoriaDosCarrosPage,
          })),
      },
      {
        path: 'historia/drs',
        lazy: () =>
          import('../features/historia-do-drs/HistoriaDoDrsPage').then((m) => ({
            Component: m.HistoriaDoDrsPage,
          })),
      },
      {
        path: 'historia/pilotos',
        lazy: () =>
          import('../features/pilotos-da-historia/PilotosDaHistoriaPage').then((m) => ({
            Component: m.PilotosDaHistoriaPage,
          })),
      },
      {
        path: 'historia/pilotos/:id',
        lazy: () =>
          import('../features/pilotos-da-historia/FichaDoPilotoPage').then((m) => ({
            Component: m.FichaDoPilotoPage,
          })),
      },
      {
        path: 'historia/:ano',
        lazy: () =>
          import('../features/historia/TemporadaHistoricaPage').then((m) => ({
            Component: m.TemporadaHistoricaPage,
          })),
      },
      { path: '*', Component: NaoEncontrada },
    ],
  },
];
