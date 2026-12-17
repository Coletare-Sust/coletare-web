// /rotas (src/app/(authenticated)/rotas/page.tsx): listing, server-side filters and route actions.
// Each test creates its own uniquely named route through the API, so it never depends on seed data.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { uniqueName } from '../helpers/data';
import { createRouteViaApi, deleteRoutesByNamePrefix, getCityId, openRouteInList } from '../helpers/routes';
import { chooseOption, selectByLabelText } from '../helpers/ui';

const PREFIX = 'Rota Lista';
const isRoutePage = (url: string) => /\/route\/[^/]+\/city\/page\?/.test(url);

test.describe('Rotas list', () => {
  let cityId: string;
  let routeName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    routeName = uniqueName(PREFIX);
    await createRouteViaApi(page, cityId, routeName); // residueType NORMAL, MORNING, Monday
    await page.goto(`/rotas?city=${cityId}`);
  });

  test.afterEach(async ({ page }) => {
    // Exact (unique) name, never the shared prefix: tests run in parallel and would delete each other's route
    await deleteRoutesByNamePrefix(page, cityId, routeName);
  });

  const nameFilter = (page: import('@playwright/test').Page) => page.getByPlaceholder('Digite o nome da rota');
  const routeButton = (page: import('@playwright/test').Page) =>
    page.getByRole('button', { name: new RegExp(routeName) });

  test('shows the page title, the filters and the "Criar nova rota" action', async ({ page }) => {
    await expect(page.getByText('Todas as rotas').first()).toBeVisible();
    await expect(nameFilter(page)).toBeVisible();
    await expect(page.getByText('Filtrar por nome da rota')).toBeVisible();
    await expect(page.getByText('Filtrar por tipo de residuo')).toBeVisible();
    await expect(page.getByRole('button', { name: /Criar nova rota/i })).toBeVisible();

    await page.getByRole('button', { name: /Criar nova rota/i }).click();
    await expect(page).toHaveURL(/\/criar-rota$/);
  });

  test('name filter is applied on the server and an unknown name shows the empty state', async ({ page }) => {
    const filtered = page.waitForResponse(
      // URLSearchParams encodes spaces as "+", so compare the decoded param instead of the raw URL
      (res) => isRoutePage(res.url()) && new URL(res.url()).searchParams.get('name') === routeName,
    );
    await nameFilter(page).fill(routeName);
    expect((await filtered).ok()).toBeTruthy();

    await expect(routeButton(page)).toHaveCount(1);
    await expect(routeButton(page)).toContainText('Funcionamento');
    await expect(routeButton(page)).toContainText('Tipo de residuo');

    await nameFilter(page).fill(`${routeName} nao existe`);
    await expect(routeButton(page)).toHaveCount(0);
    await expect(page.getByText('Não há rotas criadas.')).toBeVisible();
  });

  test('residue type filter is applied on the server', async ({ page }) => {
    // App Select (Radix) next to the "Filtrar por tipo de residuo" label
    const residueFilter = selectByLabelText(page, 'Filtrar por tipo de residuo');
    await nameFilter(page).fill(routeName);
    await expect(routeButton(page)).toHaveCount(1);

    await expect(residueFilter).toHaveText('Todos os tipos');
    await residueFilter.click();
    expect(await page.getByRole('option').count()).toBeGreaterThan(2);
    await page.keyboard.press('Escape');

    // The route is NORMAL ("Resíduo Comum"): it matches NORMAL...
    const normal = page.waitForResponse((res) => isRoutePage(res.url()) && res.url().includes('residueType=NORMAL'));
    await chooseOption(page, residueFilter, 'Resíduo Comum');
    expect((await normal).ok()).toBeTruthy();
    await expect(routeButton(page)).toHaveCount(1);

    // ...and is filtered out by another type
    const recycled = page.waitForResponse((res) => isRoutePage(res.url()) && res.url().includes('residueType=RECYCLED'));
    await chooseOption(page, residueFilter, 'Recicláveis');
    expect((await recycled).ok()).toBeTruthy();
    await expect(routeButton(page)).toHaveCount(0);
    await expect(page.getByText('Não há rotas criadas.')).toBeVisible();

    // Back to "all": the route is listed again
    await chooseOption(page, residueFilter, 'Todos os tipos');
    await expect(routeButton(page)).toHaveCount(1);
  });

  test('opening a route shows its details and the edit / delete actions', async ({ page }) => {
    await openRouteInList(page, cityId, routeName);

    await expect(page.getByRole('button', { name: 'Editar rota' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Excluir rota' })).toBeVisible();
    await expect(page.getByText(routeName).first()).toBeVisible();
  });

  test('routes of other periods and residue types show their schedule', async ({ page }) => {
    // Extra routes share routeName as a prefix, so the afterEach cleanup (by that unique name) removes them too
    await createRouteViaApi(page, cityId, `${routeName} tarde`, { period: 'AFTERNOON', days: ['MONDAY', 'WEDNESDAY'], residueType: 'RECYCLED' });
    await createRouteViaApi(page, cityId, `${routeName} noite`, { period: 'NIGHT', days: ['FRIDAY', 'SATURDAY'], residueType: 'PRUNING' });
    await page.goto(`/rotas?city=${cityId}`);

    const filtered = page.waitForResponse(
      (res) => isRoutePage(res.url()) && new URL(res.url()).searchParams.get('name') === routeName,
    );
    await nameFilter(page).fill(routeName);
    await filtered;

    await expect(routeButton(page)).toHaveCount(3);
    const morning = page.getByRole('button', { name: new RegExp(`${routeName}$|${routeName} Funcionamento`) }).first();
    await expect(morning).toContainText('Turno da manha');

    const afternoon = page.getByRole('button', { name: new RegExp(`${routeName} tarde`) });
    await expect(afternoon).toContainText('Turno da tarde');
    await expect(afternoon).toContainText('Recicláveis');

    const night = page.getByRole('button', { name: new RegExp(`${routeName} noite`) });
    await expect(night).toContainText('Turno da noite');
    await expect(night).toContainText('Resíduos de Podas');
  });

  test('the weekdays of a route are listed as the ones it runs on', async ({ page }) => {
    test.fixme(
      true,
      'route.ts maps days with a Sunday-first list (DEFAULT_DAYS[0] = SUNDAY) but the form/list use a Monday-first ' +
        'weekDays list (index 0 = "Seg"). A route stored as MONDAY is listed as "Ter", and a route created by clicking ' +
        '"Seg" is saved to the backend as SUNDAY.',
    );
    await createRouteViaApi(page, cityId, `${routeName} dias`, { days: ['MONDAY', 'WEDNESDAY'] });
    await page.goto(`/rotas?city=${cityId}`);
    await nameFilter(page).fill(`${routeName} dias`);

    await expect(page.getByRole('button', { name: new RegExp(`${routeName} dias`) })).toContainText('Seg, Qua');
  });

  test('searching a route in the filter bar shows only that route, and the X clears the search', async ({ page }) => {
    const combobox = page.getByRole('combobox').first();
    await expect(combobox).toBeVisible({ timeout: 30_000 });
    await combobox.click();
    await page.getByPlaceholder('Pesquisar rota ...').last().fill(routeName);
    await page.getByRole('option', { name: routeName }).click();
    await expect(combobox).toHaveText(routeName);

    await page.getByRole('button', { name: 'Pesquisar rota' }).click();

    await expect(page).toHaveURL(/[?&]value=.+/);
    await expect(routeButton(page)).toHaveCount(1);

    await page.getByAltText('Ícone de fechar').click();
    await expect(combobox).not.toHaveText(routeName);
    await expect(page).not.toHaveURL(/[?&]value=/);
  });

  test.describe('edit form', () => {
    // The edit page can crash with Google's Polyline "setAt" error when the map is still settling under
    // parallel load (app-side race, not reproducible serially): retry only this Maps-dependent check.
    test.describe.configure({ retries: 2 });

    test('"Editar rota" opens the edit form for that route', async ({ page }) => {
      await openRouteInList(page, cityId, routeName);
      await page.getByRole('button', { name: 'Editar rota' }).click();

      await expect(page).toHaveURL(/\/criar-rota\?isEdit=true&routeId=.+/);
      await expect(page.getByRole('textbox', { name: 'Digite o nome para a rota' })).toHaveValue(routeName);
    });
  });
});
