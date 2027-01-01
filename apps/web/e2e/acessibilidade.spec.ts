import { createRequire } from 'node:module';
import { expect, type Page, test } from '@playwright/test';
import { criarConta } from './apoio/conta';

const axe = createRequire(import.meta.url).resolve('axe-core');

/** Roda o axe (WCAG 2.1 A e AA) e devolve as violações, com os elementos. */
async function violacoes(page: Page) {
  // A página entra com uma animação de opacidade: com ela no meio, o axe mede o
  // contraste sobre a cor misturada e acusa texto que, parado, está certo.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animacao) =>
          animacao.effect?.getComputedTiming().iterations === Infinity ||
          animacao.playState !== 'running',
      ),
  );
  await page.addScriptTag({ path: axe });
  return page.evaluate(async () => {
    const resultado = await (
      window as unknown as {
        axe: {
          run: (
            contexto: Document,
            opcoes: object,
          ) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>;
        };
      }
    ).axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return resultado.violations.map((violacao) => ({
      regra: violacao.id,
      onde: violacao.nodes.map((no) => no.target.join(' ')),
    }));
  });
}

test.describe('acessibilidade da garagem', () => {
  test('a garagem não tem violações do WCAG AA', async ({ page }) => {
    await page.goto('/garagem?equipe=ferrari&pneus=macio');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(await violacoes(page)).toEqual([]);
  });

  test('a janela de renomear prende o foco e não tem violações', async ({ page }) => {
    await page.goto('/personalizar?equipe=ferrari');
    await page.getByRole('button', { name: 'Renomear' }).click();
    const janela = page.getByRole('dialog', { name: 'Renomear o carro' });
    await expect(janela).toBeVisible();
    await expect(janela.getByLabel('Nome do carro')).toBeFocused();

    expect(await violacoes(page)).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();
    await expect(page.getByRole('button', { name: 'Renomear' })).toBeFocused();
  });

  test('a vitrine de garagens não tem violações do WCAG AA', async ({ page }) => {
    await page.goto('/garagens');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(await violacoes(page)).toEqual([]);
  });
});

test.describe('acessibilidade da pintura e dos adesivos', () => {
  for (const aba of [
    'Peças',
    'Pintura',
    'Adesivos',
    'Coleção',
    'Volante e acerto',
    'Foto e mais',
  ]) {
    test(`a aba ${aba} não tem violações do WCAG AA`, async ({ page }) => {
      await page.goto('/personalizar?equipe=ferrari');
      await page.getByRole('tab', { name: aba }).click();
      await expect(page.getByRole('tabpanel', { name: aba })).toBeVisible();

      expect(await violacoes(page)).toEqual([]);
    });
  }
});

test.describe('acessibilidade das telas do jogo', () => {
  for (const pagina of ['/jogar', '/oficina', '/baus', '/corrida', '/corrida?modo=carreira']) {
    test(`${pagina} não tem violações do WCAG AA`, async ({ page }) => {
      await page.goto(pagina);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();

      expect(await violacoes(page)).toEqual([]);
    });
  }

  test('com conta, as peças, os baús, a coleção e o editor do carro ganho não têm violações', async ({
    page,
  }) => {
    await criarConta(page);
    for (const pagina of ['/oficina', '/baus', '/meu-piloto']) {
      await page.goto(pagina);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      await expect(page.getByText(/ CR$/).first()).toBeVisible();
      expect(await violacoes(page)).toEqual([]);
    }
    await page.goto('/colecao');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await violacoes(page)).toEqual([]);

    await page.goto('/garagem');
    const personalizar = page.getByRole('link', { name: 'Editar: Kart da escola' });
    await expect(personalizar).toBeVisible();
    expect(await violacoes(page)).toEqual([]);

    await personalizar.click();
    await expect(page.getByRole('button', { name: 'Salvar carro' })).toBeVisible();
    expect(await violacoes(page)).toEqual([]);
  });
});

test.describe('acessibilidade das informações da F1', () => {
  for (const pagina of [
    '/historia/recordes',
    '/regras-de-2027',
    '/carro?ver=dados&parada=laco',
    '/carro?ver=dados&parada=tela',
  ]) {
    test(`${pagina} não tem violações do WCAG AA`, async ({ page }) => {
      await page.goto(pagina);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      expect(await violacoes(page)).toEqual([]);
    });
  }
});
