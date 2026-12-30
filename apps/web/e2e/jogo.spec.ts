import { type BrowserContext, expect, test } from '@playwright/test';
import { criarConta, semRolagemLateral } from './apoio/conta';

// O 3D não muda o que estes testes conferem, e sem placa de vídeo ele só atrasa.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('drs:largada-automatica', '1');
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...pedido) {
      return String(pedido[0]).startsWith('webgl') ? null : original.apply(this, pedido);
    } as typeof original;
  });
});

test('as telas do jogo abrem sem conta e cabem na largura', async ({ page }) => {
  for (const tela of [
    '/jogar',
    '/oficina',
    '/baus',
    '/colecao',
    '/meu-piloto',
    '/corrida',
    '/garagem',
    '/garagem?montar=1',
    '/personalizar',
  ]) {
    await page.goto(tela);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await semRolagemLateral(page);
  }
});

/** Uma conta só para a sequência toda: o servidor limita quantas se criam por minuto. */
test.describe.serial('com conta', () => {
  let conta: Awaited<ReturnType<BrowserContext['storageState']>>;

  test.beforeAll(async ({ browser }) => {
    const contexto = await browser.newContext();
    await criarConta(await contexto.newPage());
    conta = await contexto.storageState();
    await contexto.close();
  });

  test.beforeEach(async ({ context }) => {
    await context.setStorageState(conta);
  });

  test('as telas do jogo abrem e cabem na largura', async ({ page }) => {
    for (const tela of [
      '/jogar',
      '/oficina',
      '/baus',
      '/colecao',
      '/meu-piloto',
      '/corrida?modo=carreira',
      '/garagem',
      '/conta',
    ]) {
      await page.goto(tela);
      await expect(page.getByRole('main').getByRole('heading').first()).toBeAttached();
      await semRolagemLateral(page);
    }
  });

  test('abre um baú e volta para a tela dos baús', async ({ page }) => {
    await page.goto('/baus');
    const cartao = page.getByRole('article').filter({ hasText: 'Baú grátis' });
    await cartao.getByRole('button', { name: 'Pegar' }).click();

    const janela = page.getByRole('dialog', { name: 'Baú grátis' });
    await janela.getByRole('button', { name: 'Continuar' }).click({ timeout: 10_000 });
    await expect(janela).toBeHidden();
    await expect(cartao).toContainText('Volta em');
  });

  test('o carro ganho sai do cartão, é pintado e continua pintado', async ({ page }) => {
    await page.goto('/colecao?aba=carros');
    await page.getByRole('button', { name: 'Personalizar: Kart da escola' }).click();
    await expect(page).toHaveURL(/\/personalizar/);

    const azul = page.getByRole('button', { name: '#1d3fb0' });
    await page.getByRole('tab', { name: 'Pintura' }).click();
    await azul.click();
    const salvar = page.getByRole('button', { name: 'Salvar carro' });
    await salvar.click();
    await expect(salvar).toBeDisabled();

    await page.reload();
    await page.getByRole('tab', { name: 'Pintura' }).click();
    await expect(azul).toHaveAttribute('aria-pressed', 'true');
    await semRolagemLateral(page);
  });

  test('larga uma corrida e vê a pista', async ({ page }) => {
    await page.goto('/corrida');
    const largar = page.getByRole('button', { name: 'Largar', exact: true });
    await expect(largar).toBeInViewport();
    await largar.click();

    await expect(page.getByRole('img', { name: /Mapa de/ })).toBeVisible({ timeout: 20_000 });
    await semRolagemLateral(page);
  });
});
