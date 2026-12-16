// /cadastrar-colaborador when the backend says no: the user must see why, keep what was typed and be able to
// try again. Stubbed answers make each failure deterministic and create nothing; one test uses the real
// backend to prove the duplicate-CPF rule (RegisterEmployeeUseCase: "CPF já cadastrado") is enforced.
// Migrated from test-e2e-specs/colaboradores/register-colaborador-server-validation.spec.ts and the
// collaborator part of test-e2e-specs/validacao-duplicidade/duplicidade.spec.ts. The old "recovery" test
// created a real collaborator; it is stubbed now.

import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { generateCpf, uniqueName } from '../helpers/data';
import { failApi, stubApi } from '../helpers/stub';
import { errorToast, successToast } from '../helpers/ui';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const NAME = 'Digite o nome do colaborador';
const CPF = 'Digite o CPF do colaborador';
const REGISTER = '**/auth/register/employee';

test.describe('Cadastrar colaborador - erros do servidor', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/cadastrar-colaborador');
    await expect(page.getByPlaceholder(NAME)).toBeVisible({ timeout: 30_000 });
  });

  for (const [status, message] of [
    [409, 'CPF já cadastrado'],
    [500, 'Erro interno do servidor'],
  ] as const) {
    test(`resposta ${status} mostra a mensagem do backend, mantém o formulário e permite tentar de novo`, async ({ page }) => {
      const calls = await stubApi(page, REGISTER, { method: 'POST', status, json: { message } });
      const cpf = generateCpf();

      await page.getByPlaceholder(NAME).fill('Colaborador Com Erro');
      await page.getByPlaceholder(CPF).fill(cpf);
      await page.locator('form button[type="submit"]').click();

      await expect(errorToast(page, message)).toBeVisible();
      await expect(page).toHaveURL(/\/cadastrar-colaborador/);
      await expect(page.getByPlaceholder(NAME)).toHaveValue('Colaborador Com Erro');
      await expect(page.getByPlaceholder(CPF)).toHaveValue(cpf);
      await expect(page.locator('form button[type="submit"]')).toBeEnabled();
      expect(calls).toHaveLength(1);
      expect(calls[0].body).toMatchObject({ name: 'Colaborador Com Erro', cpf });
    });
  }

  test('falha de rede mostra um erro e reabilita o botão', async ({ page }) => {
    const calls = await failApi(page, REGISTER, 'POST');

    await page.getByPlaceholder(NAME).fill('Colaborador Sem Rede');
    await page.getByPlaceholder(CPF).fill(generateCpf());
    await page.locator('form button[type="submit"]').click();

    await expect(errorToast(page)).toBeVisible();
    await expect(page.locator('form button[type="submit"]')).toBeEnabled();
    await expect(page).toHaveURL(/\/cadastrar-colaborador/);
    expect(calls.length).toBeGreaterThan(0);
  });

  test('a falha de rede é explicada em português', async ({ page }) => {
    // KNOWN DEFECT: onError shows error.message as is, and a network failure throws the browser's
    // "Failed to fetch". The fallback "Erro ao processar a operação." is never used for it.
    test.fail();

    await failApi(page, REGISTER, 'POST');
    await page.getByPlaceholder(NAME).fill('Colaborador Sem Rede');
    await page.getByPlaceholder(CPF).fill(generateCpf());
    await page.locator('form button[type="submit"]').click();

    await expect(errorToast(page)).toBeVisible();
    // Read once: a retrying toHaveCount(0) would just wait for the toast to auto-close and pass
    expect(await errorToast(page).first().innerText()).not.toMatch(/failed to fetch/i);
  });

  test('depois de corrigir um erro de validação o cadastro é enviado', async ({ page }) => {
    const calls = await stubApi(page, REGISTER, { method: 'POST', status: 201, json: 'ok' });

    await page.getByPlaceholder(NAME).fill('ab');
    await page.getByPlaceholder(CPF).fill(generateCpf());
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText('Deve ter no mínimo 4 caracteres')).toBeVisible();
    expect(calls).toHaveLength(0);

    await page.getByPlaceholder(NAME).fill('Colaborador Corrigido');
    await page.locator('form button[type="submit"]').click();

    await expect(successToast(page, 'Colaborador cadastrado!')).toBeVisible();
    await expect(page).toHaveURL(/\/veiculos-colaboradores/, { timeout: 30_000 });
    expect(calls).toHaveLength(1);
  });
});

test.describe('Cadastrar colaborador - CPF duplicado no backend real', () => {
  const name = uniqueName('Colaborador Cpf Duplicado');
  let cityId: string | undefined;

  test.afterEach(async ({ playwright }) => {
    // Only matters if the backend wrongly accepted the duplicate. ADMIN cannot delete users (403, see
    // delete-colaborator.spec.ts), so the platform admin session cleans up, by exact name.
    if (!process.env.E2E_A_EMAIL || !cityId) return;
    const api = await playwright.request.newContext({ storageState: STORAGE_STATE.platformAdmin });
    try {
      const employees = (await (await api.get(`${API_URL}/user/${cityId}/city/employees`)).json()) as Array<{ id: string; name: string }>;
      for (const employee of employees.filter((e) => e.name === name)) {
        await api.delete(`${API_URL}/user/${employee.id}`);
      }
    } catch {
      // best effort: never hide the test result
    } finally {
      await api.dispose();
    }
  });

  test('um CPF que já pertence a outro colaborador é recusado e o cadastro não é concluído', async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    const employees =(await (await page.request.get(`${API_URL}/user/${cityId}/city/employees`)).json()) as Array<{ cpf?: string | null }>;
    const existingCpf = employees.map((e) => (e.cpf ?? '').replace(/\D/g, '')).find((cpf) => cpf.length === 11);
    test.skip(!existingCpf, 'This city has no collaborator with a CPF to duplicate');

    await page.goto('/cadastrar-colaborador');
    await page.getByPlaceholder(NAME).fill(name);
    await page.getByPlaceholder(CPF).fill(existingCpf!);
    const response = page.waitForResponse((r) => r.url().includes('/auth/register/employee') && r.request().method() === 'POST');
    await page.locator('form button[type="submit"]').click();

    expect((await response).ok(), 'the backend accepted a duplicate CPF').toBe(false);
    await expect(errorToast(page)).toBeVisible();
    await expect(page).toHaveURL(/\/cadastrar-colaborador/);
    await expect(successToast(page, 'Colaborador cadastrado!')).toHaveCount(0);
  });
});
