import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';

test.describe('Avisos Page', () => {
  test.beforeEach(async ({ page }) => {
    // 🔐 LOGIN REAL (fluxo de usuário)
    await ensureLoggedIn(page);

    // ✅ Espera efeito do login (NÃO localStorage)
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    await page.goto('http://localhost:3000/avisos');
    await page.waitForLoadState('networkidle');
  });

  test('Date filter is visible for filtering warnings by date', async ({ page }) => {
    // Filter label is "Periodo" (no accent in the current copy) and the trigger reads "Selecione um periodo"
    await expect(page.getByText(/^Per[ií]odo$/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Selecione um per[ií]odo/i })).toBeVisible();
  });

  test('Clicking "Criar novo aviso" navigates to the create warning page', async ({ page }) => {
    await page.getByRole('button', { name: 'Criar novo aviso' }).click();

    await page.waitForURL('**/avisos/cadastrar');
    await expect(page.getByRole('heading', { name: 'Criar Novo Aviso' })).toBeVisible();
  });
});
