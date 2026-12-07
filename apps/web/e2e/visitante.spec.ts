import { expect, test } from '@playwright/test';

test('navega pelo menu até o grid e as equipes', async ({ page }) => {
  await page.goto('/pilotos');

  await expect(page.getByRole('heading', { level: 1, name: 'Grid de pilotos' })).toBeVisible();

  // No celular, as páginas ficam no botão Menu; no computador, no grupo
  // Temporada do menu do topo.
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) {
    await menu.click();
    await page
      .getByRole('navigation', { name: 'Todas as páginas' })
      .getByRole('link', { name: /^Equipes/ })
      .click();
  } else {
    const principal = page.getByRole('navigation', { name: 'Principal' });
    await principal.getByRole('button', { name: 'Temporada' }).click();
    await principal.getByRole('link', { name: /^Equipes/ }).click();
  }

  await expect(page).toHaveURL(/\/equipes$/);
  const trilha = page.getByRole('navigation', { name: 'Você está em' });
  await expect(trilha).toContainText('Temporada');
  await expect(trilha.locator('[aria-current="page"]')).toHaveText('Equipes');
});

test('pede login para cadastrar e lembra de onde a pessoa veio', async ({ page }) => {
  await page.goto('/pilotos/novo');

  await expect(page).toHaveURL(/\/entrar\?voltar=%2Fpilotos%2Fnovo$/);
  await expect(page.getByRole('heading', { name: 'Área do administrador' })).toBeVisible();
});

test('mostra uma página própria para endereço inexistente', async ({ page }) => {
  await page.goto('/endereco-que-nao-existe');

  await expect(page.getByRole('heading', { name: 'Essa página saiu da pista' })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('cabe na tela sem rolagem lateral', async ({ page }) => {
  await page.goto('/pilotos');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );

  expect(sobra).toBeLessThanOrEqual(0);
});

test('pode ser instalado e tem prévia ao compartilhar', async ({ page, request }) => {
  await page.goto('/');

  const manifesto = await request.get('/manifest.webmanifest');
  expect(manifesto.ok()).toBe(true);
  expect(await manifesto.json()).toMatchObject({ short_name: 'DRS', display: 'standalone' });
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'DRS · Data Retrieval System',
  );
  expect((await request.get('/icone-512.png')).headers()['content-type']).toBe('image/png');
});
