// /reset-password (src/app/reset-password/page.tsx): the page behind the link of the reset e-mail.
// Token validity is decided by the backend, so the confirm call is stubbed to cover both outcomes.

import { test, expect } from '../fixtures';
import { ANONYMOUS, stubApi } from '../helpers/stub';
import { loginForm } from '../helpers/ui';

test.use({ storageState: ANONYMOUS });

const NEW_PASSWORD = 'NovaSenha123';

test.describe('Reset password page', () => {
  test('without a token it explains the link is invalid and offers the way back', async ({ page }) => {
    await page.goto('/reset-password');

    await expect(page.getByRole('heading', { name: 'Definir senha' })).toBeVisible();
    await expect(page.getByText(/Link inválido/)).toBeVisible();
    await expect(page.getByPlaceholder('Mínimo de 8 caracteres')).toHaveCount(0);

    await page.getByRole('link', { name: 'Ir para o login' }).click();
    await expect(page).toHaveURL(/localhost:3000\/?$/);
    await expect(loginForm(page).email).toBeVisible();
  });

  test('rejects a password shorter than 8 characters', async ({ page }) => {
    const confirmCalls = await stubApi(page, '**/auth/password-reset/confirm');
    await page.goto('/reset-password?token=abc123');

    await page.getByPlaceholder('Mínimo de 8 caracteres').fill('1234567');
    await page.getByPlaceholder('Repita a nova senha').fill('1234567');
    await page.getByRole('button', { name: 'Salvar senha' }).click();

    await expect(page.getByText('A senha deve ter no mínimo 8 caracteres')).toBeVisible();
    expect(confirmCalls).toHaveLength(0);
  });

  test('rejects a confirmation that does not match', async ({ page }) => {
    const confirmCalls = await stubApi(page, '**/auth/password-reset/confirm');
    await page.goto('/reset-password?token=abc123');

    await page.getByPlaceholder('Mínimo de 8 caracteres').fill(NEW_PASSWORD);
    await page.getByPlaceholder('Repita a nova senha').fill(`${NEW_PASSWORD}x`);
    await page.getByRole('button', { name: 'Salvar senha' }).click();

    await expect(page.getByText('As senhas não coincidem')).toBeVisible();
    expect(confirmCalls).toHaveLength(0);
  });

  test('sends the token and the new password, then confirms success', async ({ page }) => {
    const confirmCalls = await stubApi(page, '**/auth/password-reset/confirm');
    await page.goto('/reset-password?token=abc123');

    await page.getByPlaceholder('Mínimo de 8 caracteres').fill(NEW_PASSWORD);
    await page.getByPlaceholder('Repita a nova senha').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Salvar senha' }).click();

    await expect(page.getByText(/Senha definida com sucesso/)).toBeVisible();
    expect(confirmCalls).toHaveLength(1);
    expect(confirmCalls[0]).toMatchObject({
      method: 'POST',
      body: { token: 'abc123', newPassword: NEW_PASSWORD },
    });

    await expect(page.getByRole('link', { name: 'Ir para o login' })).toBeVisible();
  });

  test('shows an error when the link expired or was already used', async ({ page }) => {
    await stubApi(page, '**/auth/password-reset/confirm', {
      status: 400,
      json: { message: 'Token inválido' },
    });
    await page.goto('/reset-password?token=expirado');

    await page.getByPlaceholder('Mínimo de 8 caracteres').fill(NEW_PASSWORD);
    await page.getByPlaceholder('Repita a nova senha').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Salvar senha' }).click();

    await expect(page.getByText(/Não foi possível definir a senha/)).toBeVisible();
    // Still on the form so the user can try again / go back
    await expect(page.getByRole('button', { name: 'Salvar senha' })).toBeEnabled();
    await expect(page.getByText(/Senha definida com sucesso/)).toHaveCount(0);
  });
});
