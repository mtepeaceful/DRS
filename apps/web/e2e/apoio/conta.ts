import { expect, type Page } from '@playwright/test';

/** Cria uma conta nova e entra com ela. A API dos testes guarda tudo na memória. */
export async function criarConta(page: Page) {
  const apelido = `piloto${Date.now().toString(36)}`;
  await page.goto('/criar-conta');
  await page.getByLabel('Apelido').fill(apelido);
  await page.getByLabel('Email').first().fill(`${apelido}@exemplo.com`);
  await page.getByLabel('Senha', { exact: true }).fill('senha-longa-de-teste-123');
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Criar/ })
    .click();
  await expect(page).not.toHaveURL(/criar-conta/, { timeout: 15_000 });
}

/** Nada pode passar da largura da tela. */
export async function semRolagemLateral(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}
