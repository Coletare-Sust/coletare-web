// spec: specs/solicitacao-retirada/solicitacoes-retirada.plan.md
// seed: specs/seed.spec.ts

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';

// Values come from RESIDUE_TYPE_LABELS (src/common/mappers/backendEnums.ts)
const RESIDUE_FILTERS = [
  { value: 'RECYCLED', label: 'Recicláveis' },
  { value: 'MIX', label: 'Resíduos Mistos (Mix)' },
  { value: 'CONSTRUCTION', label: 'Resíduos de Construção' },
  { value: 'NORMAL', label: 'Resíduo Comum' },
  { value: 'PRUNING', label: 'Resíduos de Podas' },
  { value: 'HIGH_VOLUMES', label: 'Grandes Volumes' },
];

const isWithdrawalPage = (url: string) => url.includes('/withdrawal-request/') && url.includes('/page?');

test.describe('Request Filtering Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
  });

  test('Residue type filter lists every residue type and filters on the server', async ({ page }) => {
    await page.goto('/solicitacoes-retirada');

    // The filter is a native <select> (not the old radio dropdown)
    const residueFilter = page.getByRole('combobox', { name: /Filtrar por tipo de res[ií]duo/i });
    await expect(residueFilter).toBeVisible({ timeout: 20_000 });
    await expect(residueFilter).toHaveValue('');

    for (const { label } of RESIDUE_FILTERS) {
      await expect(residueFilter.locator('option', { hasText: label })).toHaveCount(1);
    }

    for (const { value } of RESIDUE_FILTERS) {
      // Selecting a type must hit the paginated endpoint with that residueType
      const filteredResponse = page.waitForResponse(
        (res) => isWithdrawalPage(res.url()) && res.url().includes(`residueType=${value}`),
        { timeout: 20_000 },
      );
      await residueFilter.selectOption(value);
      const res = await filteredResponse;

      expect(res.ok(), `GET ${res.url()} should succeed`).toBeTruthy();
      await expect(residueFilter).toHaveValue(value);
    }
  });

  test('Clearing the residue filter and filtering by status requests the matching data', async ({ page }) => {
    await page.goto('/solicitacoes-retirada');

    const residueFilter = page.getByRole('combobox', { name: /Filtrar por tipo de res[ií]duo/i });
    const statusFilter = page.getByRole('combobox', { name: /Filtrar por status/i });
    await expect(residueFilter).toBeVisible({ timeout: 20_000 });

    // Status "Abertas" => status=false (open), "Fechadas" => status=true (resolved)
    const openResponse = page.waitForResponse(
      (res) => isWithdrawalPage(res.url()) && res.url().includes('status=false'),
      { timeout: 20_000 },
    );
    await statusFilter.selectOption('open');
    expect((await openResponse).ok()).toBeTruthy();

    const closedResponse = page.waitForResponse(
      (res) => isWithdrawalPage(res.url()) && res.url().includes('status=true'),
      { timeout: 20_000 },
    );
    await statusFilter.selectOption('closed');
    expect((await closedResponse).ok()).toBeTruthy();

    // Back to "Todas as solicitacoes". The unfiltered list is already in the React Query
    // cache from the initial load, so no new request is expected: assert the UI state.
    await statusFilter.selectOption('');
    await expect(statusFilter).toHaveValue('');

    // The list always settles in either rows or the empty state
    await expect(
      page.getByText('Sem resultados!').or(page.locator('p:has-text("Aberto")').first()).or(
        page.locator('p:has-text("Fechado")').first(),
      ),
    ).toBeVisible({ timeout: 30_000 });
  });
});
