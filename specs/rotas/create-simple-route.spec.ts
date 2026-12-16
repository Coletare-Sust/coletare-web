// spec: specs/criar-rota.plan.md
// seed: specs/seed.spec.ts

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { deleteRoutesByNamePrefix, getCityId } from '../helpers/routes';

test.describe('Route Creation - Basic Functionality', () => {
  // These specs drive the live Google Places autocomplete / Maps widgets, which are slow or
  // return empty results under load (e.g. an address input ending up as "undefined"). Retrying
  // only these specs absorbs that third-party flakiness without loosening the rest of the suite.
  test.describe.configure({ retries: 2 });

  // This spec really creates "Rota Centro" in the backend; remove it so reruns don't pile up routes
  test.afterEach(async ({ page }) => {
    await deleteRoutesByNamePrefix(page, await getCityId(page), 'Rota Centro');
  });

  test.beforeEach(async ({ page }) => {
    // 🔐 LOGIN REAL (fluxo de usuário)// 🔐 1. LOGIN
    await ensureLoggedIn(page);

    // ✅ Espera efeito do login (NÃO localStorage)
    // await page.waitForURL('**/dashboard', { timeout: 15000 });
    await page.waitForTimeout(3000);
  });
  test('Create a simple route with required fields', async ({ page }) => {
    // Navigate to the Criar Rota page
    await page.goto('/criar-rota', { waitUntil: 'domcontentloaded' });

    // Wait for either the form or map to render
    await Promise.race([
      page.waitForSelector('input[placeholder="Digite o nome para a rota"]', { timeout: 30000 }),
      page.waitForSelector('[role="region"]', { timeout: 30000 })
    ]).catch(() => null);

    // Check if we can see the form or main content
    const formVisible = await page.locator('input[placeholder="Digite o nome para a rota"]').isVisible().catch(() => false);
    const mainVisible = await page.locator('main').isVisible().catch(() => false);

    if (!formVisible && !mainVisible) {
      throw new Error(
        'Nem o formulário de criação de rota nem o elemento <main> ficaram visíveis após o carregamento de /criar-rota. ' +
        'Isso indica uma possível regressão de carregamento da página.'
      );
    }

    // Enter 'Rota Centro' in the route name field
    await page.getByPlaceholder('Digite o nome para a rota').fill('Rota Centro');

    // Click on Monday (Seg) in the collection days
    await page.getByText('Seg', { exact: true }).click();

    // Verify collection period defaults to 'Manhã' (Morning)
    const morningRadio = page.locator('input[type="radio"]').nth(0);
    await expect(morningRadio).toBeChecked();

    // Verify residue type defaults to 'Resíduo Comum' (Common Residue)
    await expect(page.getByText('Resíduo Comum')).toBeVisible();

    // Click 'Adicionar mais um endereço' to add first address
    await page.getByText('Adicionar mais um endereço').click();

    // Wait for second address field to appear
    await page.waitForSelector('#address-1', { timeout: 10000 });

    // Click on first address input field to type address
    await page.locator('#address-0').click();

    // Type a valid address for first location
    await page.locator('#address-0').fill('Av. Dantas Barreto, Recife');

    // Wait for address suggestions to appear. Use :visible since stale,
    // hidden .pac-item elements from earlier searches/duplicate containers
    // remain in the DOM and would otherwise be matched first.
    await page.waitForSelector('.pac-item:visible', { timeout: 10000 });

    // Select the first address suggestion. A duplicate, overlapping
    // .pac-container can render on top of the one we want (both show the same
    // suggestions), intercepting the click - force it through since either
    // copy's first item resolves to the same address.
    const firstSuggestion = page.locator('.pac-item:visible').first();
    await firstSuggestion.click({ force: true });

    // Wait a bit for address to be populated
    await page.waitForTimeout(1000);

    // Click on second address input field
    await page.locator('#address-1').click();

    // Type a different address for second location
    await page.locator('#address-1').fill('Rua da Aurora, Recife');

    // Wait for address suggestions (see :visible note above)
    await page.waitForSelector('.pac-item:visible', { timeout: 10000 });

    // Select the first address suggestion for second address (see note above)
    const secondSuggestion = page.locator('.pac-item:visible').first();
    await secondSuggestion.click({ force: true });

    // Wait for map to render
    await page.waitForTimeout(1500);

    // The route path is computed by the backend (POST /route/calculate-polyline), which in turn
    // calls the Google Directions API, and 'Finalizar' refuses to save until that succeeded.
    // This spec is about the creation form, not about Google: stub only that third-party call so
    // the test does not depend on the backend's Google API key / quota (a denied key made the
    // endpoint answer 502 "REQUEST_DENIED").
    await page.route('**/route/calculate-polyline', async (route) => {
      const waypoints = route.request().postDataJSON()?.waypoints ?? [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
          polylinePoints: waypoints.map((w: { lat: number; lng: number }) => ({ lat: w.lat, lng: w.lng })),
        }),
      });
    });

    const polylineResponse = page.waitForResponse(
      (res) => res.url().includes('/route/calculate-polyline') && res.request().method() === 'POST',
      { timeout: 30_000 }
    );
    await page.getByRole('button', { name: 'Calcular rota' }).click();
    expect((await polylineResponse).ok()).toBeTruthy();
    await expect(page.getByText('Nao foi possivel calcular o caminho da rota.')).toHaveCount(0);

    // Click 'Finalizar' button to submit
    await page.getByRole('button', { name: 'Finalizar' }).click();

    // Wait for navigation to complete
    await page.waitForURL('**/rotas', { timeout: 15000 });

    // Verify success - user is redirected to routes page
    expect(page.url()).toContain('/rotas');

    // Verify the route appears in the list (use more specific selector to avoid strict mode issues)
    await expect(page.getByRole('button', { name: /Rota Centro Funcionamento/i }).first()).toBeVisible();
  });
});
