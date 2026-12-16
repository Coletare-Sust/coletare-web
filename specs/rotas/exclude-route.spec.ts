// spec: specs/criar-rota.plan.md
// seed: specs/seed.spec.ts
//
// Deleting a route from the list. The previous version searched for a route called "Rota Centro" that
// had to pre-exist and `return`ed (passing) on every branch where it was not found, so it could pass
// without deleting anything. This one creates its own disposable route through the API, deletes it
// through the UI and proves it is gone in the backend.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { uniqueName } from '../helpers/data';
import { createRouteViaApi, deleteRoutesByNamePrefix, getCityId } from '../helpers/routes';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const PREFIX = 'Rota Excluir';

test.describe('Route Exclude - Basic Functionality', () => {
  let cityId: string;
  let routeName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    routeName = uniqueName(PREFIX);
    await createRouteViaApi(page, cityId, routeName);

    await page.goto(`/rotas?city=${cityId}`);
    await page.getByPlaceholder('Digite o nome da rota').fill(routeName);
    await page.getByRole('button', { name: new RegExp(routeName) }).first().click();
    await expect(page.getByRole('button', { name: 'Excluir rota' })).toBeVisible();
  });

  test.afterEach(async ({ page }) => {
    // Exact (unique) name, never the shared prefix: tests run in parallel and would delete each other's route
    await deleteRoutesByNamePrefix(page, cityId, routeName);
  });

  const routeExistsInBackend = async (page: import('@playwright/test').Page) => {
    const res = await page.request.get(`${API_URL}/route/${cityId}/city`);
    const routes = (await res.json()) as Array<{ name: string }>;
    return routes.some((route) => route.name === routeName);
  };

  test('Delete a route through the confirmation dialog', async ({ page }) => {
    const deleted = page.waitForResponse(
      (res) => res.request().method() === 'DELETE' && /\/route\/[^/]+$/.test(res.url()),
    );

    await page.getByRole('button', { name: 'Excluir rota' }).click();
    await expect(page.getByText('Tem certeza que deseja deletar essa rota?')).toBeVisible();
    await expect(page.getByText('Essa ação não poderá ser desfeita.')).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    expect((await deleted).ok()).toBeTruthy();

    // Gone from the list...
    await expect(page.getByRole('button', { name: new RegExp(routeName) })).toHaveCount(0);
    await expect(page.getByText('Não há rotas criadas.')).toBeVisible();
    // ...and from the backend
    expect(await routeExistsInBackend(page)).toBe(false);
  });

  test('Cancelling the confirmation keeps the route', async ({ page }) => {
    let deleteRequests = 0;
    page.on('request', (req) => {
      if (req.method() === 'DELETE' && req.url().includes('/route/')) deleteRequests += 1;
    });

    await page.getByRole('button', { name: 'Excluir rota' }).click();
    await expect(page.getByText('Tem certeza que deseja deletar essa rota?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();

    await expect(page.getByText('Tem certeza que deseja deletar essa rota?')).toHaveCount(0);
    expect(deleteRequests).toBe(0);
    expect(await routeExistsInBackend(page)).toBe(true);
  });
});
