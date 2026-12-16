// /avisos/cadastrar when the aviso cannot be created: the user is told, keeps the text and the image and can
// post again. An incomplete form never reaches the backend. POST /warning/{cityId}/city is stubbed or failed,
// so no aviso is created.
// Migrated from test-e2e-specs/avisos/cadastrar-aviso-server-validation.spec.ts.

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { failApi, stubApi } from '../helpers/stub';
import { errorToast } from '../helpers/ui';

const CREATE = '**/warning/*/city';
const TITLE = 'Aviso com erro no servidor';
const DESCRIPTION = 'Descrição de teste para os erros do servidor.';

async function attachImage(page: Page) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByText('anexar imagem').click();
  await (await chooser).setFiles(`${process.cwd()}/public/coletare-logo.png`);
  await expect(page.getByAltText('preview')).toBeVisible();
}

async function fillAll(page: Page) {
  await page.getByPlaceholder('Inserir título').fill(TITLE);
  await page.getByPlaceholder('Inserir descrição').fill(DESCRIPTION);
  await attachImage(page);
}

const post = (page: Page) => page.getByRole('button', { name: 'Realizar post' });

test.describe('Cadastrar aviso - erros do servidor', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/avisos/cadastrar');
    await expect(page.getByPlaceholder('Inserir título')).toBeVisible({ timeout: 30_000 });
  });

  test('erro 500 avisa o usuário, mantém o que foi preenchido e permite postar de novo', async ({ page }) => {
    const calls = await stubApi(page, CREATE, { method: 'POST', status: 500, json: { message: 'Erro interno' } });
    await fillAll(page);

    await post(page).click();

    await expect(errorToast(page, 'Erro ao criar aviso')).toBeVisible();
    await expect(page).toHaveURL(/\/avisos\/cadastrar$/);
    await expect(page.getByPlaceholder('Inserir título')).toHaveValue(TITLE);
    await expect(page.getByPlaceholder('Inserir descrição')).toHaveValue(DESCRIPTION);
    await expect(page.getByAltText('preview')).toBeVisible();
    await expect(post(page)).toBeEnabled();
    expect(calls).toHaveLength(1);
  });

  test('falha de rede avisa o usuário e reabilita o botão', async ({ page }) => {
    const calls = await failApi(page, CREATE, 'POST');
    await fillAll(page);

    await post(page).click();

    await expect(errorToast(page, 'Erro ao criar aviso')).toBeVisible();
    await expect(post(page)).toBeEnabled();
    await expect(page).toHaveURL(/\/avisos\/cadastrar$/);
    expect(calls.length).toBeGreaterThan(0);
  });

  test('o botão mostra "Enviando..." e fica desabilitado enquanto o aviso é enviado', async ({ page }) => {
    await stubApi(page, CREATE, { method: 'POST', status: 500, json: {}, delayMs: 1_500 });
    await fillAll(page);

    await post(page).click();

    await expect(page.getByRole('button', { name: 'Enviando...' })).toBeDisabled();
    await expect(post(page)).toBeEnabled();
  });

  for (const missing of ['imagem', 'título'] as const) {
    test(`sem ${missing} o aviso é barrado no cliente e nada é enviado`, async ({ page }) => {
      const calls = await stubApi(page, CREATE, { method: 'POST', status: 201 });

      if (missing !== 'título') await page.getByPlaceholder('Inserir título').fill(TITLE);
      await page.getByPlaceholder('Inserir descrição').fill(DESCRIPTION);
      if (missing !== 'imagem') await attachImage(page);
      await post(page).click();

      await expect(errorToast(page, 'Preencha todos os campos!')).toBeVisible();
      await expect(page).toHaveURL(/\/avisos\/cadastrar$/);
      expect(calls).toHaveLength(0);
    });
  }
});
