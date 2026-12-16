// spec: Dashboard > Inserir Dados de Rotas 
// seed: specs/seed.spec.ts

import { test, expect } from '../../fixtures';
import { goToCalendarMonth } from '../../helpers/calendar';
import { ensureLoggedIn } from '../../helpers/session';
import { getCityId } from '../../helpers/routes';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

test.describe('Dashboard - Inserir Dados de Rotas', () => {
  test.beforeEach(async ({ page }) => {
    // 🔐 LOGIN REAL (fluxo de usuário)
    await ensureLoggedIn(page);

    // Wait for redirect to dashboard after login
    await page.waitForURL('**/dashboard', { timeout: 15000 });
  });
  test('Search for Afogados 2 route and navigate date picker to September 18, 2025', async ({ page }) => {
    // This spec needs seeded history: a route called 'Afogados 2' with collections on 18/09/2025.
    // A test cannot create that, so decide up front (from the API, not from UI timing) and skip visibly.
    const routes = await page.request.get(`${API_URL}/route/${await getCityId(page)}/city`);
    const hasRoute = routes.ok() && ((await routes.json()) as Array<{ name: string }>).some((r) => r.name === 'Afogados 2');
    test.skip(!hasRoute, "Route 'Afogados 2' is not seeded in this environment");

    // Wait for the dashboard content to be visible after login in beforeEach
    await expect(page.getByRole('button', { name: 'Inserir massa coletada' })).toBeVisible({ timeout: 15000 });

    // Navigate from Dashboard to the Inserir Dados de Rotas page. Let the dashboard hydrate first:
    // under parallel load a click before hydration is lost and the page never navigates.
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Inserir massa coletada' }).click();
    
    // Verify page loaded with route search controls
    await expect(page.getByRole('button', { name: 'Selecione uma data' })).toBeVisible();
    await expect(page.getByRole('combobox').first()).toBeVisible();

    // FIRST: Select the route 'Afogados 2'
    // Click to open the route search dropdown list
    await page.getByRole('combobox').first().click();
    
    const afogados2 = page.getByRole('option', { name: 'Afogados 2' });

    // Verify dropdown shows available routes including Afogados 2
    await expect(afogados2).toBeVisible();
    await expect(page.getByRole('option', { name: 'Teste - IFPE' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Afogados', exact: true })).toBeVisible();

    // Select 'Afogados 2' route from the dropdown to filter results
    await page.getByRole('option', { name: 'Afogados 2' }).click();
    
    // Verify combobox shows selected route
    await expect(page.getByRole('combobox').first()).toHaveText('Afogados 2');

    // SECOND: Now select the date (18 de setembro de 2025)
    // Open the date picker to select the specific date 18 de setembro de 2025
    await page.getByRole('button', { name: 'Selecione uma data' }).click();

    // Navigate back to September 2025 (computed from today, not a fixed number of clicks)
    await goToCalendarMonth(page, 2025, 9);

    // Verify we reached September 2025
    await expect(page.getByText('setembro 2025')).toBeVisible();

    // Attempt to select day 18 in September 2025 even though it appears disabled
    await page.getByRole('row', { name: '15 16 17 18 19 20' }).click();

    // Close the calendar date picker since all dates appear disabled
    await page.getByRole('main').click();

    // Now search with both route and date selected
    await page.getByRole('button', { name: 'Pesquisar rota' }).click();

    // Verify that Afogados 2 route results are visible after applying the filter
    await expect(page.getByRole('heading', { name: 'Afogados 2', level: 1 })).toBeVisible();

    // Verify that collections with date 18/09/2025 are visible in the filtered results
    await expect(page.getByText('18/09/2025').first()).toBeVisible();

    // Click on one of the Afogados 2 collection entries to test interaction and see collection details
    await page.getByRole('button', { name: 'Afogados 2 Cidade Teste' }).first().click();
    
    // Verify collection details are displayed when expanded
    await expect(page.getByText('Dados da coleta')).toBeVisible();
    await expect(page.getByText('Km rodados (km)')).toBeVisible();
    await expect(page.getByText('Massa coletada (ton)')).toBeVisible();
    await expect(page.getByText('Custo de combustível (R$/L)')).toBeVisible();
    
    // Verify data fields contain values using input locators
    await expect(page.locator('input[value="0.842"]')).toBeVisible();
    await expect(page.locator('input[value="1.25"]')).toBeVisible();
  });
});