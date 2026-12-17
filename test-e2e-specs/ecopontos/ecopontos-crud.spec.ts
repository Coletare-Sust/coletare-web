// Ecopontos lifecycle: list filters, details, edit and delete (src/app/(authenticated)/ecopontos/**).
// Every test creates its own ecoponto through the API and removes it afterwards, so nothing depends on
// seed data. The delete failure is stubbed; everything else talks to the real backend.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { uniqueName } from '../helpers/data';
import { getCityId } from '../helpers/routes';
import { stubApi } from '../helpers/stub';
import { createEcopontoViaApi, deleteEcopontosByName, ecopontoExists } from '../helpers/ecopontos';
import { chooseOption, selectByLabelText } from '../helpers/ui';

test.describe('Ecopontos - filters, edit and delete', () => {
  let cityId: string;
  let name: string;
  let renamed: string;

  const trigger = (page: import('@playwright/test').Page, title: string) =>
    page.getByRole('button', { name: new RegExp(title) }).first();

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    name = uniqueName('Ecoponto Ciclo');
    renamed = `${name} editado`;
    await createEcopontoViaApi(page, cityId, name, 'NORMAL');

    await page.goto('/ecopontos');
    await page.getByPlaceholder('Buscar por nome').fill(name);
    await expect(trigger(page, name)).toBeVisible({ timeout: 30_000 });
  });

  test.afterEach(async ({ page }) => {
    // Exact names (never a shared prefix): tests run in parallel and would delete each other's data
    await deleteEcopontosByName(page, cityId, [name, renamed]);
  });

  test('name filter is applied on the server and an unknown name shows the empty state', async ({ page }) => {
    const search = page.getByPlaceholder('Buscar por nome');
    const filtered = page.waitForResponse(
      (res) => res.url().includes(`/ecopoint/${cityId}/city/page?`) && new URL(res.url()).searchParams.get('name') === `${name} x`,
    );
    await search.fill(`${name} x`);
    expect((await filtered).ok()).toBeTruthy();

    await expect(page.getByText('Nenhum ecoponto encontrado para este municipio.')).toBeVisible();
    await expect(trigger(page, name)).toHaveCount(0);

    await search.fill(name);
    await expect(trigger(page, name)).toBeVisible();
  });

  test('residue type filter keeps ecopontos of that type and hides the others', async ({ page }) => {
    const dropdown = page.getByRole('button', { name: /Todos os tipos/ });

    await dropdown.click();
    const recycled = page.waitForResponse((res) => res.url().includes('/city/page?') && res.url().includes('residueType=RECYCLED'));
    await page.getByText('Recicláveis', { exact: true }).click();
    expect((await recycled).ok()).toBeTruthy();
    await expect(page.getByText('Nenhum ecoponto encontrado para este municipio.')).toBeVisible();

    await page.getByRole('button', { name: 'Recicláveis', exact: true }).click();
    await page.getByText('Resíduo Comum', { exact: true }).click();
    await expect(trigger(page, name)).toBeVisible();

    // (exact: the open accordion row of the ecoponto also mentions "Resíduo Comum")
    await page.getByRole('button', { name: 'Resíduo Comum', exact: true }).click();
    await page.getByText('Todos', { exact: true }).click();
    await expect(trigger(page, name)).toBeVisible();
    await expect(page.getByRole('button', { name: /Todos os tipos/ })).toBeVisible();
  });

  test('opening an ecoponto shows its location and the edit / delete actions', async ({ page }) => {
    await expect(page.getByText(`Endereço de ${name}`).first()).toBeVisible();
    await expect(page.getByText('Resíduo Comum').first()).toBeVisible();

    await trigger(page, name).click();

    await expect(page.getByRole('heading', { name: 'Localização' })).toBeVisible();
    await expect(page.getByText('Lat:')).toBeVisible();
    await expect(page.getByText('-8.0476')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Excluir' })).toBeVisible();
  });

  test('editing loads the saved values, saves the changes and shows them in the list', async ({ page }) => {
    await trigger(page, name).click();
    await page.getByRole('button', { name: 'Editar' }).click();

    await expect(page).toHaveURL(/\/ecopontos\/criar-ecoponto\?isEdit=true&ecopontoId=.+/);
    await expect(page.getByText('Editar Ecoponto')).toBeVisible();
    await expect(page.locator('#name')).toHaveValue(name, { timeout: 30_000 });
    await expect(page.locator('#lat')).toHaveValue('-8.0476');
    await expect(page.locator('#lng')).toHaveValue('-34.877');

    await page.locator('#name').fill(renamed);
    await page.locator('#lat').fill('-8.0600');
    await page.locator('#lng').fill('-34.8800');
    await chooseOption(page, selectByLabelText(page, 'Tipo de Resíduo'), 'Recicláveis');

    await page.getByRole('button', { name: 'Salvar Alterações' }).click();

    await expect(page.getByText('Ecoponto atualizado com sucesso!')).toBeVisible({ timeout: 15_000 });
    await page.waitForURL('**/ecopontos');
    await page.getByPlaceholder('Buscar por nome').fill(renamed);
    await expect(trigger(page, renamed)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Recicláveis').first()).toBeVisible();
    expect(await ecopontoExists(page, cityId, name)).toBe(false);
  });

  test('clicking on the map fills in the coordinates and a description', async ({ page }) => {
    await page.goto('/ecopontos/criar-ecoponto');
    const map = page.locator('.gm-style').first();
    await expect(map).toBeVisible({ timeout: 30_000 });

    await map.click({ position: { x: 700, y: 300 } });

    await expect(page.locator('#lat')).not.toHaveValue('', { timeout: 15_000 });
    await expect(page.locator('#lng')).not.toHaveValue('');
    // Either the geocoded address or the "Localização selecionada (lat, lng)" fallback
    await expect(page.locator('#address-search')).not.toHaveValue('', { timeout: 15_000 });
  });

  test('cancelling the delete confirmation keeps the ecoponto', async ({ page }) => {
    await trigger(page, name).click();
    page.once('dialog', (dialog) => {
      expect(dialog.message()).toBe('Tem certeza que deseja excluir este ecoponto?');
      void dialog.dismiss();
    });
    await page.getByRole('button', { name: 'Excluir' }).click();

    await expect(page.getByText('Ecoponto excluido com sucesso!')).toHaveCount(0);
    expect(await ecopontoExists(page, cityId, name)).toBe(true);
  });

  test('confirming the delete removes the ecoponto from the list and the backend', async ({ page }) => {
    await trigger(page, name).click();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Excluir' }).click();

    await expect(page.getByText('Ecoponto excluido com sucesso!')).toBeVisible();
    await expect(page.getByText('Nenhum ecoponto encontrado para este municipio.')).toBeVisible();
    expect(await ecopontoExists(page, cityId, name)).toBe(false);
  });

  test('shows the backend message when the delete fails', async ({ page }) => {
    await stubApi(page, /\/ecopoint\/[^/]+$/, { method: 'DELETE', status: 500, json: { message: 'Falha ao excluir no servidor' } });

    await trigger(page, name).click();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Excluir' }).click();

    await expect(page.getByText('Falha ao excluir no servidor')).toBeVisible();
    expect(await ecopontoExists(page, cityId, name)).toBe(true);
  });
});
