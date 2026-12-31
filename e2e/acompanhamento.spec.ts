import type { Page } from "@playwright/test";
import { TRUCKS, withLiveTrucks } from "./support/liveTrucks";
import { expect, login, test } from "./support/panel";

const [compactor, dumpster] = TRUCKS;

const onMap = (page: Page) =>
  page.locator(".app-map").getByRole("button", { name: /^Acompanhar/ });
const everyTruck = (page: Page) =>
  page.getByRole("button", { name: "Todos os caminhões" });

async function openLiveMap(page: Page) {
  const live = await withLiveTrucks(page, TRUCKS);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/rotas-andamento");
  await expect(page.getByText("2 veiculos ativos")).toBeVisible();
  return live;
}

test("abre com todos os caminhões, com nome e placa", async ({ page }) => {
  await openLiveMap(page);
  await expect(everyTruck(page)).toHaveAttribute("aria-pressed", "true");
  await expect(onMap(page)).toHaveCount(2);
  for (const truck of TRUCKS)
    await expect(page.locator(".app-map")).toContainText(truck.carPlate);
});

test("escolher na lista ou no mapa mostra só aquele caminhão", async ({
  page
}) => {
  await openLiveMap(page);
  const listed = (name: string) =>
    page.locator("aside").getByRole("button", { name });

  await onMap(page).filter({ hasText: dumpster.carPlate }).click();
  await expect(onMap(page)).toHaveCount(1);
  await expect(onMap(page)).toHaveAccessibleName(
    `Acompanhar ${dumpster.vehicleName}`
  );
  await expect(listed(dumpster.vehicleName)).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await everyTruck(page).click();
  await expect(onMap(page)).toHaveCount(2);

  await listed(compactor.vehicleName).click();
  await expect(onMap(page)).toHaveCount(1);
  await expect(onMap(page)).toHaveAccessibleName(
    `Acompanhar ${compactor.vehicleName}`
  );
});

test("quando a coleta acompanhada termina, volta para todos", async ({
  page
}) => {
  const live = await openLiveMap(page);
  await onMap(page).filter({ hasText: dumpster.carPlate }).click();
  await expect(onMap(page)).toHaveCount(1);

  live.finish(dumpster);
  await expect(page.getByText("1 veiculos ativos")).toBeVisible();
  await expect(everyTruck(page)).toHaveAttribute("aria-pressed", "true");
  await expect(onMap(page)).toHaveAccessibleName(
    `Acompanhar ${compactor.vehicleName}`
  );
});
