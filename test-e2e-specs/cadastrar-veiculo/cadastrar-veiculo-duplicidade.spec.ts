// /cadastrar-veiculo with a plate or a login e-mail that already exists (409 Conflict): the user must see the
// backend's reason, stay on the form and keep every value, so only the duplicated field needs fixing.
// POST /auth/register/vehicle is stubbed, so no vehicle is created.
// Migrated from the vehicle part of test-e2e-specs/validacao-duplicidade/duplicidade.spec.ts.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { generatePlate } from '../helpers/data';
import { stubApi } from '../helpers/stub';
import { errorToast } from '../helpers/ui';

test.describe('Cadastrar veículo - dados duplicados', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/cadastrar-veiculo');
    await expect(page.getByPlaceholder('Digite o nome do veículo')).toBeVisible({ timeout: 30_000 });
  });

  for (const [field, message] of [
    ['placa duplicada', 'Placa já cadastrada'],
    ['e-mail duplicado', 'Email já cadastrado'],
  ] as const) {
    test(`${field} (409) mostra o motivo e mantém o formulário preenchido`, async ({ page }) => {
      const calls = await stubApi(page, '**/auth/register/vehicle', { method: 'POST', status: 409, json: { message } });
      const values = {
        'Digite o nome do veículo': 'Caminhao Duplicado',
        'Digite a placa': generatePlate(),
        'Digite a emissão': '2.5',
        'Digite o consumo': '0.12',
        'Digite o email': `duplicado-${Date.now()}@test.com`,
      };

      for (const [placeholder, value] of Object.entries(values)) {
        await page.getByPlaceholder(placeholder, { exact: true }).fill(value);
      }
      await page.getByPlaceholder('Digite a senha', { exact: true }).fill('Senha@123');
      await page.getByPlaceholder('Digite a senha novamente').fill('Senha@123');
      await page.locator('form button[type="submit"]').click();

      await expect(errorToast(page, message)).toBeVisible();
      await expect(page).toHaveURL(/\/cadastrar-veiculo/);
      for (const [placeholder, value] of Object.entries(values)) {
        await expect(page.getByPlaceholder(placeholder, { exact: true })).toHaveValue(value);
      }
      await expect(page.locator('form button[type="submit"]')).toBeEnabled();
      expect(calls).toHaveLength(1);
      expect(calls[0].body).toMatchObject({ carPlate: values['Digite a placa'], email: values['Digite o email'] });
    });
  }
});
