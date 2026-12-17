// /dashboard/inserir-dados (src/app/(authenticated)/dashboard/inserir-dados/**): where the mass of each finished
// collect is entered or corrected. The route is real; its collects are a fixture (one without mass, one with) so the
// two states exist regardless of the database, and the PUT /collect/{id} write is stubbed.

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { stubApi } from '../helpers/stub';
import { chooseOption, cityPicker, selectByLabelText } from '../helpers/ui';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

const collectFixture = (id: string, routeId: string, cityId: string, mass: number | null) => ({
  id,
  cityId,
  routeId,
  driverId: 'driver',
  vehicleId: null,
  legacy: { vehicleName: 'Veículo Teste', carPlate: 'ABC-1234' },
  realTimePosition: [],
  hasEnded: true,
  metrics: { durationSeconds: 3600, kmRun: 12.5 },
  environmentalData: { mass, consume: 0.4, emission: 2.6 },
  cost: { fuel: 6.1, landfillDelivery: 90 },
  createdAt: '2025-12-17T10:00:00.000Z',
});

/** Opens the page for one real route of the city, serving two fixture collects for it. */
async function openWithFixtureCollects(page: Page, cityId: string, routeId: string, routeName: string, cityName?: string) {
  await stubApi(page, new RegExp(`/collect/route/${routeId}/page\\?`), {
    method: 'GET',
    json: {
      content: [collectFixture('col-sem-massa', routeId, cityId, null), collectFixture('col-com-massa', routeId, cityId, 1.25)],
      page: 0,
      size: 10,
      totalElements: 2,
      totalPages: 1,
      last: true,
    },
  });
  // The query cache is persisted in localStorage; start clean so the fixture is what renders
  await page.addInitScript(() => window.localStorage.clear());
  await page.goto(`/dashboard/inserir-dados?value=${routeId}&city=${cityId}`);
  if (cityName) {
    // The platform admin's city comes from the filter bar dropdown, which overrides ?city= on mount
    const cityDropdown = cityPicker(page);
    await expect(cityDropdown).toBeVisible({ timeout: 30_000 });
    await chooseOption(page, cityDropdown, cityName);
    await expect(page).toHaveURL(new RegExp(`city=${cityId}`));
  }
  // exact: another route of the city also shows a count (e.g. "112 coletas"); the filter bar rewrites ?city=, so
  // the ?value= route filter is not kept and every route is listed
  await expect(page.getByText('2 coletas', { exact: true })).toBeVisible({ timeout: 30_000 });
  return page.getByRole('button', { name: new RegExp(routeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
}

test.describe('Inserir dados de rotas - city admin', () => {
  let cityId: string;
  let routeId: string;
  let routeName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    const routes = (await (await page.request.get(`${API_URL}/route/${cityId}/city`)).json()) as Array<{ id: string; name: string }>;
    test.skip(routes.length === 0, 'The city has no route');
    routeId = routes[0].id;
    routeName = routes[0].name;
  });

  test('lists the route with its number of collects and filters routes by residue type', async ({ page }) => {
    await openWithFixtureCollects(page, cityId, routeId, routeName);
    await expect(page.getByText(/Inserir dados de rotas - /)).toBeVisible();

    const residue = selectByLabelText(page, 'Filtrar coletas por tipo de residuo');
    await chooseOption(page, residue, 'Recicláveis');
    // The route filter compares the route's residue type with the chosen one (client side)
    await expect(page.getByText('Sem rotas cadastradas!').or(page.getByText(routeName).first())).toBeVisible();
    await chooseOption(page, residue, 'Todos os tipos');
    await expect(page.getByText('2 coletas', { exact: true })).toBeVisible();
  });

  test('a collect without mass (mass 0) is flagged and its mass can be filled in through the pencil', async ({ page }) => {
    const calls = await stubApi(page, /\/collect\/col-sem-massa$/, { method: 'PUT' });
    const triggers = await openWithFixtureCollects(page, cityId, routeId, routeName);

    await triggers.nth(0).click();
    await expect(page.getByText('Dados da coleta')).toBeVisible();
    await expect(page.locator('#kmRun')).toBeDisabled(); // always read-only
    await expect(page.locator('#mass')).toHaveValue('0'); // the mapper turns "no mass" into 0

    await page.locator('svg.cursor-pointer').first().click(); // pencil
    await page.locator('#mass').fill('2.5');
    await page.getByRole('button', { name: 'Editar rota' }).click();

    await expect(page.getByText('Atualização da coleta feita com sucesso!')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ mass: 2.5 });
  });

  test('a collect without mass offers "Finalizar" to enter it', async ({ page }) => {
    test.fixme(
      true,
      'mapCollect (src/store/services/collect.ts) does `mass: dto.environmentalData?.mass || 0`, so a collect with no ' +
        'mass is never "empty" for AddCollectData (0?.toString() === "0"): the "Finalizar" button and the "Não preenchido ' +
        'pela prefeitura" hint are unreachable and the user must discover the pencil.',
    );
    const triggers = await openWithFixtureCollects(page, cityId, routeId, routeName);
    await triggers.nth(0).click();

    await expect(page.getByRole('button', { name: 'Finalizar' })).toBeVisible();
  });

  test('a collect with mass is read-only until the pencil is clicked, and saves the edited values', async ({ page }) => {
    const calls = await stubApi(page, /\/collect\/col-com-massa$/, { method: 'PUT' });
    const triggers = await openWithFixtureCollects(page, cityId, routeId, routeName);

    await triggers.nth(1).click();
    await expect(page.locator('#mass')).toHaveValue('1.25');
    await expect(page.locator('#mass')).toBeDisabled();
    await expect(page.locator('#fuel')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Editar rota' })).toBeHidden();

    await page.locator('svg.cursor-pointer').first().click(); // pencil
    await expect(page.locator('#mass')).toBeEnabled();
    await expect(page.locator('#fuel')).toBeEnabled();
    await expect(page.locator('#consume')).toBeDisabled(); // only the platform admin may change these

    await page.locator('#mass').fill('3.75');
    await page.locator('#fuel').fill('6.5');
    await page.getByRole('button', { name: 'Editar rota' }).click();

    await expect(page.getByText('Atualização da coleta feita com sucesso!')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ mass: 3.75, fuelCost: 6.5 });
    await expect(page.locator('#mass')).toBeDisabled(); // back to read-only after saving
  });

  test('a route with many collects is paged', async ({ page }) => {
    // Three pages of one collect each; the stub answers according to the requested ?page=
    const pageOf = (url: URL) => Number(url.searchParams.get('page') ?? 0);
    await stubApi(page, new RegExp(`/collect/route/${routeId}/page\\?`), {
      method: 'GET',
      json: (url: URL) => ({
        content: [collectFixture(`col-pagina-${pageOf(url)}`, routeId, cityId, 1.25)],
        page: pageOf(url),
        size: 10,
        totalElements: 3,
        totalPages: 3,
        last: pageOf(url) === 2,
      }),
    });
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto(`/dashboard/inserir-dados?city=${cityId}`);
    await expect(page.getByText('3 coletas', { exact: true }).first()).toBeVisible({ timeout: 30_000 });

    const next = page.getByRole('button', { name: 'Proxima' }).first();
    const previous = page.getByRole('button', { name: 'Anterior' }).first();
    await expect(page.getByText('1 de 3').first()).toBeVisible();
    await expect(previous).toBeDisabled();

    await next.click();
    await expect(page.getByText('2 de 3').first()).toBeVisible();
    await next.click();
    await expect(page.getByText('3 de 3').first()).toBeVisible();
    await expect(next).toBeDisabled();

    await previous.click();
    await expect(page.getByText('2 de 3').first()).toBeVisible();
  });

  test('clicking the pencil again discards the unsaved edit', async ({ page }) => {
    const triggers = await openWithFixtureCollects(page, cityId, routeId, routeName);
    await triggers.nth(1).click();

    await page.locator('svg.cursor-pointer').first().click();
    await page.locator('#mass').fill('9.99');
    await page.locator('svg.cursor-pointer').first().click();

    await expect(page.locator('#mass')).toHaveValue('1.25');
    await expect(page.locator('#mass')).toBeDisabled();
  });

  test('refuses a mass of zero and shows the backend message when saving fails', async ({ page }) => {
    await stubApi(page, /\/collect\/col-com-massa$/, { method: 'PUT', status: 403, json: { message: 'Coleta já fechada' } });
    const triggers = await openWithFixtureCollects(page, cityId, routeId, routeName);
    await triggers.nth(1).click();
    await page.locator('svg.cursor-pointer').first().click();

    await page.locator('#mass').fill('0');
    await page.getByRole('button', { name: 'Editar rota' }).click();
    await expect(page.getByText('Insira um valor pra massa!')).toBeVisible();

    await page.locator('#mass').fill('4');
    await page.getByRole('button', { name: 'Editar rota' }).click();
    await expect(page.getByText('Coleta já fechada')).toBeVisible();
  });
});

test.describe('Inserir dados de rotas - platform admin', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  test('shows the city calculation data read-only and lets the admin edit consumption and emission', async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');

    // A city with routes
    const cities = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=50`);
    let target: { cityId: string; cityName: string; routeId: string; routeName: string } | null = null;
    for (const city of ((await cities.json()).content ?? []) as Array<{ id: string; name: string }>) {
      const routes = await page.request.get(`${API_URL}/route/${city.id}/city`);
      const list = routes.ok() ? ((await routes.json()) as Array<{ id: string; name: string }>) : [];
      if (list.length) {
        target = { cityId: city.id, cityName: city.name, routeId: list[0].id, routeName: list[0].name };
        break;
      }
    }
    test.skip(!target, 'No city with routes');

    const triggers = await openWithFixtureCollects(page, target!.cityId, target!.routeId, target!.routeName, target!.cityName);

    await expect(page.getByText('Dados para cálculo')).toBeVisible();
    await expect(page.getByText('A atualização destes valores ainda não está disponível no painel.')).toBeVisible();
    await expect(page.locator('form').filter({ hasText: 'Dados para cálculo' }).locator('input').first()).toBeDisabled();
    await expect(page.getByText('Todas as rotas')).toBeVisible();

    await triggers.nth(1).click();
    await page.locator('svg.cursor-pointer').first().click();
    await expect(page.locator('#consume')).toBeEnabled();
    await expect(page.locator('#emission')).toBeEnabled();
  });
});
