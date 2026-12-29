import type { Page } from "@playwright/test";
import { expect, login, menu, openMenu, PASSWORD, test } from "./support/panel";

const AQUA = "rgb(0, 173, 180)";
const RED = "rgb(237, 48, 48)";
const WHITE = "rgb(255, 255, 255)";

const notification = (page: Page, text: string) =>
  page
    .getByRole("region", { name: /Notificações/ })
    .getByRole("listitem")
    .filter({ hasText: text });

test("sucesso aparece em cartão branco sem borda, com ícone aqua", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  const toast = notification(page, "Bem vindo!");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("background-color", WHITE);
  await expect(toast).toHaveCSS("border-top-width", "0px");
  await expect(toast.locator("[data-icon] svg")).toHaveCSS("color", AQUA);
});

test("erro aparece com ícone vermelho e cabe na tela do celular", async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page, "piloto@e2e.test", `${PASSWORD}errada`);
  const toast = notification(page, "Credenciais incorretas");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("border-top-width", "0px");
  await expect(toast.locator("[data-icon] svg")).toHaveCSS("color", RED);
  await page.waitForTimeout(600);
  const box = (await toast.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(8);
  expect(box.x + box.width).toBeLessThanOrEqual(312);
});

test("a barra mostra o tempo que falta e para com o mouse em cima", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  const toast = notification(page, "Bem vindo!");
  const timer = toast.locator(".toast-timer");
  const left = () =>
    timer.evaluate((el) => parseFloat(getComputedStyle(el).backgroundSize));
  await expect(toast).toBeVisible();
  await expect.poll(left).toBeLessThan(90);

  await toast.hover();
  await expect(timer).toHaveCSS("animation-play-state", "paused");
  // A pausa vale a partir do quadro seguinte.
  await page.waitForTimeout(100);
  const paused = await left();
  await page.waitForTimeout(1500);
  expect(await left()).toBe(paused);

  await page.mouse.move(5, 5);
  await expect(timer).toHaveCSS("animation-play-state", "running");
  // A notificação fecha quando a barra acaba, nem antes nem muito depois.
  const start = Date.now();
  const expected = ((await left()) / 100) * 5000;
  await expect(toast).toHaveCount(0);
  expect(Math.abs(Date.now() - start - expected)).toBeLessThan(900);
});

test("fechar a notificação não fecha o modal aberto", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await openMenu(page);
  await menu(page).getByRole("link", { name: "Equipe" }).click();
  await page
    .getByRole("listitem", { name: "Leitor" })
    .getByRole("button", { name: "Remover" })
    .click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();

  const toast = notification(page, "Bem vindo!");
  await toast.getByRole("button", { name: "Fechar notificação" }).click();
  await expect(toast).toHaveCount(0);
  await expect(modal).toBeVisible();
});
