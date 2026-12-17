// Sidebar behaviour: links navigate between areas and the sidebar collapses/expands.
// (Whether each route opens or is restricted is covered by rbac-e2e.)

import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';

/**
 * The filter bar in the header pushes `?city=<id>` once the cities are loaded. A sidebar click that lands before
 * that push can be overridden by it (the user bounces back to the old page), so wait for the page to settle.
 */
async function openDashboardSettled(page: Page) {
  await page.goto('/dashboard');
  await page.waitForURL(/[?&]city=/, { timeout: 30_000 });
  await page.waitForLoadState('networkidle');
}

const HAS_PLATFORM_ADMIN = Boolean(process.env.E2E_A_EMAIL && process.env.E2E_A_PASSWORD);

test.describe('Navigation - city admin', () => {
  test.use({ storageState: STORAGE_STATE.default });

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
  });

  test('sidebar links navigate between areas', async ({ page }) => {
    await openDashboardSettled(page);

    for (const href of ['/rotas', '/avisos', '/veiculos-colaboradores', '/dashboard']) {
      await page.locator(`aside a[href="${href}"]`).click();
      // first visit to a route makes `next dev` compile it on demand: allow for that, especially under load
      await expect(page).toHaveURL(new RegExp(`${href}(\\?.*)?$`), { timeout: 45_000 });
      await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toHaveCount(0);
    }
  });

  test('sidebar can be collapsed and expanded', async ({ page }) => {
    await page.goto('/dashboard');

    const sidebar = page.locator('aside').first();
    const link = page.locator('aside a[href="/rotas"]');
    const widthOf = async () => (await sidebar.boundingBox())!.width;

    // Round button on the sidebar edge; its label says what it will do. The sidebar starts collapsed (icons only).
    const expand = page.getByRole('button', { name: 'Expandir menu' });
    const collapse = page.getByRole('button', { name: 'Recolher menu' });
    await expect(expand).toBeVisible({ timeout: 30_000 });
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    const collapsed = await widthOf();

    await expand.click();
    await expect(collapse).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(widthOf).toBeGreaterThan(collapsed);

    await collapse.click();
    await expect(expand).toBeVisible();
    await expect.poll(widthOf).toBe(collapsed);
    await expect(link).toBeVisible();
  });
});

test.describe('Navigation - platform admin', () => {
  test.skip(!HAS_PLATFORM_ADMIN, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');
  });


  test('sidebar links navigate to the platform areas', async ({ page }) => {
    await openDashboardSettled(page);

    for (const href of ['/municipios', '/permissoes']) {
      await page.locator(`aside a[href="${href}"]`).click();
      // first visit to a route makes `next dev` compile it on demand: allow for that, especially under load
      await expect(page).toHaveURL(new RegExp(`${href}(\\?.*)?$`), { timeout: 45_000 });
    }
  });
});
