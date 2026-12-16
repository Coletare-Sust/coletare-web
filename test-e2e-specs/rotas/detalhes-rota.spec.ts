// /rotas/[id] (src/app/(authenticated)/rotas/[id]/page.tsx): route details for the platform admin.
// Reached from the route list's "Detalhes da rota" button (only platform admins get it; a city admin
// gets Editar/Excluir instead). Route and collects are real; the chart metrics are stubbed.

import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { stubRouteCollects, stubRouteDashboard, switchChartPeriod, chartSection } from '../helpers/charts';

// This page titles the emissions chart "kgCO2eq/L" (the collect page says "kgCO2eq")
const CHARTS = ['Relação de custos (R$)', 'Massa coletada (ton)', 'Emissões (kgCO2eq/L)'];

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

test.describe('Detalhes da rota (platform admin)', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  let cityId: string;
  let cityName: string;
  let routeName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');

    // Any city that has at least one route (the platform admin can read all of them)
    const cities = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=50`);
    for (const city of ((await cities.json()).content ?? []) as Array<{ id: string; name: string }>) {
      const routes = await page.request.get(`${API_URL}/route/${city.id}/city`);
      const list = routes.ok() ? ((await routes.json()) as Array<{ name: string }>) : [];
      if (list.length > 0) {
        cityId = city.id;
        cityName = city.name;
        routeName = list[0].name;
        break;
      }
    }
    test.skip(!cityId, 'No city with routes in this environment');

    await stubRouteDashboard(page);
    await stubRouteCollects(page);
    await page.goto('/rotas');

    // The platform admin's city comes from the filter bar's dropdown (it rewrites ?city= to its own
    // selection on mount, so the URL alone cannot choose the city)
    const cityDropdown = page.locator('form span[aria-haspopup="menu"]').first();
    await expect(cityDropdown).toBeVisible({ timeout: 30_000 });
    await cityDropdown.click();
    await page.getByRole('menuitem', { name: cityName, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`city=${cityId}`));

    // Filter by name and wait for that filtered page: the list re-renders when it arrives, and a click
    // that lands before then hits an accordion that is about to be replaced.
    const filtered = page.waitForResponse(
      (res) => res.url().includes(`/route/${cityId}/city/page?`) && new URL(res.url()).searchParams.get('name') === routeName,
    );
    await page.getByPlaceholder('Digite o nome da rota').fill(routeName);
    await filtered;

    const routeButton = page.getByRole('button', { name: new RegExp(routeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first();
    const details = page.getByRole('button', { name: 'Detalhes da rota' });
    await expect(async () => {
      if (!(await details.isVisible())) await routeButton.click();
      await expect(details).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await details.click();
    await expect(page).toHaveURL(/\/rotas\/[^/]+$/);
  });

  test('shows the route title and the three charts', async ({ page }) => {
    await expect(page.getByText(`Detalhes da ${routeName}`)).toBeVisible();
    await expect(page.getByText(`Visão geral da ${routeName}`)).toBeVisible();

    for (const title of CHARTS) {
      await expect(chartSection(page, title)).toBeVisible({ timeout: 30_000 });
    }
  });

  test('each chart can be switched between yearly, semester and monthly analysis', async ({ page }) => {
    for (const title of CHARTS) {
      await expect(chartSection(page, title)).toBeVisible({ timeout: 30_000 });
      await switchChartPeriod(page, title, 'Análise Anual', 'Análise Semestral');
      await switchChartPeriod(page, title, 'Análise Semestral', 'Análise Mensal');
      await switchChartPeriod(page, title, 'Análise Mensal', 'Análise Anual');
    }
  });

  test('"Extrair informação" downloads the route report', async ({ page }) => {
    await expect(chartSection(page, 'Relação de custos (R$)')).toBeVisible({ timeout: 30_000 });

    const download = page.waitForEvent('download');
    await page.locator('svg.lucide-ellipsis-vertical').click();
    await page.getByRole('menuitem', { name: 'Extrair informação' }).click();

    expect((await download).suggestedFilename()).toMatch(/Relat[oó]rio.*\.xlsx$/);
  });

  test('the title arrow goes back to the route list', async ({ page }) => {
    await page.getByText(`Detalhes da ${routeName}`).click();

    await expect(page).toHaveURL(/\/rotas(\?.*)?$/);
  });
});
