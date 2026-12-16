import { expect, Page } from '@playwright/test';

/**
 * Route fixtures that go straight to the backend API (using the session cookie already loaded
 * in the page's context), so specs do not depend on routes that happen to exist in a given
 * database, and can clean up what they create.
 */

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// Two Recife points + their (stub) encoded polyline: enough for the backend to accept the route.
const POINTS = [
  { latitude: -8.0704736, longitude: -34.882616 },
  { latitude: -8.0612543, longitude: -34.8811166 },
];

/** The cityId the app uses is the logged in admin's own id (GET /auth/me). */
export async function getCityId(page: Page): Promise<string> {
  const res = await page.request.get(`${API_URL}/auth/me`);
  expect(res.ok(), 'GET /auth/me should succeed').toBeTruthy();
  return (await res.json()).id as string;
}

export async function createRouteViaApi(
  page: Page,
  cityId: string,
  name: string,
  options: { period?: 'MORNING' | 'AFTERNOON' | 'NIGHT'; days?: string[]; residueType?: string } = {},
) {
  const { period = 'MORNING', days = ['MONDAY'], residueType = 'NORMAL' } = options;
  const res = await page.request.post(`${API_URL}/route/${cityId}/city`, {
    data: {
      name,
      period,
      days,
      isSpecial: false,
      residueType,
      polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
      polylinePoints: POINTS.map((p) => ({ lat: p.latitude, lng: p.longitude })),
      waypoints: POINTS.map((p) => ({ checked: false, location: p })),
    },
  });
  expect(res.ok(), `POST /route/${cityId}/city returned ${res.status()}`).toBeTruthy();
}

/** Best-effort cleanup: removes every route of the city whose name starts with `namePrefix`. */
export async function deleteRoutesByNamePrefix(page: Page, cityId: string, namePrefix: string) {
  try {
    const list = await page.request.get(`${API_URL}/route/${cityId}/city`);
    if (!list.ok()) return;
    const routes = (await list.json()) as Array<{ id: string; name: string }>;
    await Promise.all(
      routes
        .filter((route) => route.name.startsWith(namePrefix))
        .map((route) => page.request.delete(`${API_URL}/route/${route.id}`)),
    );
  } catch {
    // never fail a test because of cleanup
  }
}

/**
 * Opens /rotas, filters by the exact route name and expands that route's accordion (the "Editar rota" /
 * "Excluir rota" buttons are then visible for a city admin). The list re-renders when the filtered page
 * arrives, so a click that lands earlier hits an accordion that is about to be replaced: wait for the
 * response, and retry the expand until its content is actually there.
 */
export async function openRouteInList(page: Page, cityId: string, routeName: string) {
  await page.goto(`/rotas?city=${cityId}`);

  const filtered = page.waitForResponse(
    (res) =>
      res.url().includes(`/route/${cityId}/city/page?`) && new URL(res.url()).searchParams.get('name') === routeName,
  );
  await page.getByPlaceholder('Digite o nome da rota').fill(routeName);
  await filtered;

  const trigger = page.getByRole('button', { name: new RegExp(routeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first();
  const editButton = page.getByRole('button', { name: 'Editar rota' });
  await expect(async () => {
    if (!(await editButton.isVisible())) await trigger.click();
    await expect(editButton).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}
