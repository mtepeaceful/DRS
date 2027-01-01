import { redirect } from 'react-router';
import type { RouteObject } from 'react-router';
import { HomePage } from '../features/home/HomePage';
import { CarregandoPagina } from '../shared/ui/CarregandoPagina';
import { ErroNaPagina } from '../shared/ui/ErroNaPagina';
import { Layout } from '../shared/ui/Layout';
import { NaoEncontrada } from '../shared/ui/NaoEncontrada';

export const rotas: RouteObject[] = [
  {
    Component: Layout,
    HydrateFallback: CarregandoPagina,
    ErrorBoundary: ErroNaPagina,
    children: [
      {
        // Erro numa página (ex.: arquivo de uma versão antiga depois do deploy)
        // aparece dentro do layout, com o menu, e não na tela crua do React Router.
        ErrorBoundary: ErroNaPagina,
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
            path: 'jogar',
            lazy: () =>
              import('../features/jogar/JogarPage').then((m) => ({ Component: m.JogarPage })),
          },
          {
            path: 'garagem',
            lazy: () =>
              import('../features/montagem/MinhaGaragemPage').then((m) => ({
                Component: m.MinhaGaragemPage,
              })),
          },
          {
            path: 'oficina',
            lazy: () =>
              import('../features/oficina/OficinaPage').then((m) => ({ Component: m.OficinaPage })),
          },
          {
            path: 'baus',
            lazy: () =>
              import('../features/oficina/BausPage').then((m) => ({ Component: m.BausPage })),
          },
          {
            path: 'meu-piloto',
            lazy: () =>
              import('../features/oficina/MeuPilotoPage').then((m) => ({
                Component: m.MeuPilotoPage,
              })),
          },
          {
            path: 'colecao',
            lazy: () =>
              import('../features/oficina/ColecaoPage').then((m) => ({ Component: m.ColecaoPage })),
          },
          {
            path: 'personalizar',
            lazy: () =>
              import('../features/personalizar/PersonalizarPage').then((m) => ({
                Component: m.PersonalizarPage,
              })),
          },
          {
            path: 'pinturas',
            lazy: () =>
              import('../features/pinturas/TemporadaDasPinturasPage').then((m) => ({
                Component: m.TemporadaDasPinturasPage,
              })),
          },
          {
            // Virou a garagem; o endereço antigo continua abrindo.
            path: 'meu-carro',
            loader: () => redirect('/garagem'),
          },
          {
            path: 'garagens',
            lazy: () =>
              import('../features/perfil/GaragensPage').then((m) => ({
                Component: m.GaragensPage,
              })),
          },
          {
            path: 'corrida',
            lazy: () =>
              import('../features/corrida/CorridaPage').then((m) => ({ Component: m.CorridaPage })),
          },
          {
            path: 'corrida/grid',
            lazy: () =>
              import('../features/corrida/GridDaCorridaPage').then((m) => ({
                Component: m.GridDaCorridaPage,
              })),
          },
          {
            path: 'corrida/:id',
            lazy: () =>
              import('../features/corrida/CorridaGuardadaPage').then((m) => ({
                Component: m.CorridaGuardadaPage,
              })),
          },
          {
            path: 'desafio/:codigo',
            lazy: () =>
              import('../features/corrida/DesafioPage').then((m) => ({ Component: m.DesafioPage })),
          },
          {
            path: 'sala/:codigo',
            lazy: () =>
              import('../features/sala/SalaPage').then((m) => ({ Component: m.SalaPage })),
          },
          {
            path: 'ranking',
            lazy: () =>
              import('../features/corrida/RankingPage').then((m) => ({ Component: m.RankingPage })),
          },
          {
            path: 'perfil/:apelido',
            lazy: () =>
              import('../features/perfil/PerfilPage').then((m) => ({ Component: m.PerfilPage })),
          },
          {
            path: 'pilotos/:id/garagem',
            lazy: () =>
              import('../features/garagem/GaragemPage').then((m) => ({ Component: m.GaragemPage })),
          },
          {
            path: 'entrar',
            lazy: () =>
              import('../features/conta/EntrarPage').then((m) => ({ Component: m.EntrarPage })),
          },
          {
            path: 'boas-vindas',
            lazy: () =>
              import('../features/boas-vindas/BoasVindasPage').then((m) => ({
                Component: m.BoasVindasPage,
              })),
          },
          {
            path: 'criar-conta',
            lazy: () =>
              import('../features/conta/CriarContaPage').then((m) => ({
                Component: m.CriarContaPage,
              })),
          },
          {
            path: 'esqueci-a-senha',
            lazy: () =>
              import('../features/conta/EsqueciASenhaPage').then((m) => ({
                Component: m.EsqueciASenhaPage,
              })),
          },
          {
            path: 'nova-senha',
            lazy: () =>
              import('../features/conta/NovaSenhaPage').then((m) => ({
                Component: m.NovaSenhaPage,
              })),
          },
          {
            path: 'conta',
            lazy: () =>
              import('../features/conta/ContaPage').then((m) => ({ Component: m.ContaPage })),
          },
          {
            path: 'equipes',
            lazy: () =>
              import('../features/dicionario/EquipesPage').then((m) => ({
                Component: m.EquipesPage,
              })),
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
            path: 'senna',
            lazy: () =>
              import('../features/senna/SennaPage').then((m) => ({ Component: m.SennaPage })),
          },
          {
            path: 'historia/drs',
            lazy: () =>
              import('../features/historia-do-drs/HistoriaDoDrsPage').then((m) => ({
                Component: m.HistoriaDoDrsPage,
              })),
          },
          {
            path: 'historia/recordes',
            lazy: () =>
              import('../features/historia/RecordesPage').then((m) => ({
                Component: m.RecordesPage,
              })),
          },
          {
            path: 'regras-de-2027',
            lazy: () =>
              import('../features/regras-2027/Regras2027Page').then((m) => ({
                Component: m.Regras2027Page,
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
          {
            path: 'historia/:ano/:rodada',
            lazy: () =>
              import('../features/historia/CorridaHistoricaPage').then((m) => ({
                Component: m.CorridaHistoricaPage,
              })),
          },
          { path: '*', Component: NaoEncontrada },
        ],
      },
    ],
  },
];
