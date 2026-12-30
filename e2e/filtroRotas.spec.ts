import type { Page, Route } from "@playwright/test";
import { API_URL, expect, login, test } from "./support/panel";

/** Troca a resposta real da API por uma versão alterada dela. */
async function changeResponse(
  page: Page,
  path: string,
  change: (json: any) => unknown
) {
  await page.route(`${API_URL}${path}`, async (route: Route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    return route.fulfill({ response, json: change(await response.json()) });
  });
}

test("rotas de mesmo nome: a segunda também pode ser escolhida", async ({
  page
}) => {
  await changeResponse(page, "/route/piloto/city", ([route]) => [
    { ...route, id: "centro-1", name: "Rota Centro" },
    { ...route, id: "centro-2", name: "Rota Centro" },
    { ...route, id: "praia", name: "Rota Praia" }
  ]);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/rotas");

  await page.getByRole("combobox").first().click();
  await page.getByPlaceholder("Pesquisar rota ...").fill("centro");
  const options = page.getByRole("option");
  await expect(options).toHaveText(["Rota Centro", "Rota Centro"]);
  await options.nth(1).click();
  await page
    .getByRole("button", { name: "Pesquisar rota", exact: true })
    .click();

  await expect(page).toHaveURL(/value=centro-2/);
});

test("quem só vê métricas abre o dashboard sem pedir rotas nem coletas", async ({
  page
}) => {
  await changeResponse(page, "/auth/me", (me) => ({
    ...me,
    permissions: ["AUTH_ME_READ", "CITY_READ", "METRICS_DASHBOARD_READ"]
  }));
  const requested: string[] = [];
  page.on("request", (request) => {
    const { origin, pathname } = new URL(request.url());
    if (origin === API_URL && /^\/(route|collect)\//.test(pathname))
      requested.push(pathname);
  });

  await login(page, "city_viewer@e2e.test");
  await expect(page.getByText(/Visão Geral/)).toBeVisible();
  await page.waitForLoadState("networkidle");

  expect(requested).toEqual([]);
  await expect(page.getByText("Pesquisar rota ...")).toHaveCount(0);
});
