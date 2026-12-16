// Login page (src/app/page.tsx) seen from an anonymous attacker: hostile input in the e-mail field must be
// stopped by the client validation (src/common/validation/email.ts) before any request reaches the backend,
// and the password must never be shown. POST /auth/login is stubbed in every test: it is rate limited
// (429) and none of these tests needs a real answer.
// Migrated from test-e2e-specs/security/login-security.spec.ts. The test that sent a wrong password to the
// real backend was dropped: login-page.spec.ts covers it with a stub, without burning the rate limit.

import { test, expect } from '../fixtures';
import { ANONYMOUS, stubApi } from '../helpers/stub';
import { collectDialogs, loginForm } from '../helpers/ui';

test.use({ storageState: ANONYMOUS });

const INVALID_EMAIL = 'Insira um e-mail válido';

test.describe('Segurança da tela de login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(loginForm(page).email).toBeVisible({ timeout: 30_000 });
  });

  test('SQL injection no e-mail é barrado no cliente e nenhuma requisição é enviada', async ({ page }) => {
    const loginCalls = await stubApi(page, '**/auth/login', { method: 'POST', status: 401 });
    const form = loginForm(page);

    await form.email.fill("' OR '1'='1'--");
    await form.password.fill('qualquercoisa1');
    await form.submit.click();

    await expect(page.getByText(INVALID_EMAIL)).toBeVisible();
    await expect(page).not.toHaveURL(/dashboard/);
    expect(loginCalls).toHaveLength(0);
  });

  test('payload de XSS no e-mail é recusado e não é executado', async ({ page }) => {
    const dialogs = collectDialogs(page);
    const loginCalls = await stubApi(page, '**/auth/login', { method: 'POST', status: 401 });
    const form = loginForm(page);

    await form.email.fill('<img src=x onerror=alert(1)>@x.com');
    await form.password.fill('qualquercoisa1');
    await form.submit.click();

    await expect(page.getByText(INVALID_EMAIL)).toBeVisible();
    expect(loginCalls).toHaveLength(0);
    expect(dialogs).toEqual([]);
  });

  test('e-mails malformados são recusados pela validação do cliente', async ({ page }) => {
    const loginCalls = await stubApi(page, '**/auth/login', { method: 'POST', status: 401 });
    const form = loginForm(page);
    await form.password.fill('qualquercoisa1');

    for (const email of ['plainaddress', 'user@', '@domain.com', 'user @domain.com', 'user@domain']) {
      await form.email.fill(email);
      await form.submit.click();
      await expect(page.getByText(INVALID_EMAIL), `"${email}" deveria ser recusado`).toBeVisible();
    }
    expect(loginCalls).toHaveLength(0);
  });

  test('a senha digitada fica oculta', async ({ page }) => {
    const { password } = loginForm(page);
    await password.fill('SenhaSecreta123');

    await expect(password).toHaveAttribute('type', 'password');
    await expect(page.getByText('SenhaSecreta123')).toHaveCount(0);
  });
});
