import type { Page } from "@playwright/test";
import { API_URL, expect, login, test } from "./support/panel";

const title = (page: Page) =>
  page.getByRole("heading", { name: /nova rota|editar rota/i });

test("o formulário abre no topo e rola até o endereço adicionado", async ({
  page
}) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/criar-rota");
  await expect(page.getByLabel("Endereço 1")).toBeAttached();
  await expect(title(page)).toBeInViewport();

  await page.getByText("Adicionar mais um endereço").click();
  await expect(page.getByLabel("Endereço 2")).toBeInViewport();
  await expect(title(page)).not.toBeInViewport();
});

test("ao editar, o formulário também abre no topo", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const routes = await page.request.get(`${API_URL}/route/piloto/city`);
  const [{ id }] = await routes.json();
  await page.goto(`/criar-rota?isEdit=true&routeId=${id}`);
  await expect(page.getByLabel("Endereço 2")).toBeAttached();
  await expect(title(page)).toBeInViewport();
});
