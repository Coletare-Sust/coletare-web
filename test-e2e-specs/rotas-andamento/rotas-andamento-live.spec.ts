// /rotas-andamento (src/app/(authenticated)/rotas-andamento/page.tsx): live monitoring of the vehicles that
// are collecting right now. Positions arrive over STOMP/SockJS; the channel is mocked (helpers/liveSocket.ts)
// so the spec can move vehicles around and finish collects on demand. The city and the map are real; a Maps
// quota error skips the test (helpers/maps.ts).

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { getCityId } from '../helpers/routes';
import { mockLiveLocations, type LivePayload } from '../helpers/liveSocket';
import { waitUntilStill, watchGoogleMaps } from '../helpers/maps';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// By default a vehicle is on a route the city does not have, so only its marker is drawn: the tests about the
// list, selection and hover must not depend on the route polyline, which crashes the page (see the fixme test).
const OFF_ROUTE = 'rota-que-nao-existe';

test.describe('Rotas em andamento (live map)', () => {
  let cityId: string;
  let routeId: string | undefined;
  let live: Awaited<ReturnType<typeof mockLiveLocations>>;

  const truck = (n: number, overrides: Partial<LivePayload> = {}): LivePayload => ({
    collectId: `collect-${n}`,
    vehicleId: `vehicle-${n}`,
    vehicleName: `Caminhão ${n}`,
    carPlate: `AAA-000${n}`,
    routeId: OFF_ROUTE,
    latitude: -8.0476 + n * 0.001,
    longitude: -34.877 + n * 0.001,
    ...overrides,
  });


  const activeCount = (page: import('@playwright/test').Page, n: number) =>
    page.getByText(new RegExp(`^${n} ve[ií]culos ativos$`));

  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    cityId = await getCityId(page);

    // A real route of the city: the page draws its polyline and waypoints under the selected vehicle
    const routes = (await (await page.request.get(`${API_URL}/route/${cityId}/city`)).json()) as Array<{ id: string }>;
    routeId = routes[0]?.id;

    live = await mockLiveLocations(page);
    const maps = watchGoogleMaps(page);
    await page.goto('/rotas-andamento');
    await expect(page.getByText('Nenhuma coleta ativa agora.')).toBeVisible({ timeout: 30_000 });
    await maps.mapReadyOrSkip();
  });

  test('starts empty, subscribed to the city topic', async ({ page }) => {
    await expect(activeCount(page, 0)).toBeVisible();
    await expect.poll(() => live.topic(), { timeout: 30_000 }).toBe(`/topic/locations/${cityId}`);
  });

  test('a vehicle that starts collecting appears in the list and is followed on the map', async ({ page }) => {
    await live.push(truck(1, { routePath: [
      { latitude: -8.0476, longitude: -34.877 },
      { latitude: -8.0481, longitude: -34.8775 },
    ] }));

    await expect(activeCount(page, 1)).toBeVisible();
    await expect(page.getByRole('button', { name: /Caminhão 1/ }).first()).toBeVisible();
    await expect(page.getByText('AAA-0001').first()).toBeVisible();
    await expect(page.getByText('Nenhuma coleta ativa agora.')).toHaveCount(0);
    // The first vehicle is selected automatically, so it gets its marker on the map
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 1' })).toBeVisible({ timeout: 30_000 });
  });

  test('further positions move the same vehicle instead of adding another', async ({ page }) => {
    await live.push(truck(1));
    await expect(activeCount(page, 1)).toBeVisible();

    await live.push(truck(1, { latitude: -8.0486, longitude: -34.8786 }));
    await live.push(truck(1, { latitude: -8.0496, longitude: -34.8796 }));

    await expect(activeCount(page, 1)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 1' })).toBeVisible();
  });

  test('several vehicles are listed and the user chooses which one to follow', async ({ page }) => {
    await live.push(truck(1));
    await live.push(truck(2));
    await expect(activeCount(page, 2)).toBeVisible();

    // Only the selected vehicle is drawn on the map; the first one is selected by default
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 1' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 2' })).toHaveCount(0);

    await page.getByRole('button', { name: /Caminhão 2/ }).first().click();
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 2' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 1' })).toHaveCount(0);
  });

  test('hovering the vehicle on the map shows its name and plate, and leaving hides them', async ({ page }) => {
    await live.push(truck(1));
    const marker = page.getByRole('button', { name: 'Acompanhar Caminhão 1' });
    await expect(marker).toBeVisible({ timeout: 30_000 });
    // The map centres on the vehicle it starts following: hover once it stopped moving, like a user would
    await waitUntilStill(marker);

    await marker.hover();
    // Tooltip is a second overlay with the same name/plate texts as the list entry
    await expect(page.getByText('AAA-0001')).toHaveCount(2);

    await page.mouse.move(2, 2); // a real pointer move: React's onMouseLeave does not react to a synthetic event
    await expect(page.getByText('AAA-0001')).toHaveCount(1);
  });

  test('clicking the vehicle on the map keeps following it', async ({ page }) => {
    await live.push(truck(1));
    await live.push(truck(2));
    const marker = page.getByRole('button', { name: 'Acompanhar Caminhão 1' });
    await expect(marker).toBeVisible({ timeout: 30_000 });

    // (the map pans to it, so the marker moves away from the pointer: hover is checked in the test above)
    await marker.click();

    await expect(marker).toBeVisible();
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 2' })).toHaveCount(0);
  });

  test('a finished collect leaves the list, notifies the user once and ignores later positions', async ({ page }) => {
    await live.push(truck(1));
    await live.push(truck(2));
    await expect(activeCount(page, 2)).toBeVisible();

    await live.push(truck(1, { hasEnded: true }));
    await expect(page.getByText('A coleta do veículo Caminhão 1 foi finalizada!')).toBeVisible();
    await expect(activeCount(page, 1)).toBeVisible();
    await expect(page.getByRole('button', { name: /Caminhão 1/ })).toHaveCount(0);

    // A repeated "ended" does not notify again, and a late position does not resurrect the vehicle
    await live.push(truck(1, { hasEnded: 'true' }));
    await live.push(truck(1, { latitude: -8.05, longitude: -34.88 }));
    await expect(activeCount(page, 1)).toBeVisible();
    await expect(page.getByText('A coleta do veículo Caminhão 1 foi finalizada!')).toHaveCount(1);
  });

  test('a status like "finished" also ends the collect', async ({ page }) => {
    await live.push(truck(3));
    await expect(activeCount(page, 1)).toBeVisible();

    await live.push(truck(3, { status: 'FINISHED' }));

    await expect(page.getByText('A coleta do veículo Caminhão 3 foi finalizada!')).toBeVisible();
    await expect(activeCount(page, 0)).toBeVisible();
    await expect(page.getByText('Nenhuma coleta ativa agora.')).toBeVisible();
  });

  test('malformed messages and invalid coordinates are ignored', async ({ page }) => {
    await live.pushRaw('isto não é json');
    await live.pushRaw('null');
    await live.push({ ...truck(4), latitude: 91 }); // out of range
    await live.push({ ...truck(5), latitude: 'abc' as unknown as number }); // not a number
    await live.push({ ...truck(6), latitude: 0, longitude: 0 }); // the "no GPS fix yet" placeholder
    await live.push(truck(1)); // a valid one proves the channel still works afterwards

    await expect(activeCount(page, 1)).toBeVisible();
    for (const n of [4, 5, 6]) {
      await expect(page.getByRole('button', { name: new RegExp(`Caminhão ${n}`) })).toHaveCount(0);
    }
  });

  test('switching the followed vehicle between vehicles on real routes does not crash the page', async ({ page }) => {
    test.fixme(
      true,
      'About half of the runs crash the whole page with "TypeError: Cannot read properties of undefined (reading ' +
        "'setAt')\" inside Polyline.componentDidUpdate -> setPath (@react-google-maps/api 2.19.3, Maps JS 3.67). " +
        'The route path is rebuilt as a new array on every render (rotas-andamento/page.tsx, decodePolyline inside ' +
        'the JSX), so each render calls setPath while the <div key={truck.id}> around it is being swapped. ' +
        'Intermittent, so test.fail() cannot be used. Likely fixes: memoize the path per route, and/or upgrade ' +
        '@react-google-maps/api. Also present on main.',
    );
    test.skip(!routeId, 'The city has no route');
    await live.push(truck(1, { routeId }));
    await live.push(truck(2, { routeId }));
    await expect(page.getByRole('button', { name: 'Acompanhar Caminhão 1' })).toBeVisible({ timeout: 30_000 });

    for (let step = 1; step <= 4; step += 1) {
      const n = step % 2 === 1 ? 2 : 1;
      await page.getByRole('button', { name: new RegExp(`^Caminhão ${n}`) }).first().click();
      await expect(page.getByRole('button', { name: `Acompanhar Caminhão ${n}` })).toBeVisible({ timeout: 15_000 });
      await live.push(truck(n, { routeId, latitude: -8.0476 - step * 0.0005, longitude: -34.877 - step * 0.0005 }));
    }

    await expect(page.getByRole('heading', { name: 'Unhandled Runtime Error' })).toHaveCount(0);
  });

  test('a position with a null latitude is rejected', async ({ page }) => {
    test.fixme(
      true,
      'normalizeRoutePoint (src/utils/coordinates.ts) does Number(null) === 0, so { latitude: null, longitude: -34.87 } ' +
        'is accepted and the vehicle is drawn at latitude 0. It should be rejected like the other invalid values.',
    );
    await live.push({ ...truck(7), latitude: null as unknown as number });
    await live.push(truck(1));

    await expect(activeCount(page, 1)).toBeVisible();
    await expect(page.getByRole('button', { name: /Caminhão 7/ })).toHaveCount(0);
  });
});

test.describe('Rotas em andamento - browser location', () => {
  test.use({ geolocation: { latitude: -8.0476, longitude: -34.877 }, permissions: ['geolocation'] });

  test('centers on the user position when the browser grants geolocation', async ({ page }) => {
    await ensureLoggedIn(page);
    await mockLiveLocations(page);

    await page.goto('/rotas-andamento');

    await expect(page.getByText('Nenhuma coleta ativa agora.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^0 ve[ií]culos ativos$/)).toBeVisible();
  });
});
