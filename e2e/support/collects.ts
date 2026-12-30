import type { Page } from "@playwright/test";
import { API_URL } from "./panel";

/** Uma coleta encerrada no dia 10 do mês atual, na primeira rota da cidade. */
export async function withOneCollect(page: Page, cityId: string) {
  const day = new Date();
  day.setDate(10);
  day.setHours(12, 0, 0, 0);
  let routeId: string | undefined;
  const collect = async () => {
    routeId ??= (
      await (await page.request.get(`${API_URL}/route/${cityId}/city`)).json()
    )[0].id;
    return {
      id: "coleta-1",
      cityId,
      routeId,
      driverId: "",
      vehicleId: `caminhao-${cityId}`,
      legacy: { vehicleName: `Caminhao ${cityId}`, carPlate: "ABC1D23" },
      realTimePosition: [],
      hasEnded: true,
      metrics: { durationSeconds: 3600, kmRun: 12 },
      environmentalData: { mass: 3, consume: 1, emission: 1 },
      cost: { fuel: 6, landfillDelivery: 100 },
      createdAt: day.toISOString()
    };
  };
  await page.route(
    (url) =>
      url.origin === API_URL &&
      /^\/collect\/(route\/[^/]+(\/page)?|[^/]+\/city)$/.test(url.pathname),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const content = [await collect()];
      const paged = route.request().url().includes("/page?");
      return route.fulfill({
        headers: {
          "Access-Control-Allow-Origin": "http://localhost:3100",
          "Access-Control-Allow-Credentials": "true"
        },
        json: paged
          ? {
              content,
              page: 0,
              size: 10,
              totalElements: 1,
              totalPages: 1,
              last: true
            }
          : content
      });
    }
  );
}
