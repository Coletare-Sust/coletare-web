// /municipios (src/app/(authenticated)/municipios/page.tsx), platform admin.
// Listing, server-side search, navigation to create/edit and the delete confirmation flow.
// The DELETE itself is stubbed: a real one would wipe a city and all of its data.

import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { stubApi } from '../helpers/stub';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const isCitiesPage = (url: string) => url.includes('/user/all-cities/page');

test.describe('Municípios page', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');
  });

  const cityCards = (page: import('@playwright/test').Page) => page.getByAltText('Imagem do município');

  test('lists the cities with their login, facilitator and contact e-mail', async ({ page }) => {
    await page.goto('/municipios');

    await expect(page.getByRole('heading', { name: /Munic[ií]pios/ })).toBeVisible();
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    await expect(page.getByText('Login', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Facilitador', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Email de contato', { exact: true }).first()).toBeVisible();
  });

  test('search filters on the server by city name', async ({ page }) => {
    // Pick a real city name instead of hard-coding one that may not exist in this database
    const first = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=1`);
    expect(first.ok()).toBeTruthy();
    const cityName: string = (await first.json()).content[0].name;

    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    const search = page.getByPlaceholder('Buscar por nome do municipio');
    const searched = page.waitForResponse(
      // URLSearchParams encodes spaces as "+", so compare the decoded param instead of the raw URL
      (res) => isCitiesPage(res.url()) && new URL(res.url()).searchParams.get('name') === cityName,
    );
    await search.fill(cityName);
    expect((await searched).ok()).toBeTruthy();

    await expect(page.getByText(cityName, { exact: true }).first()).toBeVisible();
  });

  test('search with no match shows the empty state, and clearing it brings the list back', async ({ page }) => {
    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    const search = page.getByPlaceholder('Buscar por nome do municipio');
    await search.fill('zzzz-cidade-inexistente');

    await expect(page.getByText('Não há cidades cadastradas ainda ...')).toBeVisible({ timeout: 20_000 });
    await expect(cityCards(page)).toHaveCount(0);

    await search.fill('');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Não há cidades cadastradas ainda ...')).toHaveCount(0);
  });

  test('"Cadastrar Novo" opens the registration form', async ({ page }) => {
    await page.goto('/municipios');

    await page.getByRole('button', { name: /Cadastrar Novo/ }).click();

    await expect(page).toHaveURL(/\/municipios\/cadastrar$/);
    await expect(page.getByRole('heading', { name: 'Cadastrar novo município' })).toBeVisible();
  });

  test('"Editar" opens the form for that city', async ({ page }) => {
    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    await page.locator('span[aria-haspopup="menu"]').first().click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();

    await expect(page).toHaveURL(/\/municipios\/cadastrar\?id=.+/);
  });

  test('cancelling the delete confirmation keeps the city and calls nothing', async ({ page }) => {
    const deleteCalls = await stubApi(page, '**/user/*', { method: 'DELETE' });
    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });
    const before = await cityCards(page).count();

    await page.locator('span[aria-haspopup="menu"]').first().click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();

    await expect(page.getByText('Excluir município')).toBeVisible();
    await expect(page.getByText(/Todos os dados relativos a ele serão excluídos/)).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();

    await expect(page.getByText('Excluir município')).toHaveCount(0);
    await expect(cityCards(page)).toHaveCount(before);
    expect(deleteCalls).toHaveLength(0);
  });

  test('confirming the delete sends DELETE /user/{id} for the chosen city and reports success', async ({ page }) => {
    const deleteCalls = await stubApi(page, '**/user/*', { method: 'DELETE' });
    const first = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=1`);
    const firstCityId: string = (await first.json()).content[0].id;

    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    await page.locator('span[aria-haspopup="menu"]').first().click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    await expect(page.getByText('Município excluído com sucesso!')).toBeVisible();
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0].url).toContain(`/user/${firstCityId}`);
  });

  test('shows an error toast when the backend refuses to delete', async ({ page }) => {
    await stubApi(page, '**/user/*', { method: 'DELETE', status: 403, json: { message: 'forbidden' } });
    await page.goto('/municipios');
    await expect(cityCards(page).first()).toBeVisible({ timeout: 30_000 });

    await page.locator('span[aria-haspopup="menu"]').first().click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    await expect(page.getByText('Não foi possível excluir o município')).toBeVisible();
  });
});

test.describe('Municípios page - city admin (read-only)', () => {
  test.use({ storageState: STORAGE_STATE.default });

  test('has no create / edit / delete actions without those permissions', async ({ page }) => {
    await ensureLoggedIn(page);
    const me = await (await page.request.get(`${API_URL}/auth/me`)).json();
    const granted = new Set<string>(me.permissions ?? []);
    test.skip(!granted.has('CITY_READ'), 'This user cannot open /municipios');

    await page.goto('/municipios');
    await expect(page.getByAltText('Imagem do município').first()).toBeVisible({ timeout: 30_000 });

    await expect(page.getByRole('button', { name: /Cadastrar Novo/ })).toHaveCount(granted.has('CITY_CREATE') ? 1 : 0);
    // The per-city "..." menu exists only when the user can edit or delete a city
    const menus = page.locator('span[aria-haspopup="menu"]');
    if (granted.has('CITY_UPDATE') || granted.has('USER_DELETE')) {
      await expect(menus.first()).toBeVisible();
    } else {
      await expect(menus).toHaveCount(0);
    }
  });
});
