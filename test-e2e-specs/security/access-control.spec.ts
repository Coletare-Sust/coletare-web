// Broken access control, seen by an anonymous visitor (no cookie).
//  - UI: a protected page sends the visitor to the login and never renders its content, not even briefly.
//  - API: the backend itself refuses the calls those pages make. The UI gate is only UX (CLAUDE.md), so this
//    is the check that really matters.
// Bodies sent to write endpoints are deliberately invalid: if an endpoint were open, it would answer 400 and
// still create nothing.
// Migrated from test-e2e-specs/security/auth-protection.spec.ts. The old version expected an endless spinner;
// the app now redirects to the login (see login-e2e.spec.ts for /dashboard), so that is what is asserted.

import { test, expect } from '../fixtures';
import { ANONYMOUS } from '../helpers/stub';
import { loginForm } from '../helpers/ui';

test.use({ storageState: ANONYMOUS });

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const FAKE_ID = '000000000000000000000000';
const REFUSED = [401, 403];

test.describe('Controle de acesso - visitante anônimo na interface', () => {
  for (const path of ['/cadastrar-colaborador', '/veiculos-colaboradores', '/municipios', '/rotas', '/avisos/cadastrar']) {
    test(`${path} manda o visitante para o login`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/localhost:3000\/?$/, { timeout: 30_000 });
      await expect(loginForm(page).email).toBeVisible();
    });
  }

  test('o formulário de colaborador nunca chega a ser exibido sem sessão', async ({ page }) => {
    // Watch the DOM from the first byte: a field that appears even for a moment is caught
    await page.addInitScript(() => {
      (window as unknown as { leaked: boolean }).leaked = false;
      new MutationObserver(() => {
        if (document.querySelector('input[placeholder="Digite o CPF do colaborador"]')) {
          (window as unknown as { leaked: boolean }).leaked = true;
        }
      }).observe(document, { childList: true, subtree: true });
    });

    await page.goto('/cadastrar-colaborador');
    await expect(page).toHaveURL(/localhost:3000\/?$/, { timeout: 30_000 });

    expect(await page.evaluate(() => (window as unknown as { leaked: boolean }).leaked)).toBe(false);
  });
});

test.describe('Controle de acesso - visitante anônimo na API', () => {
  const reads = ['/auth/me', `/user/${FAKE_ID}/city/employees`, `/user/${FAKE_ID}/city/vehicles`, `/warning/${FAKE_ID}/city`, `/route/${FAKE_ID}/city`];

  for (const path of reads) {
    test(`GET ${path} é recusado sem sessão`, async ({ playwright }) => {
      const api = await playwright.request.newContext({ storageState: ANONYMOUS });
      const res = await api.get(`${API_URL}${path}`);
      await api.dispose();

      expect(REFUSED, `GET ${path} answered ${res.status()}`).toContain(res.status());
    });
  }

  for (const path of ['/auth/register/employee', '/auth/register/vehicle']) {
    test(`POST ${path} é recusado sem sessão`, async ({ playwright }) => {
      // Was open (permitAll on /auth/register/**) in older backends: anyone could register in any city.
      const api = await playwright.request.newContext({ storageState: ANONYMOUS });
      const res = await api.post(`${API_URL}${path}`, { data: {} });
      await api.dispose();

      expect(REFUSED, `POST ${path} answered ${res.status()}`).toContain(res.status());
    });
  }
});
