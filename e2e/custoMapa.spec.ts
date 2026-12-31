import type { Page } from "@playwright/test";
import { TRUCKS, withLiveTrucks } from "./support/liveTrucks";
import { API_URL, expect, login, menu, test } from "./support/panel";

/** O Google cobra por mapa criado, por endereço buscado e por rota calculada. */
const spent = (page: Page) =>
  page.evaluate(() => {
    const seen = window as unknown as {
      createdMaps?: unknown[];
      paidGoogleCalls?: string[];
    };
    return {
      maps: seen.createdMaps?.length ?? 0,
      calls: seen.paidGoogleCalls?.length ?? 0
    };
  });

test("abrir itens e trocar de tela reaproveita o mapa", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const map = page.locator(".app-map");

  for (const screen of ["/rotas", "/ecopontos", "/rotas"]) {
    await menu(page).locator(`a[href="${screen}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${screen}(\\?|$)`));
    const item = page.locator("main h3 > button").first();
    for (let i = 0; i < 2; i++) {
      await item.click();
      await expect(map).toHaveCount(1);
      await item.click();
      await expect(map).toHaveCount(0);
    }
  }
  expect(await spent(page)).toEqual({ maps: 1, calls: 0 });
});

test("acompanhar caminhões não usa serviço cobrado", async ({ page }) => {
  await withLiveTrucks(page, TRUCKS);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/rotas-andamento");
  await expect(page.getByText("2 veiculos ativos")).toBeVisible();
  for (const name of [/Caçamba/, "Todos os caminhões"])
    await page.locator("aside").getByRole("button", { name }).click();
  expect(await spent(page)).toEqual({ maps: 1, calls: 0 });
});

test("a rota só é calculada no clique, uma vez", async ({ page }) => {
  let calculated = 0;
  await page.route(`${API_URL}/route/calculate-polyline`, (route) => {
    if (route.request().method() === "POST") calculated++;
    return route.fulfill({
      headers: {
        "Access-Control-Allow-Origin": "http://localhost:3100",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "content-type"
      },
      json: {
        polyline: "",
        polylinePoints: [
          { lat: -8.05, lng: -34.9 },
          { lat: -8.06, lng: -34.91 }
        ]
      }
    });
  });
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const routes = await page.request.get(`${API_URL}/route/piloto/city`);
  const [{ id, waypoints }] = await routes.json();
  await page.goto(`/criar-rota?isEdit=true&routeId=${id}`);
  await expect(page.getByLabel(/^Endereço/).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(calculated).toBe(0);

  await page.getByRole("button", { name: /Calcular/ }).click();
  await expect.poll(() => calculated).toBe(1);
  // Tempo para um efeito em cadeia, como o que já gerou cobrança, repetir o cálculo.
  await page.waitForTimeout(2000);
  expect(calculated).toBe(1);
  expect((await spent(page)).calls).toBeLessThanOrEqual(waypoints.length);
});
