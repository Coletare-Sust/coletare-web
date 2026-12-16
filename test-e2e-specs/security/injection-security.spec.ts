// Injection through free-text fields.
//  - Input: the collaborator name (src/common/validation/name.ts) must refuse markup and SQL meta-characters,
//    so nothing is sent to the backend.
//  - Output: text that came from the backend (an aviso title written by any admin) must be shown as text,
//    never interpreted as HTML (stored XSS).
// POST /auth/register/employee is stubbed, so no collaborator is ever created here.
// Migrated from test-e2e-specs/security/injection-security.spec.ts (+ the stored XSS check, new).

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { generateCpf } from '../helpers/data';
import { stubApi } from '../helpers/stub';
import { collectDialogs } from '../helpers/ui';

const SPECIAL_CHARS = 'Não utilize caracteres especiais';

test.describe('Segurança contra injeção - nome do colaborador', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/cadastrar-colaborador');
    await expect(page.getByPlaceholder('Digite o nome do colaborador')).toBeVisible({ timeout: 30_000 });
  });

  for (const [kind, payload] of [
    ['XSS', '<script>alert(1)</script>'],
    ['SQL injection', "Robert'); DROP TABLE users;--"],
  ] as const) {
    test(`payload de ${kind} no nome é recusado e o cadastro não é enviado`, async ({ page }) => {
      const dialogs = collectDialogs(page);
      const registerCalls = await stubApi(page, '**/auth/register/employee', { method: 'POST', status: 201 });

      await page.getByPlaceholder('Digite o nome do colaborador').fill(payload);
      await page.getByPlaceholder('Digite o CPF do colaborador').fill(generateCpf());
      await page.locator('form button[type="submit"]').click();

      await expect(page.getByText(SPECIAL_CHARS)).toBeVisible();
      await expect(page).toHaveURL(/\/cadastrar-colaborador/);
      expect(registerCalls).toHaveLength(0);
      expect(dialogs).toEqual([]);
    });
  }

  test('os caracteres [ \\ ] ^ _ e crase são recusados no nome', async ({ page }) => {
    // KNOWN DEFECT: the name regex is /^[A-zÀ-ú-\s]+$/. The class `A-z` runs from "A" (65) to "z" (122) in
    // ASCII, so it also accepts [ \ ] ^ _ and the backtick. It should be `A-Za-z`.
    // test.fail(): this asserts the safe behaviour and fails today on purpose. When the regex is fixed the
    // test "passes unexpectedly"; then remove this line.
    test.fail();

    const registerCalls = await stubApi(page, '**/auth/register/employee', { method: 'POST', status: 201 });

    await page.getByPlaceholder('Digite o nome do colaborador').fill('Nome_Com[Injecao]^');
    await page.getByPlaceholder('Digite o CPF do colaborador').fill(generateCpf());
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByText(SPECIAL_CHARS)).toBeVisible({ timeout: 5_000 });
    expect(registerCalls).toHaveLength(0);
  });
});

test.describe('Segurança contra XSS armazenado - lista de avisos', () => {
  test('título e descrição com HTML vindos do backend aparecem como texto e não são executados', async ({ page }) => {
    await ensureLoggedIn(page);
    const cityId = await getCityId(page);
    const dialogs = collectDialogs(page);

    const title = '<img src=x onerror=alert("xss-titulo")>';
    const description = '<script>alert("xss-descricao")</script>';
    await stubApi(page, new RegExp(`/warning/${cityId}/city/page\\?`), {
      method: 'GET',
      json: {
        content: [{ id: 'xss-1', cityId, title, description, image: null, createdAt: '2026-03-10T12:00:00.000Z' }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        last: true,
      },
    });
    // The list is cached in localStorage (persisted React Query): start clean so the stub is what renders
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto('/avisos');

    // Rendered literally, as text...
    await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(description, { exact: true })).toBeVisible();
    // ...and no element was created from it
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });
});
