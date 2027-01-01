import { chromium, expect, test, type Page } from '@playwright/test';
import lighthouse from 'lighthouse';
import { NAVEGADOR } from '../playwright.desempenho.config';

/**
 * Limites folgados de propósito: o navegador dos testes desenha o 3D sem
 * placa de vídeo (SwiftShader), bem mais devagar que um computador de
 * verdade. Eles pegam regressões grandes, como o carro voltar a congelar a
 * página por quase um segundo na troca de equipe.
 */
const NO_CI = Boolean(process.env.CI);
// A máquina do GitHub tem 2 núcleos e desenha o 3D uns três vezes mais devagar
// que um computador comum sem placa de vídeo: lá a troca congela ~830 ms (aqui,
// ~240 ms; com o código antigo, ~750 ms aqui). E a mesma página tira de 84 a 91
// lá, contra 92 aqui. Os limites do CI ainda pegam o código antigo, que lá
// deve congelar uns 2,5 s (pela mesma proporção), e a queda para 70 que
// este vigia já pegou.
const NOTA_MINIMA = NO_CI ? 80 : 85;
const CARRO_LEVE_NA_TELA_MS = 8000;
const MAIOR_TRAVADA_NA_TROCA_MS = NO_CI ? 1200 : 600;
const MEDICOES_DO_LIGHTHOUSE = 5;

async function vigiarPagina(page: Page) {
  const violacoes: string[] = [];
  page.on('console', (mensagem) => {
    if (mensagem.text().startsWith('CSP ')) {
      violacoes.push(mensagem.text());
    }
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (evento) =>
      // Roda na página: a violação chega ao teste pelo console.
      // eslint-disable-next-line no-console
      console.error(`CSP ${evento.violatedDirective} ${evento.blockedURI}`),
    );
    const janela = window as unknown as { travadas: number[] };
    janela.travadas = [];
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) {
        janela.travadas.push(entrada.duration);
      }
    }).observe({ type: 'longtask', buffered: true });
  });
  return violacoes;
}

const esperarMarca = (page: Page, nome: string) =>
  page.waitForFunction((marca) => performance.getEntriesByName(marca).length > 0, nome, {
    timeout: 60_000,
    polling: 16,
  });

const maiorTravada = (page: Page) =>
  page.evaluate(() => {
    const janela = window as unknown as { travadas: number[] };
    return Math.max(0, ...janela.travadas.splice(0));
  });

test('o carro 3D aparece rápido, sem violar a CSP e sem congelar na troca de equipe', async ({
  page,
}) => {
  const violacoes = await vigiarPagina(page);
  await page.goto('/garagem?montar=1');

  const palco = page.locator('main [role=group][data-foto-do-carro]');

  // Sem placa de vídeo, o 3D (e a foto no palco) só começa quando a pessoa
  // mexe na página.
  const inicio = Date.now();
  await palco.scrollIntoViewIfNeeded();
  await page.mouse.move(10, 10);
  await page.mouse.move(20, 20);
  await expect(palco).toHaveCSS('background-image', /lado\.[0-9a-f]{8}\.webp/);
  await esperarMarca(page, 'drs:carro-na-tela:leve:mcl40');
  expect(Date.now() - inicio).toBeLessThan(CARRO_LEVE_NA_TELA_MS);
  await esperarMarca(page, 'drs:carro-na-tela:completo:mcl40');

  // Troca para uma equipe cujo carro completo chegou com o mouse parado nela.
  const mercedes = page
    .getByRole('group', { name: 'Equipe' })
    .getByText('Mercedes', { exact: true });
  await mercedes.hover();
  await page.waitForFunction(() => performance.getEntriesByName('drs:carro:completo:w17').length);
  await maiorTravada(page);
  await mercedes.click();
  await esperarMarca(page, 'drs:carro-na-tela:completo:w17');
  expect(await maiorTravada(page)).toBeLessThan(MAIOR_TRAVADA_NA_TROCA_MS);

  expect(violacoes).toEqual([]);
});

for (const caminho of ['/', '/calendario', '/garagem', '/carro']) {
  test(`Lighthouse de ${caminho} no celular fica em ${NOTA_MINIMA} ou mais`, async ({
    baseURL,
  }) => {
    const porta = 9300 + Math.floor(Math.random() * 500);
    const navegador = await chromium.launch({
      args: [`--remote-debugging-port=${porta}`],
      ...NAVEGADOR,
    });

    try {
      // A mediana de cinco medições: uma só varia até 7 pontos na máquina do GitHub.
      const notas: number[] = [];
      for (let vez = 0; vez < MEDICOES_DO_LIGHTHOUSE; vez += 1) {
        const resultado = await lighthouse(`${baseURL}${caminho}`, {
          port: porta,
          onlyCategories: ['performance'],
          logLevel: 'error',
        });
        notas.push(Math.round((resultado?.lhr.categories.performance?.score ?? 0) * 100));
      }
      const mediana = notas.sort((a, b) => a - b)[Math.floor(notas.length / 2)] ?? 0;
      test.info().annotations.push({ type: 'notas', description: notas.join(', ') });
      expect(mediana, `notas: ${notas.join(', ')}`).toBeGreaterThanOrEqual(NOTA_MINIMA);
    } finally {
      await navegador.close();
    }
  });
}
