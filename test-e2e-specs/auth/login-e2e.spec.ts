// spec: specs/auth.plan.md
// seed: specs/auth.setup.ts
//
// The only specs that exercise the REAL login/logout round trip. Everything else reuses the session
// created once by auth.setup.ts, because the backend rate-limits POST /auth/login.

import { test, expect } from '../fixtures';
import { credentials, uiLogin } from '../helpers/session';
import { ANONYMOUS } from '../helpers/stub';

test.use({ storageState: ANONYMOUS });

test.describe('Authentication - E2E', () => {
  test('anonymous visitor is redirected from a protected page to the login', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/localhost:3000\/?$/, { timeout: 20_000 });
    await expect(page.getByPlaceholder('Insira seu email')).toBeVisible();
  });

  test('Login → access protected page → logout → session is gone', async ({ page }) => {
    const { email, password } = credentials('default');

    // Real login (rate-limit aware) lands on the dashboard
    await uiLogin(page, email, password);
    await expect(page).toHaveURL(/\/dashboard/);

    // A protected page is reachable
    await page.goto('/cadastrar-veiculo');
    await expect(page).toHaveURL(/\/cadastrar-veiculo/);
    await expect(page.getByText('Acesso restrito')).toHaveCount(0);

    // Logout from the header sends the user back to the login form
    await page.getByText('Sair', { exact: true }).click();
    await expect(page).toHaveURL(/localhost:3000\/?$/, { timeout: 20_000 });
    await expect(page.getByPlaceholder('Insira seu email')).toBeVisible();

    // ...and the session really ended: a protected page bounces back to the login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/localhost:3000\/?$/, { timeout: 20_000 });
  });
});
