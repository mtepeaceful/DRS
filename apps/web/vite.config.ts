/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const DESCRICAO =
  'Data Retrieval System, um projeto de fã sobre a Fórmula 1: temporada atual, resultados, comparação de pilotos e a história desde 1950.';

function tagsDePrevia(urlDoSite: string | undefined): Plugin {
  const tags = [
    ['og:type', 'website'],
    ['og:site_name', 'DRS'],
    ['og:title', 'DRS · Data Retrieval System'],
    ['og:description', DESCRICAO],
    ['og:locale', 'pt_BR'],
    ...(urlDoSite
      ? [
          ['og:url', urlDoSite],
          ['og:image', new URL('/og.png', urlDoSite).href],
          ['og:image:width', '1200'],
          ['og:image:height', '630'],
        ]
      : []),
  ];

  return {
    name: 'tags-de-previa',
    transformIndexHtml: () => [
      ...tags.map(([property, content]) => ({
        tag: 'meta',
        attrs: { property, content },
        injectTo: 'head' as const,
      })),
      {
        tag: 'meta',
        attrs: { name: 'twitter:card', content: 'summary_large_image' },
        injectTo: 'head' as const,
      },
    ],
  };
}

/**
 * O HTML já pede o /health da API antes de baixar o JavaScript: se a API
 * estiver dormindo, ela começa a acordar uns segundos mais cedo.
 */
function acordarApi(urlDaApi: string | undefined): Plugin {
  return {
    name: 'acordar-api',
    transformIndexHtml: () =>
      urlDaApi
        ? [
            {
              tag: 'link',
              attrs: {
                rel: 'preconnect',
                href: new URL(urlDaApi).origin,
                crossorigin: 'anonymous',
              },
              injectTo: 'head' as const,
            },
            {
              tag: 'link',
              attrs: {
                rel: 'preload',
                href: `${urlDaApi.replace(/\/$/, '')}/health`,
                as: 'fetch',
                crossorigin: 'anonymous',
              },
              injectTo: 'head' as const,
            },
          ]
        : [],
  };
}

function validarUrl(nome: string, valor: string | undefined) {
  if (valor === undefined || valor === '') {
    return;
  }

  let url: URL;

  try {
    url = new URL(valor);
  } catch {
    throw new Error(`${nome} precisa ser um endereço completo, mas recebeu "${valor}".`);
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error(`${nome} precisa começar com https://, mas recebeu "${valor}".`);
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  validarUrl('VITE_API_URL', env.VITE_API_URL);
  validarUrl('VITE_SITE_URL', env.VITE_SITE_URL);

  return {
    plugins: [
      react(),
      tagsDePrevia(env.VITE_SITE_URL || undefined),
      acordarApi(env.VITE_API_URL || undefined),
    ],
    define: {
      // Muda a cada deploy (o Render informa o commit): os dados guardados no
      // navegador por uma versão do site não passam para a seguinte.
      __VERSAO_DO_SITE__: JSON.stringify(process.env.RENDER_GIT_COMMIT ?? String(Date.now())),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./test/preparar.ts'],
      include: ['test/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      testTimeout: 15_000,
      expect: { poll: { timeout: 10_000 } },
    },
    build: {
      // Duas páginas: o site (index.html) e a corrida em 1ª pessoa (3D, página própria).
      rollupOptions: {
        input: {
          site: 'index.html',
          primeiraPessoa: 'primeira-pessoa.html',
        },
      },
      // Fontes nunca viram data: no CSS: a CSP do site (font-src 'self') bloqueia.
      assetsInlineLimit: (arquivo) =>
        arquivo.includes('country-flag-icons') || /\.(woff2?|ttf|otf)$/.test(arquivo)
          ? false
          : undefined,
    },
    // Nos testes de ponta a ponta o site compilado também fala com a conta pelo
    // próprio domínio, como no Render.
    preview: {
      proxy: {
        '/api/conta': {
          target: process.env.API_DA_PREVIA ?? 'http://localhost:3333',
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:3333',
          rewrite: (path) => path.replace(/^\/api/, ''),
          // A sala ao vivo usa WebSocket.
          ws: true,
        },
      },
    },
  };
});
