// spec: specs/auth.plan.md
// seed: specs/auth.setup.ts
//
// Permission-based access control (src/common/accessControl/routes.ts + app/(authenticated)/layout.tsx).
// The UI gate is derived from the permissions GET /auth/me returns, so these specs read the logged-in
// user's real permissions and check that every route is open/closed accordingly. That keeps them
// valid when the backend changes what a role can do (the previous version hard-coded "ADMIN cannot
// open /municipios" inside swallowed `.catch(() => {})` and could never fail).

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn, type Account } from '../helpers/session';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// Mirror of src/common/accessControl/routes.ts (a route needs ALL the listed permissions)
const ROUTE_REQUIREMENTS: Array<[path: string, required: string[]]> = [
  ['/dashboard', ['METRICS_DASHBOARD_READ']],
  ['/rotas-andamento', ['COLLECT_READ']],
  ['/rotas', ['ROUTE_READ']],
  ['/criar-rota', ['ROUTE_CREATE']],
  ['/ecopontos', ['ECOPOINT_READ']],
  ['/ecopontos/criar-ecoponto', ['ECOPOINT_CREATE']],
  ['/solicitacoes-retirada', ['WITHDRAWAL_REQUEST_READ']],
  ['/cadastrar-veiculo', ['VEHICLE_CREATE']],
  ['/cadastrar-colaborador', ['EMPLOYEE_CREATE']],
  ['/avisos', ['WARNING_READ']],
  ['/avisos/cadastrar', ['WARNING_CREATE']],
  ['/municipios', ['CITY_READ']],
  ['/municipios/cadastrar', ['CITY_CREATE']],
  ['/permissoes', ['RBAC_PERMISSION_READ', 'RBAC_USER_PERMISSION_READ', 'RBAC_USER_PERMISSION_UPDATE']],
];

const SIDEBAR_LINKS_BY_PERMISSION: Array<[href: string, required: string[]]> = [
  ['/rotas', ['ROUTE_READ']],
  ['/municipios', ['CITY_READ']],
  ['/permissoes', ['RBAC_PERMISSION_READ', 'RBAC_USER_PERMISSION_READ', 'RBAC_USER_PERMISSION_UPDATE']],
];

const restricted = (page: Page) => page.getByRole('heading', { name: 'Acesso restrito' });

async function myPermissions(page: Page): Promise<Set<string>> {
  const res = await page.request.get(`${API_URL}/auth/me`);
  expect(res.ok(), 'GET /auth/me').toBeTruthy();
  const me = await res.json();
  return new Set<string>(me.permissions ?? []);
}

function defineRbacSuite(title: string, account: Account, enabled: boolean, reason: string) {
  test.describe(title, () => {
    test.skip(!enabled, reason);
    test.use({ storageState: STORAGE_STATE[account] });

    test.beforeEach(async ({ page }) => {
      await ensureLoggedIn(page, account);
    });

    for (const [path, required] of ROUTE_REQUIREMENTS) {
      test(`${path} is open or restricted according to the user's permissions`, async ({ page }) => {
        const granted = await myPermissions(page);
        const allowed = required.every((permission) => granted.has(permission));

        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${path}(\\?.*)?$`)); // guarded in place, never redirected

        if (allowed) {
          await expect(page.locator('main').first()).toBeVisible({ timeout: 30_000 });
          await expect(restricted(page)).toHaveCount(0);
        } else {
          await expect(restricted(page)).toBeVisible({ timeout: 20_000 });
          await expect(page.getByText('Seu usuario nao possui permissao para acessar esta tela.')).toBeVisible();
        }
      });
    }

    test('sidebar only offers the areas the user may open', async ({ page }) => {
      const granted = await myPermissions(page);
      await page.goto('/rotas');
      await expect(page.locator('aside nav')).toBeVisible();

      for (const [href, required] of SIDEBAR_LINKS_BY_PERMISSION) {
        const allowed = required.every((permission) => granted.has(permission));
        await expect(page.locator(`aside a[href="${href}"]`), href).toHaveCount(allowed ? 1 : 0);
      }
    });

    test('"Criar nova rota" on /rotas follows ROUTE_CREATE', async ({ page }) => {
      const granted = await myPermissions(page);
      await page.goto('/rotas');

      await expect(page.getByText(/Todas as rotas/i).first()).toBeVisible();
      await expect(page.getByRole('button', { name: /Criar nova rota/i })).toHaveCount(
        granted.has('ROUTE_CREATE') ? 1 : 0,
      );
    });
  });
}

defineRbacSuite('RBAC - city admin (ADMIN)', 'default', true, '');
defineRbacSuite(
  'RBAC - platform admin (PLATFORM_ADMIN)',
  'platformAdmin',
  Boolean(process.env.E2E_A_EMAIL && process.env.E2E_A_PASSWORD),
  'E2E_A_EMAIL/E2E_A_PASSWORD not configured.',
);

test.describe('RBAC - multi-tenant isolation', () => {
  test.use({ storageState: STORAGE_STATE.default });

  test('a city admin only sees its own city on /municipios', async ({ page }) => {
    test.fixme(
      true,
      'GET /user/all-cities/page returns every city (name, login e-mail, facilitator, contact e-mail) to a ' +
        'city ADMIN that only has CITY_READ. If this is not intended, the backend should scope it to the user\'s city.',
    );
    await ensureLoggedIn(page);
    const me = await (await page.request.get(`${API_URL}/auth/me`)).json();

    const res = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=50`);
    expect(res.ok()).toBeTruthy();
    const cities = ((await res.json()).content ?? []) as Array<{ id: string }>;

    expect(cities.map((city) => city.id)).toEqual([me.id]);
  });
});
