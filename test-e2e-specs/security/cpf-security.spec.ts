// CPF field of /cadastrar-colaborador: the mask (react-input-mask, "999.999.999-99") must neutralise
// anything that is not a digit, and the schema (src/validations/registerCollaborator.ts) should refuse a CPF
// that cannot be valid. POST /auth/register/employee is stubbed, so nothing is created.
//
// The backend validates the CPF itself (@CPF on RegisterEmployeeInput) and refuses it, so the defects marked
// with test.fail() below are not a hole in the data, they are missing client validation: the user only
// learns about the problem after a round trip, with the backend's message.
// Migrated from test-e2e-specs/security/cpf-security.spec.ts (+ the wrong error message, new).

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { stubApi } from '../helpers/stub';

const CPF = 'Digite o CPF do colaborador';

test.describe('Segurança do campo CPF - cadastrar colaborador', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/cadastrar-colaborador');
    await expect(page.getByPlaceholder(CPF)).toBeVisible({ timeout: 30_000 });
  });

  test('a máscara descarta letras e símbolos e mantém só os dígitos', async ({ page }) => {
    const cpf = page.getByPlaceholder(CPF);

    await cpf.fill('abc!@#$%&*()');
    await expect(cpf).toHaveValue('');

    await cpf.fill('1a2b3c4d5e6f7g8h9i10j');
    await expect(cpf).toHaveValue('123.456.789-10');
  });

  test('a máscara neutraliza um payload de XSS', async ({ page }) => {
    const cpf = page.getByPlaceholder(CPF);

    await cpf.fill('<script>alert(1)</script>');

    expect(await cpf.inputValue()).toMatch(/^[\d.-]*$/);
  });

  test('a máscara limita o CPF a 11 dígitos', async ({ page }) => {
    const cpf = page.getByPlaceholder(CPF);

    await cpf.fill('12345678901234567890');

    await expect(cpf).toHaveValue('123.456.789-01');
  });

  test('CPF incompleto (9 dígitos) é barrado no cliente', async ({ page }) => {
    // KNOWN DEFECT: the schema checks min(11) on the MASKED string, and "123.456.789" already has 11
    // characters, so a 9-digit CPF passes the client validation and is sent. Fix: count digits only.
    test.fail();

    const registerCalls = await stubApi(page, '**/auth/register/employee', {
      method: 'POST',
      status: 400,
      json: { message: 'CPF inválido' },
    });

    await page.getByPlaceholder('Digite o nome do colaborador').fill('Colaborador Cpf Incompleto');
    await page.getByPlaceholder(CPF).fill('123456789');
    expect((await page.getByPlaceholder(CPF).inputValue()).replace(/\D/g, '')).toHaveLength(9);
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByText(/CPF/i).first()).toBeVisible({ timeout: 5_000 });
    expect(registerCalls).toHaveLength(0);
  });

  test('CPF com dígitos verificadores inválidos (111.111.111-11) é barrado no cliente', async ({ page }) => {
    // KNOWN DEFECT: there is no check-digit validation on the client.
    test.fail();

    const registerCalls = await stubApi(page, '**/auth/register/employee', {
      method: 'POST',
      status: 400,
      json: { message: 'CPF inválido' },
    });

    await page.getByPlaceholder('Digite o nome do colaborador').fill('Colaborador Cpf Invalido');
    await page.getByPlaceholder(CPF).fill('111.111.111-11');
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByText(/CPF inválido|dígito/i).first()).toBeVisible({ timeout: 5_000 });
    expect(registerCalls).toHaveLength(0);
  });

  test('um CPF curto mostra uma mensagem sobre o CPF', async ({ page }) => {
    // KNOWN DEFECT: the CPF rule reuses the plate's message ("A placa deve ter no mínimo 11 caracteres").
    test.fail();

    const cpf = page.getByPlaceholder(CPF);
    await cpf.fill('1234');
    await cpf.blur();

    await expect(page.getByText(/mínimo 11/)).toBeVisible();
    await expect(page.getByText(/placa/i)).toHaveCount(0);
  });
});
