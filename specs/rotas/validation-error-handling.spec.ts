// spec: specs/criar-excluir-rota/criar-rota.plan.md
// seed: specs/seed.spec.ts

import { expect, test } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { watchGoogleMaps } from '../helpers/maps';

let maps: ReturnType<typeof watchGoogleMaps>;

async function login(page: any) {
  await ensureLoggedIn(page);
}

async function addAddress(page: any, inputSelector: string, address: string) {
  const addressInput = page.locator(inputSelector);
  await addressInput.click();
  await addressInput.fill(address);
  // Use :visible since stale, hidden .pac-item elements from earlier
  // searches/duplicate containers remain in the DOM and would otherwise be
  // matched first. A duplicate, overlapping .pac-container can also render on
  // top of the one we want (both show the same suggestions), intercepting the
  // click - force it through since either copy's first item resolves to the
  // same address.
  await expect(page.locator('.pac-item:visible').first())
    .toBeVisible({ timeout: 10_000 })
    .catch((error) => {
      maps.skipIfOverQuota(); // no suggestions because the Maps key is over quota
      throw error;
    });
  await page.locator('.pac-item:visible').first().click({ force: true });
}

test.describe('Route Validation and Error Handling', () => {
  // These specs drive the live Google Places autocomplete / Maps widgets, which are slow or
  // return empty results under load (e.g. an address input ending up as "undefined"). Retrying
  // only these specs absorbs that third-party flakiness without loosening the rest of the suite.
  test.describe.configure({ retries: 2 });

  test.beforeEach(async ({ page }) => {
    maps = watchGoogleMaps(page);
    await login(page);
  });

  test('shows required name error when submitting without a route name', async ({ page }) => {
    // Step 1: Open the create route page
    await page.goto('/criar-rota');

    // Step 2: Select one collection day and add two valid addresses
    await page.getByText('Seg', { exact: true }).click();
    await page.getByText('Adicionar mais um endereço').click();
    await addAddress(page, '#address-0', 'Av. Dantas Barreto, Recife');
    await addAddress(page, '#address-1', 'Rua da Aurora, Recife');

    // Step 3: Submit with the route name empty
    await page.getByRole('button', { name: 'Finalizar' }).click();

    // Step 4: Verify the validation messages are shown and the form stays open
    await expect(page.getByText('Revise os campos')).toBeVisible();
    await expect(page.getByText('Nome da rota é obrigatório')).toBeVisible();
    await expect(page).toHaveURL(/\/criar-rota$/);
  });

  test('shows required day error when submitting without selecting collection days', async ({ page }) => {
    // Step 1: Open the create route page
    await page.goto('/criar-rota');

    // Step 2: Fill the route name and add two valid addresses
    await page.getByPlaceholder('Digite o nome para a rota').fill('Rota Sem Dias');
    await page.getByText('Adicionar mais um endereço').click();
    await addAddress(page, '#address-0', 'Av. Dantas Barreto, Recife');
    await addAddress(page, '#address-1', 'Rua da Aurora, Recife');

    // Step 3: Submit without selecting any collection day
    await page.getByRole('button', { name: 'Finalizar' }).click();

    // Step 4: Verify the validation messages are shown and the form stays open
    await expect(page.getByText('Revise os campos')).toBeVisible();
    await expect(page.getByText('Selecione ao menos um dia')).toBeVisible();
    await expect(page).toHaveURL(/\/criar-rota$/);
  });
});
