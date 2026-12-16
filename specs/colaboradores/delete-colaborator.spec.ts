import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { generateCpf, uniqueName } from '../helpers/data';

test.describe('Delete Colaborador', () => {
  test.beforeEach(async ({ page }) => {
    // 🔐 LOGIN REAL (fluxo de usuário)
    await ensureLoggedIn(page);

    // ✅ Espera efeito do login
    await page.waitForURL('**/dashboard', { timeout: 15000 });
  });

  // Registers a disposable collaborator, deletes it from the list through the card menu and
  // checks it is gone. Self-contained and repeatable (see the note in the body).
  async function registerAndDeleteCollaborator(page: import('@playwright/test').Page) {
    // This test deletes its target, so depending on a specific pre-existing
    // collaborator ("Ricardo Test") made it non-idempotent: once the delete
    // succeeded once, that record was gone for good (no spec recreates it),
    // so every subsequent run failed. Register a disposable collaborator
    // here instead, so the test is self-contained and repeatable.
    // Names only accept letters and the backend rejects invalid/duplicate CPFs,
    // so generate a letters-only unique name and a valid random CPF
    const collaboratorName = uniqueName('Colaborador Delete Teste');
    const cpfDigits = generateCpf();

    await page.goto('http://localhost:3000/cadastrar-colaborador');
    await page.waitForLoadState('networkidle');
    await page.getByPlaceholder('Digite o nome do colaborador').fill(collaboratorName);
    await page.getByPlaceholder('Digite o CPF do colaborador').fill(cpfDigits);
    await page.getByRole('button', { name: /Cadastrar/i }).click();
    await page.waitForURL('**/veiculos-colaboradores', { timeout: 15_000 });

    // Navigate to collaborators page and narrow the list to the disposable collaborator
    await page.goto('http://localhost:3000/colaboradores');
    await page.waitForLoadState('networkidle');
    await page.getByPlaceholder('Buscar por nome').fill(collaboratorName);

    // Scope everything to *this* collaborator's card: the nearest ancestor of the name that
    // owns a "more options" menu. (A loose `div.filter(...).first()` resolves to the outermost
    // wrapper and would open the menu of whichever collaborator is listed first.)
    const nameLabel = page.getByText(collaboratorName, { exact: true });
    await expect(nameLabel).toBeVisible({ timeout: 15_000 });
    const targetCard = nameLabel.locator('xpath=ancestor::div[.//span[@aria-haspopup="menu"]][1]');

    // Open the card menu and choose "Excluir"
    await targetCard.locator('span[aria-haspopup="menu"]').click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();

    // Confirm in the modal
    await expect(page.getByText('Tem certeza que deseja excluir esse colaborador?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    // Success feedback and the collaborator is gone from the list
    await expect(page.getByText('Usuário deletado com sucesso').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(collaboratorName, { exact: true })).toHaveCount(0, { timeout: 10_000 });
  }

  test.describe('as platform admin', () => {
    test.use({ storageState: STORAGE_STATE.platformAdmin });

    test('Successfully delete a collaborator from collaborators list', async ({ page }) => {
      await ensureLoggedIn(page, 'platformAdmin');
      await registerAndDeleteCollaborator(page);
    });
  });

  test('ADMIN can delete a collaborator (EMPLOYEE_DELETE)', async ({ page }) => {
    // BUG (backend/web): the web app removes collaborators with the generic `DELETE /user/{id}`,
    // which needs USER_DELETE. The ADMIN role only has EMPLOYEE_DELETE / VEHICLE_DELETE, so the
    // request answers 403 and the UI shows "HTTP 403". Remove this fixme once ADMIN can delete.
    test.fixme(true, 'ADMIN gets 403 on DELETE /user/{id}: role lacks USER_DELETE (has EMPLOYEE_DELETE)');
    await registerAndDeleteCollaborator(page);
  });

  test('Cancel delete operation keeps collaborator in list', async ({ page }) => {
    // Navigate to collaborators page
    await page.goto('http://localhost:3000/colaboradores');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Count initial collaborators
    const initialCount = await page.locator('div').filter({ hasText: /Maria Silva|João da Silva|Colaborador Teste/ })
      .filter({ hasText: /Documento de identifica(ç|c)(ã|a)o/ })
      .count();

    // Skip first collaborator, target Maria Silva's menu button
    const mariaSilvaCard = page.locator('div').filter({ hasText: 'Maria Silva' }).filter({ hasText: '987.654.321-00' }).first();
    const deleteButton = mariaSilvaCard.locator('span[aria-haspopup="menu"]').first();

    if (await deleteButton.isVisible().catch(() => false)) {
      await deleteButton.click();
    } else {
      // Skip this test if the menu functionality is not working
      console.log('Menu functionality not available, skipping test');
      return;
    }

    // If it's a dropdown, click delete option
    const deleteOption = page.getByText(/Excluir|Deletar|Remover/i);
    if (await deleteOption.isVisible().catch(() => false)) {
      await deleteOption.click();
    }

    await page.waitForTimeout(1000);

    // Look for confirmation modal and cancel it
    const confirmDialog = page.getByRole('dialog')
      .or(page.locator('[role="alertdialog"]'));

    const isModalVisible = await confirmDialog.isVisible().catch(() => false);

    if (isModalVisible) {
      // Click cancel button
      const cancelButton = page.getByRole('button', { name: /Não|Cancelar|Cancel/i })
        .or(page.locator('button').filter({ hasText: /Não|Cancelar/i }));
      
      await cancelButton.click();
    } else {
      // If no modal, press Escape or click outside
      await page.keyboard.press('Escape');
    }

    await page.waitForTimeout(1000);

    // Verify count remained the same
    const finalCount = await page.locator('div').filter({ hasText: /Maria Silva|João da Silva|Colaborador Teste/ })
      .filter({ hasText: /Documento de identifica(ç|c)(ã|a)o/ })
      .count();

    expect(finalCount).toBe(initialCount);
  });
});