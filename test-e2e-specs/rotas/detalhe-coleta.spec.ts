// /rota/[id] (src/app/(authenticated)/rota/[id]/page.tsx): details of ONE collect (a finished run).
// Nothing in the UI links to it, so it is opened by URL. The collect, its route and the employee are real
// data picked from the API; only the per-route chart metrics are stubbed (see helpers/charts.ts).

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { stubRouteCollects, stubRouteDashboard, switchChartPeriod, chartSection } from '../helpers/charts';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

test.describe('Detalhe da coleta', () => {
  let routeName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    const cityId = await getCityId(page);

    // A finished collect whose route still exists (routes get deleted, collects stay)
    const routesRes = await page.request.get(`${API_URL}/route/${cityId}/city`);
    const routes = new Map(((await routesRes.json()) as Array<{ id: string; name: string }>).map((r) => [r.id, r.name]));
    const collectsRes = await page.request.get(`${API_URL}/collect/${cityId}/city`);
    const collects = (await collectsRes.json()) as Array<{ id: string; routeId: string; hasEnded: boolean }>;
    const collect = collects.find((c) => c.hasEnded && routes.has(c.routeId));
    test.skip(!collect, 'No finished collect of an existing route in this environment');

    routeName = routes.get(collect!.routeId)!;
    await stubRouteDashboard(page);
    await stubRouteCollects(page);
    await page.goto(`/rota/${collect!.id}`);
  });

  test('shows the route and date in the title, the run information and the collect data', async ({ page }) => {
    await expect(page.getByText(new RegExp(`${routeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} - \\d`))).toBeVisible({ timeout: 30_000 });

    await expect(page.getByText('Informações')).toBeVisible();
    for (const label of ['Colaborador', 'Veículo', 'Placa', 'km rodados', 'Tempo de rota']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    await expect(page.getByText('Dados da coleta')).toBeVisible();
    for (const card of ['Consumo específico (L/km)', 'Emissão específica (kgCO2eq/L)', 'Custo de entrega no aterro (R$)']) {
      await expect(page.getByText(card).first()).toBeVisible();
    }
  });

  test('shows the route overview charts and lets the period be switched', async ({ page }) => {
    await expect(page.getByText(`Visão geral da ${routeName}`)).toBeVisible({ timeout: 30_000 });

    for (const title of ['Relação de custos (R$)', 'Emissões (kgCO2eq)']) {
      await expect(chartSection(page, title)).toBeVisible({ timeout: 30_000 });
      await switchChartPeriod(page, title, 'Análise Anual', 'Análise Semestral');
      await switchChartPeriod(page, title, 'Análise Semestral', 'Análise Mensal');
      await switchChartPeriod(page, title, 'Análise Mensal', 'Análise Anual');
    }
  });

  test('"Extrair informação" downloads the route report', async ({ page }) => {
    await expect(page.getByText(`Visão geral da ${routeName}`)).toBeVisible({ timeout: 30_000 });

    const download = page.waitForEvent('download');
    await page.locator('svg.lucide-ellipsis-vertical').click();
    await page.getByRole('menuitem', { name: 'Extrair informação' }).click();

    expect((await download).suggestedFilename()).toMatch(/Relat[oó]rio.*\.xlsx$/);
  });

  test('the collect data carousel can be moved with its arrows', async ({ page }) => {
    await expect(page.getByText('Dados da coleta')).toBeVisible({ timeout: 30_000 });

    // The 4 cards overflow the carousel by about one card, so one step reaches the end and each arrow
    // disables itself at its end
    const next = page.getByRole('button', { name: 'Next slide' });
    const previous = page.getByRole('button', { name: 'Previous slide' });
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    await next.click();
    await expect(next).toBeDisabled();
    await expect(previous).toBeEnabled();

    await previous.click();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
  });

  test('the back arrow returns to the previous page', async ({ page }) => {
    // ensureLoggedIn left /dashboard in the history, so that is where "back" goes
    await expect(page.getByAltText('Voltar')).toBeVisible({ timeout: 30_000 });
    await page.getByAltText('Voltar').click();

    await expect(page).toHaveURL(/\/dashboard/);
  });
});
