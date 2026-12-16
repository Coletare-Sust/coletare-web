import { expect, Page } from '@playwright/test';

/** Ecopoint fixtures through the API (session cookie already in the page's context), with cleanup. */
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

export async function createEcopontoViaApi(
  page: Page,
  cityId: string,
  name: string,
  residueType = 'NORMAL',
  location = { latitude: -8.0476, longitude: -34.877 },
) {
  const res = await page.request.post(`${API_URL}/ecopoint/${cityId}/city`, {
    data: {
      cityId,
      name,
      residueTypes: [residueType],
      address: { fullAddress: `Endereço de ${name}`, location },
      isActive: true,
    },
  });
  expect(res.ok(), `POST /ecopoint/${cityId}/city returned ${res.status()}`).toBeTruthy();
}

/** Best-effort cleanup of every ecopoint of the city whose name is one of `names`. */
export async function deleteEcopontosByName(page: Page, cityId: string, names: string[]) {
  try {
    const list = await page.request.get(`${API_URL}/ecopoint/${cityId}/city`);
    if (!list.ok()) return;
    const points = (await list.json()) as Array<{ id: string; name: string }>;
    await Promise.all(
      points.filter((p) => names.includes(p.name)).map((p) => page.request.delete(`${API_URL}/ecopoint/${p.id}`)),
    );
  } catch {
    // never fail a test because of cleanup
  }
}

export async function ecopontoExists(page: Page, cityId: string, name: string) {
  const list = await page.request.get(`${API_URL}/ecopoint/${cityId}/city`);
  return ((await list.json()) as Array<{ name: string }>).some((p) => p.name === name);
}
