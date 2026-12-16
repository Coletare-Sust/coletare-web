import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { stubApi } from './stub';

/**
 * Per-route dashboard metrics (GET /metrics/{city}/dashboard?routeId=...). The detail pages only draw
 * their charts when this returns data, and what a given database holds for a route varies, so the
 * specs stub just this read-only call to make the chart code paths deterministic.
 */
const series = (length: number, base: number) => Array.from({ length }, (_, i) => Number((base + i * 0.7).toFixed(2)));

export const ROUTE_DASHBOARD_FIXTURE = {
  landfill: { year: series(12, 120), semester: series(6, 130), month: series(31, 10) },
  fuel: { year: series(12, 80), semester: series(6, 90), month: series(31, 6) },
  emission: { year: series(12, 40), semester: series(6, 45), month: series(31, 3) },
  mass: { year: series(12, 9), semester: series(6, 10), month: series(31, 0.8) },
};

export async function stubRouteDashboard(page: Page) {
  return stubApi(page, /\/metrics\/[^/]+\/dashboard\?routeId=/, { json: ROUTE_DASHBOARD_FIXTURE });
}

/**
 * GET /collect/route/{id}: what "Extrair informação" turns into a spreadsheet. An empty list makes the app
 * show "Não há dados pra compartilhar!" instead of downloading, so give the export two finished collects.
 */
export async function stubRouteCollects(page: Page) {
  const collect = (id: string, createdAt: string, mass: number) => ({
    id,
    cityId: 'city',
    routeId: 'route',
    driverId: 'driver',
    vehicleId: null,
    legacy: { vehicleName: 'Veículo Teste', carPlate: 'ABC-1234' },
    realTimePosition: [],
    hasEnded: true,
    metrics: { durationSeconds: 3600, kmRun: 12.5 },
    environmentalData: { mass, consume: 0.4, emission: 2.6 },
    cost: { fuel: 6.1, landfillDelivery: 90 },
    createdAt,
  });
  return stubApi(page, /\/collect\/route\/[^/?]+$/, {
    method: 'GET',
    json: [collect('c1', '2025-07-24T16:31:50.292Z', 1.25), collect('c2', '2025-08-02T09:10:00.000Z', 0.842)],
  });
}

/** The <section> of one chart, found by its title (all three charts share the Anual/Semestral/Mensal menu). */
export function chartSection(page: Page, title: string) {
  return page
    .locator('section')
    .filter({ hasText: title })
    .filter({ has: page.getByText(/^An[aá]lise (Anual|Semestral|Mensal)$/) })
    .last();
}

/**
 * Opens the chart's period menu, picks a period and checks the trigger now shows it.
 * The menu can be closed by a chart re-render right after opening, so opening is retried (same
 * approach as the dashboard spec).
 */
export async function switchChartPeriod(page: Page, title: string, from: string, to: string) {
  const section = chartSection(page, title);
  const item = page.getByRole('menuitem', { name: to });

  await expect(async () => {
    // Near the bottom edge the menu is repositioned while the page scrolls, so bring the chart into view first
    await section.scrollIntoViewIfNeeded();
    if (!(await item.isVisible())) await section.getByText(from, { exact: true }).click();
    await expect(item).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });

  // The wrapper <div onClick> around each item holds the app's handler; the chart keeps re-laying out, so a
  // pointer click never sees a "stable" element. Dispatching the click reaches the same handler.
  await item.dispatchEvent('click');
  await expect(section.getByText(to, { exact: true })).toBeVisible();

  // A dispatched click skips Radix's own "select and close", so close the menu: otherwise its items stay
  // visible and the next chart's menu would look already open.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem')).toHaveCount(0);
}
