// Login (src/app/page.tsx + Auth provider) when the backend refuses or cannot be reached: the user sees one
// generic message (the backend's reason is never shown, so it cannot tell which accounts exist or are
// blocked), keeps the e-mail and can try again. POST /auth/login is stubbed or failed: no rate limit is used.
// The 401 case is in login-page.spec.ts.
// Migrated from test-e2e-specs/login/login-server-validation.spec.ts.

import { test, expect } from '../fixtures';
import { ANONYMOUS, failApi, stubApi } from '../helpers/stub';
import { errorToast, loginForm } from '../helpers/ui';

test.use({ storageState: ANONYMOUS });

const GENERIC = 'Credenciais incorretas ou erro de comunicação.';
const EMAIL = 'usuario@teste.com';

test.describe('Login - erros do servidor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(loginForm(page).email).toBeVisible({ timeout: 30_000 });
  });

  for (const [status, backendMessage] of [
    [403, 'Conta bloqueada: usuario@teste.com'],
    [500, 'NullPointerException at AuthService.java:42'],
  ] as const) {
    test(`resposta ${status} mostra a mensagem genérica, sem o detalhe do backend`, async ({ page }) => {
      const calls = await stubApi(page, '**/auth/login', { method: 'POST', status, json: { message: backendMessage } });
      const form = loginForm(page);

      await form.email.fill(EMAIL);
      await form.password.fill('SenhaTest123');
      await form.submit.click();

      await expect(errorToast(page, GENERIC)).toBeVisible();
      // Read once while the toast is up (a retrying toHaveCount(0) would pass after a leak auto-closes)
      expect(await page.getByText(backendMessage).count()).toBe(0);
      await expect(form.submit).toBeEnabled();
      await expect(page).not.toHaveURL(/dashboard/);
      expect(calls).toHaveLength(1);
    });
  }

  test('falha de rede mostra a mensagem genérica e permite tentar de novo', async ({ page }) => {
    const calls = await failApi(page, '**/auth/login', 'POST');
    const form = loginForm(page);

    await form.email.fill(EMAIL);
    await form.password.fill('SenhaTest123');
    await form.submit.click();

    await expect(errorToast(page, GENERIC)).toBeVisible();
    await expect(form.submit).toBeEnabled();
    await expect(page).not.toHaveURL(/dashboard/);
    expect(calls.length).toBeGreaterThan(0);
  });

  test('o e-mail continua preenchido depois de uma falha, e a nova tentativa envia de novo', async ({ page }) => {
    const calls = await stubApi(page, '**/auth/login', { method: 'POST', status: 401, json: { message: 'x' } });
    const form = loginForm(page);

    await form.email.fill(EMAIL);
    await form.password.fill('SenhaErrada');
    await form.submit.click();
    await expect(errorToast(page, GENERIC)).toBeVisible();
    await expect(form.email).toHaveValue(EMAIL);

    await form.password.fill('OutraSenha');
    await form.submit.click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[1].body).toMatchObject({ email: EMAIL, password: 'OutraSenha' });
  });
});
