import { defineConfig, devices } from '@playwright/test';

/**
 * Vigia de desempenho: o site de produção (dist, com os cabeçalhos e a CSP de
 * render.yaml) contra a API em modo memória. Falha se o Lighthouse cair ou se
 * o carro 3D voltar a demorar ou a congelar a página. Rode depois do build:
 * pnpm --filter @drs/web build && pnpm --filter @drs/web test:desempenho
 */
const API = 'http://127.0.0.1:3335';
const SITE = 'http://127.0.0.1:5175';
// No CI, o Chrome do sistema; fora dele, um Chromium indicado em CHROMIUM (opcional).
export const NAVEGADOR = process.env.CI
  ? { channel: 'chrome' }
  : process.env.CHROMIUM
    ? { executablePath: process.env.CHROMIUM }
    : {};

export default defineConfig({
  testDir: './desempenho',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 300_000,
  use: {
    baseURL: SITE,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'off',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], ...NAVEGADOR, launchOptions: NAVEGADOR },
    },
  ],
  webServer: [
    {
      command: 'node --import tsx src/server.ts',
      cwd: '../api',
      url: `${API}/health`,
      reuseExistingServer: false,
      env: {
        PORT: '3335',
        HOST: '127.0.0.1',
        LOG_LEVEL: 'warn',
        ARMAZENAMENTO: 'memoria',
        TAREFAS_EM_SEGUNDO_PLANO: 'false',
        ORIGENS_PERMITIDAS: SITE,
        SEGREDO_DA_CONTA: 'segredo-da-conta-nos-testes-de-desempenho-com-folga',
        URL_DO_SITE: SITE,
      },
    },
    {
      command: 'node scripts/servidor-de-producao.mjs',
      url: SITE,
      reuseExistingServer: false,
      env: { API_URL: API, PORTA: '5175' },
    },
  ],
});
