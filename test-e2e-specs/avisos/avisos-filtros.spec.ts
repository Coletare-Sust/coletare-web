// /avisos (src/app/(authenticated)/avisos/page.tsx): server-side search, period filter, pagination, edit and
// delete failure. The paged warnings endpoint is stubbed (it echoes the filters it receives) so the list is
// deterministic and no real aviso is touched.

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { stubApi, type StubbedCall } from '../helpers/stub';

const warning = (id: string, title: string, cityId: string) => ({
  id,
  cityId,
  title,
  description: `Descrição do ${title}`,
  image: null,
  createdAt: '2026-03-10T12:00:00.000Z',
});

test.describe('Avisos - filtros e paginação', () => {
  let cityId: string;
  let calls: StubbedCall[];

  /** Stubs GET /warning/{city}/city/page: `pages` pages, one aviso each, titled after the search text. */
  async function stubWarnings(page: Page, pages = 1) {
    return stubApi(page, new RegExp(`/warning/${cityId}/city/page\\?`), {
      method: 'GET',
      json: (url: URL) => {
        const pageNo = Number(url.searchParams.get('page') ?? 0);
        const search = url.searchParams.get('search');
        const title = search ? `Aviso sobre ${search}` : `Aviso página ${pageNo + 1}`;
        return {
          content: search === 'sem-resultado' ? [] : [warning(`w-${pageNo}`, title, cityId)],
          page: pageNo,
          size: 10,
          totalElements: pages,
          totalPages: pages,
          last: pageNo === pages - 1,
        };
      },
    });
  }

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
  });

  const open = async (page: Page, pages = 1) => {
    calls = await stubWarnings(page, pages);
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto('/avisos');
    await expect(page.getByRole('heading', { name: /Lista de Avisos/ }).or(page.getByText('Lista de Avisos'))).toBeVisible({ timeout: 30_000 });
  };

  test('search is sent to the server and an empty result shows the empty state', async ({ page }) => {
    await open(page);
    // (heading, not getByText: the description repeats the title)
    await expect(page.getByRole('heading', { name: 'Aviso página 1' })).toBeVisible();

    await page.getByPlaceholder('Buscar aviso').fill('coleta de podas');
    await expect(page.getByRole('heading', { name: 'Aviso sobre coleta de podas' })).toBeVisible();
    expect(calls.some((c) => new URL(c.url).searchParams.get('search') === 'coleta de podas')).toBe(true);

    await page.getByPlaceholder('Buscar aviso').fill('sem-resultado');
    await expect(page.getByText('Nenhum aviso para exibir no momento.')).toBeVisible();
  });

  test('picking a period filters by that day range and shows it on the button', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /Selecione um per[ií]odo/i }).click();

    // Two selectable days of the visible month: a range
    const days = page.locator('button[name="day"]:not([disabled])');
    await days.nth(9).click();
    await days.nth(12).click();

    await expect.poll(() => calls.some((c) => new URL(c.url).searchParams.has('startDate') && new URL(c.url).searchParams.has('endDate'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /\d{2}\/\d{2}\/\d{4} - \d{2}\/\d{2}\/\d{4}/ })).toBeVisible();
  });

  test('the list is paged', async ({ page }) => {
    await open(page, 3);
    await expect(page.getByRole('heading', { name: 'Aviso página 1' })).toBeVisible();
    await expect(page.getByText('1 de 3')).toBeVisible();

    await page.getByRole('button', { name: /Proxima/ }).click();
    await expect(page.getByRole('heading', { name: 'Aviso página 2' })).toBeVisible();
    await expect(page.getByText('2 de 3')).toBeVisible();

    await page.getByRole('button', { name: /Anterior/ }).click();
    await expect(page.getByRole('heading', { name: 'Aviso página 1' })).toBeVisible();
  });

  test('"Editar" opens the edit form of that aviso, filled with its data', async ({ page }) => {
    await open(page);
    // The aviso is fake, so serve it to the edit page too (otherwise the page finds nothing and returns to the list)
    await stubApi(page, /\/warning\/w-0$/, { method: 'GET', json: warning('w-0', 'Aviso página 1', cityId) });
    await page.getByRole('button', { name: 'Editar' }).first().click();

    await expect(page).toHaveURL(/\/avisos\/cadastrar\/w-0$/);
    await expect(page.locator('input[value="Aviso página 1"]')).toBeVisible({ timeout: 30_000 });
  });

  test('tells the user when an aviso could not be removed and keeps it listed', async ({ page }) => {
    await open(page);
    await stubApi(page, /\/warning\/w-0$/, { method: 'DELETE', status: 500, json: { message: 'falhou' } });

    await page.getByRole('button', { name: 'Remover' }).first().click();
    await expect(page.getByText('Excluir aviso')).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    await expect(page.getByText('Não foi possível remover o aviso.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aviso página 1' })).toBeVisible();
  });
});
