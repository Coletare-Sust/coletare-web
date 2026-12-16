// /municipios/cadastrar (src/app/(authenticated)/municipios/cadastrar/page.tsx): create and edit a city.
// The backend writes (POST /auth/register/city and PUT /user/{id}) are stubbed: they would create or rename real
// cities. Loading an existing city for editing uses real data.

import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { stubApi } from '../helpers/stub';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

test.describe('Município form (platform admin)', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');
  });

  async function fillValidCityForm(page: import('@playwright/test').Page) {
    await page.locator('#name').fill('Município Stub');
    await page.locator('#email').fill('stub@municipio.gov.br');
    await page.locator('#password').fill('TestPassword123!');
    await page.locator('#facilitatorName').fill('Maria Facilitadora');
    await page.locator('#supportEmail').fill('contato@municipio.gov.br');
    await page.locator('#landfillDelivery').fill('250.50');
    await page.locator('#fuel').fill('5.75');
    await page.locator('#ativo').click();
  }

  async function chooseImage(page: import('@playwright/test').Page) {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Escolher imagem' }).click();
    await (await chooser).setFiles([`${process.cwd()}/public/coletare-logo.png`]);
  }

  test.describe('create', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/municipios/cadastrar');
      await expect(page.getByRole('heading', { name: 'Cadastrar novo município' })).toBeVisible();
    });

    test('asks for a color before anything else', async ({ page }) => {
      const calls = await stubApi(page, '**/auth/register/city', { method: 'POST', status: 201 });
      await fillValidCityForm(page);

      await page.getByRole('button', { name: 'Cadastrar' }).click();

      await expect(page.getByText('Escolha uma cor')).toBeVisible();
      expect(calls).toHaveLength(0);
    });

    test('asks for an image when a color is chosen but no image', async ({ page }) => {
      const calls = await stubApi(page, '**/auth/register/city', { method: 'POST', status: 201 });
      await fillValidCityForm(page);
      await page.locator('[style*="rgb(173, 0, 0)"]').click();

      await page.getByRole('button', { name: 'Cadastrar' }).click();

      await expect(page.getByText('Escolha uma imagem')).toBeVisible();
      expect(calls).toHaveLength(0);
    });

    test('a valid form is sent as multipart and the user returns to the list', async ({ page }) => {
      const calls = await stubApi(page, '**/auth/register/city', { method: 'POST', status: 201 });
      await chooseImage(page);
      await page.locator('[style*="rgb(0, 128, 0)"]').click(); // green
      await fillValidCityForm(page);

      await page.getByRole('button', { name: 'Cadastrar' }).click();

      await expect(page.getByText('Município cadastrado com sucesso!')).toBeVisible();
      await expect(page).toHaveURL(/\/municipios$/);
      expect(calls).toHaveLength(1);
      expect(String(calls[0].body)).toContain('Município Stub');
      expect(String(calls[0].body)).toContain('stub@municipio.gov.br');
    });

    test('shows the backend message when the registration is refused', async ({ page }) => {
      await stubApi(page, '**/auth/register/city', {
        method: 'POST',
        status: 409,
        json: { message: 'Já existe um município com este e-mail' },
      });
      await chooseImage(page);
      await page.locator('[style*="rgb(0, 0, 255)"]').click(); // blue
      await fillValidCityForm(page);

      await page.getByRole('button', { name: 'Cadastrar' }).click();

      await expect(page.getByText('Já existe um município com este e-mail')).toBeVisible();
      await expect(page).toHaveURL(/\/municipios\/cadastrar$/); // stays on the form
    });
  });

  test.describe('edit', () => {
    let cityId: string;
    let cityName: string;

    test.beforeEach(async ({ page }) => {
      const cities = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=1`);
      const first = (await cities.json()).content[0] as { id: string; name: string };
      cityId = first.id;
      cityName = first.name;

      // Arrive from the list, like a user, so the "back" after saving has somewhere to go
      await page.goto('/municipios');
      await page.goto(`/municipios/cadastrar?id=${cityId}`);
      await expect(page.getByRole('heading', { name: 'Editar município' })).toBeVisible({ timeout: 30_000 });
    });

    test('loads the city and only offers the fields the backend can update', async ({ page }) => {
      await expect(page.locator('#name')).toHaveValue(cityName);
      await expect(page.locator('#email')).toHaveCount(0);
      await expect(page.locator('#password')).toHaveCount(0);
      await expect(page.getByText(/a edição salva apenas o nome do município/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
    });

    // The form validates the cost fields even in edit mode (where they are neither editable nor saved), so a city
    // with no cost data on file cannot be saved until the user types some. Do what that user has to do.
    const satisfyCostValidation = async (page: import('@playwright/test').Page) => {
      for (const field of ['#landfillDelivery', '#fuel']) {
        if ((await page.locator(field).inputValue()) === '') await page.locator(field).fill('1');
      }
    };

    test('a city without cost data can be renamed', async ({ page }) => {
      test.fixme(
        true,
        'Edit mode validates landfillDelivery/fuel (src/validations/AddCity.ts) although only the name is saved, so a ' +
          'city with empty cost data shows "Digite um número válido" and cannot be renamed.',
      );
      const calls = await stubApi(page, new RegExp(`/user/${cityId}$`), { method: 'PUT' });

      await page.locator('#landfillDelivery').fill('');
      await page.locator('#name').fill(`${cityName} Renomeado`);
      await page.getByRole('button', { name: 'Editar' }).click();

      await expect(page.getByText('Digite um número válido')).toHaveCount(0);
      expect(calls).toHaveLength(1);
    });

    test('saving sends only the name and goes back', async ({ page }) => {
      const calls = await stubApi(page, new RegExp(`/user/${cityId}$`), { method: 'PUT' });

      await satisfyCostValidation(page);
      await page.locator('#name').fill(`${cityName} Renomeado`);
      await page.getByRole('button', { name: 'Editar' }).click();

      // The success toast is dismissed with the page by router.back(), so assert what the user is left with:
      // the request that was sent and the return to the list.
      await expect(page).toHaveURL(/\/municipios$/, { timeout: 15_000 });
      expect(calls).toHaveLength(1);
      expect(calls[0].body).toMatchObject({ name: `${cityName} Renomeado` });
    });

    test('shows the backend message when the update fails', async ({ page }) => {
      await stubApi(page, new RegExp(`/user/${cityId}$`), {
        method: 'PUT',
        status: 403,
        json: { message: 'Sem permissão para editar este município' },
      });

      await satisfyCostValidation(page);
      await page.locator('#name').fill(`${cityName} Renomeado`);
      await page.getByRole('button', { name: 'Editar' }).click();

      await expect(page.getByText('Sem permissão para editar este município')).toBeVisible();
    });

    test('the title goes back to the previous page', async ({ page }) => {
      await page.getByText('Editar município').click();

      await expect(page).toHaveURL(/\/municipios$/);
    });
  });
});
