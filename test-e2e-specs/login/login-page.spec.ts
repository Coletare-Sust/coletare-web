// Login page (src/app/page.tsx): form, client validation, failure handling and password reset.
// Anonymous visitor, and every backend call that would have a side effect is stubbed, so this
// file neither burns the login rate limit (POST /auth/login -> 429) nor sends real e-mails.

import { test, expect } from '../fixtures';
import { ANONYMOUS, stubApi } from '../helpers/stub';

test.use({ storageState: ANONYMOUS });

test.describe('Login page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('invalid e-mail format shows the validation error and never calls the API', async ({ page }) => {
    const loginCalls = await stubApi(page, '**/auth/login', { status: 401 });

    await page.getByPlaceholder('Insira seu email').fill('coletagmail');
    await page.getByPlaceholder('Insira sua senha').fill('123');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText('Insira um e-mail válido')).toBeVisible();
    await expect(page).toHaveURL(/localhost:3000\/?$/);
    expect(loginCalls).toHaveLength(0);
  });

  test('wrong credentials show an error toast and keep the user on the login page', async ({ page }) => {
    const loginCalls = await stubApi(page, '**/auth/login', {
      status: 401,
      json: { message: 'Credenciais inválidas' },
    });

    await page.getByPlaceholder('Insira seu email').fill('naoexiste@coletare.com');
    await page.getByPlaceholder('Insira sua senha').fill('senha-errada');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText('Credenciais incorretas ou erro de comunicação.')).toBeVisible();
    await expect(page).not.toHaveURL(/dashboard/);
    expect(loginCalls).toHaveLength(1);
    expect(loginCalls[0].body).toMatchObject({ email: 'naoexiste@coletare.com', authType: 'LOCAL' });
  });

  test('submit button is disabled while the login request is in flight', async ({ page }) => {
    await stubApi(page, '**/auth/login', { status: 401, delayMs: 1500 });

    await page.getByPlaceholder('Insira seu email').fill('teste@coletare.com');
    await page.getByPlaceholder('Insira sua senha').fill('qualquer');

    const submit = page.locator('form button[type="submit"]');
    await submit.click();

    // Button swaps its label for a spinner and is disabled (components/atoms/Button)
    await expect(submit).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Entrar' })).toHaveCount(0);

    // ...and goes back to normal once the (failed) request settles
    await expect(page.getByText('Credenciais incorretas ou erro de comunicação.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });
});

test.describe('Login page - password reset', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('"Redefinir senha?" without an e-mail asks for it and sends nothing', async ({ page }) => {
    const resetCalls = await stubApi(page, '**/auth/password-reset/request');

    await page.getByRole('button', { name: /Redefinir senha\?/i }).click();

    // "Preecha o campo de email." (typo, current branch) / "Preencha o campo de e-mail." (main)
    await expect(page.getByText(/Pree?n?cha o campo de e-?mail\./)).toBeVisible();
    expect(resetCalls).toHaveLength(0);
  });

  test('"Redefinir senha?" with an e-mail requests the reset and confirms to the user', async ({ page }) => {
    // Stubbed on purpose: the real endpoint sends an e-mail to whatever address is typed
    const resetCalls = await stubApi(page, '**/auth/password-reset/request');

    await page.getByPlaceholder('Insira seu email').fill('teste@email.com');
    await page.getByRole('button', { name: /Redefinir senha\?/i }).click();

    await expect(page.getByText('Email de redefinição de senha enviado.')).toBeVisible();
    expect(resetCalls).toHaveLength(1);
    expect(resetCalls[0]).toMatchObject({ method: 'POST', body: { email: 'teste@email.com' } });
  });

  test('"Redefinir senha?" shows an error when the backend refuses', async ({ page }) => {
    await stubApi(page, '**/auth/password-reset/request', { status: 500, json: { message: 'boom' } });

    await page.getByPlaceholder('Insira seu email').fill('teste@email.com');
    await page.getByRole('button', { name: /Redefinir senha\?/i }).click();

    await expect(
      page.getByText('Não foi possível solicitar a redefinição de senha no momento.'),
    ).toBeVisible();
  });
});
