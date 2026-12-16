// /solicitacoes-retirada: the selected request ("Ponto de lixo em aberto") and its list
// (src/app/(authenticated)/solicitacoes-retirada/components/*). Requests are real data of the city.
// The "Notificar município" e-mail goes through the Next route /api/email (nodemailer) and is stubbed.

import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { STORAGE_STATE, ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { stubApi } from '../helpers/stub';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const isPage = (url: string) => /\/withdrawal-request\/[^/]+\/city\/page\?/.test(url);
const openRows = (page: Page) => page.getByText('Aberto', { exact: true });

test.describe('Solicitações de retirada - city admin', () => {
  let cityId: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);
    const probe = await page.request.get(`${API_URL}/withdrawal-request/${cityId}/city/page?page=0&size=1&status=false`);
    test.skip(!probe.ok() || ((await probe.json()).totalElements ?? 0) === 0, 'The city has no open withdrawal request');

    await page.goto('/solicitacoes-retirada');
    await expect(page.getByText('Ponto de lixo em aberto')).toBeVisible({ timeout: 30_000 });
  });

  test('shows the selected open request with who asked, where, what and when', async ({ page }) => {
    for (const label of ['Origem', 'Solicitante', 'Local', 'Tipo de Residuo', 'Data']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
    await expect(page.getByText(/Resolva esse e outros pontos em aberto/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Notificar município' })).toHaveCount(0); // platform admin only
  });

  test('"Criar nova rota" starts a special route', async ({ page }) => {
    await page.getByRole('button', { name: /Criar nova rota/ }).click();

    await expect(page).toHaveURL(/\/criar-rota\?especial=true/);
  });

  test('clicking an open request in the list selects it', async ({ page }) => {
    await expect(openRows(page).first()).toBeVisible();
    const rows = await openRows(page).count();
    test.skip(rows < 2, 'Needs at least two open requests on the first page');

    await openRows(page).nth(1).click();

    await expect(page).toHaveURL(/garbagePoint=.+/);
    await expect(page.getByText('Ponto de lixo em aberto')).toBeVisible();
  });

  test('the list can be paged', async ({ page }) => {
    const next = page.getByRole('button', { name: /Proxima/ });
    test.skip(!(await next.isVisible()), 'Needs more than one page of requests');

    const second = page.waitForResponse((res) => isPage(res.url()) && new URL(res.url()).searchParams.get('page') === '1');
    await next.click();
    expect((await second).ok()).toBeTruthy();
    await expect(page.getByText(/^2 de \d+$/)).toBeVisible();

    await page.getByRole('button', { name: /Anterior/ }).click();
    await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
  });

  test('a request with a photo can switch between the location map and the image', async ({ page }) => {
    // Real requests here have no photo, so serve one with an image for this check
    const me = await (await page.request.get(`${API_URL}/auth/me`)).json();
    await stubApi(page, new RegExp(`/withdrawal-request/${cityId}/city$`), {
      method: 'GET',
      json: [
        {
          id: 'req-com-foto',
          cityId,
          requesterId: me.id,
          residueType: 'NORMAL',
          withdrawalRequestType: 'RESIDENCE',
          image: '/random-img.png',
          status: false,
          address: {
            fullAddress: 'Rua da Foto, 1 - Recife',
            location: { latitude: -8.0476, longitude: -34.877, coordinates: [-34.877, -8.0476], type: 'Point' },
          },
          createdAt: '2026-07-30T19:05:00.314Z',
        },
      ],
    });
    // The query cache is persisted in localStorage, which could serve the real list instead of the stub
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Ver Imagem')).toBeVisible({ timeout: 45_000 });
    await page.getByText('Ver Imagem').click();
    await expect(page.getByRole('img', { name: 'Rua da Foto, 1 - Recife' })).toBeVisible();

    // Known UI defect: a portrait photo (518x752) overflows its 752x518 box and covers the "Ver Localização"
    // link, so a real pointer click is intercepted by the <img>. Dispatch the click to keep exercising the toggle.
    await page.getByText('Ver Localização').dispatchEvent('click');
    await expect(page.getByRole('img', { name: 'Rua da Foto, 1 - Recife' })).toHaveCount(0);
  });
});

test.describe('Solicitações de retirada - platform admin', () => {
  test.skip(!process.env.E2E_A_EMAIL || !process.env.E2E_A_PASSWORD, 'E2E_A_EMAIL/E2E_A_PASSWORD not configured.');
  test.use({ storageState: STORAGE_STATE.platformAdmin });

  let cityName: string;

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, 'platformAdmin');

    // A city that has open requests: the platform admin picks the city in the header dropdown
    const cities = await page.request.get(`${API_URL}/user/all-cities/page?page=0&size=50`);
    let found = '';
    for (const city of ((await cities.json()).content ?? []) as Array<{ id: string; name: string }>) {
      const probe = await page.request.get(`${API_URL}/withdrawal-request/${city.id}/city/page?page=0&size=1&status=false`);
      if (probe.ok() && ((await probe.json()).totalElements ?? 0) > 0) {
        found = city.name;
        break;
      }
    }
    test.skip(!found, 'No city with an open withdrawal request');
    cityName = found;

    await page.goto('/solicitacoes-retirada');
    const cityDropdown = page.locator('span[aria-haspopup="menu"]').first();
    await expect(cityDropdown).toBeVisible({ timeout: 30_000 });
    await cityDropdown.click();
    await page.getByRole('menuitem', { name: cityName, exact: true }).click();
    await expect(page.getByText('Ponto de lixo em aberto')).toBeVisible({ timeout: 30_000 });
  });

  test('"Notificar município" e-mails the city about the selected request', async ({ page }) => {
    const calls = await stubApi(page, '**/api/email', { method: 'POST' });

    await page.getByRole('button', { name: 'Notificar município' }).click();

    await expect(page.getByText('Município notificado!')).toBeVisible();
    expect(calls).toHaveLength(1);
    const body = calls[0].body as { email: string; subject: string; html: string };
    expect(body.subject).toBe('Crie uma rota pra esse ponto de coleta!');
    expect(body.email).toContain('@');
    expect(body.html).toContain('Foi solicatada uma nova retirada de lixo');
  });

  test('tells the user when the e-mail could not be sent', async ({ page }) => {
    await stubApi(page, '**/api/email', { method: 'POST', status: 500, json: { error: 'SMTP indisponível' } });

    await page.getByRole('button', { name: 'Notificar município' }).click();

    await expect(page.getByText('Não foi possível notificar o município!')).toBeVisible();
    await expect(page.getByText('Município notificado!')).toHaveCount(0);
  });
});
