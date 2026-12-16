import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';

test.describe('Ecopontos Page', () => {
  test.beforeEach(async ({ page }) => {
    // 🔐 LOGIN REAL (fluxo de usuário)
    await ensureLoggedIn(page);

    // ✅ Espera efeito do login (NÃO localStorage)
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    await page.goto('http://localhost:3000/ecopontos');
    await page.waitForLoadState('networkidle');
  });

  test('Residue type filter dropdown shows all filter options', async ({ page }) => {
    await page.getByText('Filtrar ecopontos:').waitFor();

    // Open the dropdown
    await page.getByText('Todos os tipos').click();

    await expect(page.locator('p.cursor-pointer:text-is("Todos")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Recicláveis")')).toBeVisible();
    // Options come from RESIDUE_TYPE_LABELS (src/common/mappers/backendEnums.ts)
    await expect(page.locator('p.cursor-pointer:text-is("Resíduos Mistos (Mix)")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Resíduos de Construção")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Resíduo Comum")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Resíduos de Podas")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Grandes Volumes")')).toBeVisible();
    await expect(page.locator('p.cursor-pointer:text-is("Eletroeletrônicos")')).toBeVisible();
  });

  test('Selecting a residue type filter updates the list or shows the empty state', async ({ page }) => {
    await page.getByText('Todos os tipos').click();
    await page.locator('p.cursor-pointer:text-is("Recicláveis")').click();

    // Dropdown closes and the trigger now shows the selected filter
    await expect(page.getByText('Recicláveis', { exact: true }).first()).toBeVisible();

    // Either filtered ecopontos are rendered as accordion items, or the empty state message is shown
    const emptyMessage = page.getByText(/Nenhum ecoponto encontrado para este munic[ií]pio\./);
    const accordionItems = page.locator('[data-state]');

    await expect(emptyMessage.or(accordionItems.first())).toBeVisible({ timeout: 10_000 });
  });

  test('Clicking "Criar novo ecoponto" navigates to the create ecoponto page', async ({ page }) => {
    await page.getByRole('button', { name: /Criar novo ecoponto/i }).click();

    await page.waitForURL('**/ecopontos/criar-ecoponto');
    await expect(page.getByRole('heading', { name: 'Novo Ecoponto' })).toBeVisible();
  });
});
