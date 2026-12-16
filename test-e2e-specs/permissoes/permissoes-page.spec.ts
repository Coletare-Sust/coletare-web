// /permissoes (src/app/(authenticated)/permissoes/page.tsx), platform admin.
// Per-city permission overrides. The PUT is stubbed so the suite never changes what a real city can do.

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { stubApi } from '../helpers/stub';

test.describe('Permissões page', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');
  });

  const cityButtons = (page: Page) => page.locator('aside button');
  const checkboxes = (page: Page) => page.locator('main label input[type="checkbox"]');
  const summary = (page: Page) => page.getByText(/\d+ permissoes ativas/);
  const overrides = (page: Page) => page.getByText(/\d+ adicionadas, \d+ revogadas/);

  /** Parses "12 adicionadas, 3 revogadas" => { extra: 12, revoked: 3 } */
  async function readOverrides(page: Page) {
    const text = (await overrides(page).textContent()) ?? '';
    const [, extra, revoked] = text.match(/(\d+) adicionadas, (\d+) revogadas/) ?? [];
    return { extra: Number(extra), revoked: Number(revoked) };
  }

  async function openPage(page: Page) {
    await page.goto('/permissoes');
    await expect(page.getByText(/Permissoes dos municipios/i).first()).toBeVisible();
    await expect(checkboxes(page).first()).toBeVisible({ timeout: 30_000 });
  }

  test('lists the cities, selects the first one and groups permissions by module', async ({ page }) => {
    await openPage(page);

    expect(await cityButtons(page).count()).toBeGreaterThan(0);
    // The first city is selected by default and its name heads the detail panel
    const firstCityName = (await cityButtons(page).first().locator('strong').textContent())!.trim();
    await expect(page.locator('main h2')).toHaveText(firstCityName);
    await expect(page.getByText(/Perfil base:/)).toBeVisible();

    await expect(summary(page)).toBeVisible();
    expect(await page.locator('main h3').count()).toBeGreaterThan(0); // one heading per module
    expect(await checkboxes(page).count()).toBeGreaterThan(5);
  });

  test('search narrows the city list', async ({ page }) => {
    await openPage(page);
    const total = await cityButtons(page).count();
    const firstCityName = (await cityButtons(page).first().locator('strong').textContent())!.trim();

    const search = page.getByPlaceholder('Buscar municipio');
    await search.fill(firstCityName);
    expect(await cityButtons(page).count()).toBeGreaterThan(0);
    expect(await cityButtons(page).count()).toBeLessThanOrEqual(total);
    await expect(cityButtons(page).first()).toContainText(firstCityName);

    await search.fill('zzzz-inexistente');
    await expect(cityButtons(page)).toHaveCount(0);

    await search.fill('');
    await expect(cityButtons(page)).toHaveCount(total);
  });

  test('selecting another city loads that city\'s permissions', async ({ page }) => {
    await openPage(page);
    test.skip((await cityButtons(page).count()) < 2, 'Needs at least two cities');

    const second = cityButtons(page).nth(1);
    const secondName = (await second.locator('strong').textContent())!.trim();
    const permissionsRequest = page.waitForResponse(
      (res) => /\/access\/users\/.+\/permissions$/.test(res.url()) && res.request().method() === 'GET',
    );
    await second.click();
    await permissionsRequest;

    await expect(page.locator('main h2')).toHaveText(secondName);
    await expect(checkboxes(page).first()).toBeVisible();
  });

  test('toggling a permission updates the active count and the added/revoked counters, and toggles back', async ({ page }) => {
    await openPage(page);

    const activeBefore = (await summary(page).textContent())!;
    const overridesBefore = await readOverrides(page);
    const target = checkboxes(page).first();
    const wasChecked = await target.isChecked();

    await target.click();
    await expect(target).toBeChecked({ checked: !wasChecked });
    await expect(summary(page)).not.toHaveText(activeBefore);
    const overridesAfter = await readOverrides(page);
    expect(overridesAfter.extra + overridesAfter.revoked).not.toBe(overridesBefore.extra + overridesBefore.revoked);

    await target.click();
    await expect(target).toBeChecked({ checked: wasChecked });
    await expect(summary(page)).toHaveText(activeBefore);
    expect(await readOverrides(page)).toEqual(overridesBefore);
  });

  test('saving sends the extra/revoked permissions of the selected city and confirms', async ({ page }) => {
    const putCalls = await stubApi(page, /\/access\/users\/[^/]+\/permissions$/, { method: 'PUT' });
    await openPage(page);

    await checkboxes(page).first().click();
    const expected = await readOverrides(page);

    await page.getByRole('button', { name: 'Salvar permissoes' }).click();

    await expect(page.getByText('Permissoes do municipio atualizadas.')).toBeVisible();
    expect(putCalls).toHaveLength(1);
    const body = putCalls[0].body as { extraPermissions: string[]; revokedPermissions: string[] };
    expect(body.extraPermissions).toHaveLength(expected.extra);
    expect(body.revokedPermissions).toHaveLength(expected.revoked);
    expect(body.extraPermissions.length + body.revokedPermissions.length).toBeGreaterThan(0);
  });

  test('shows an error toast when saving fails', async ({ page }) => {
    await stubApi(page, /\/access\/users\/[^/]+\/permissions$/, {
      method: 'PUT',
      status: 403,
      json: { message: 'forbidden' },
    });
    await openPage(page);

    await checkboxes(page).first().click();
    await page.getByRole('button', { name: 'Salvar permissoes' }).click();

    await expect(page.getByText('Nao foi possivel atualizar as permissoes.')).toBeVisible();
  });
});
