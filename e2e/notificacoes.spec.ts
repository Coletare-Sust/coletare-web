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

test("sucesso aparece em cartão branco com detalhe aqua", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  const toast = notification(page, "Bem vindo!");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("background-color", WHITE);
  await expect(toast).toHaveCSS("border-top-color", AQUA);
  await expect(toast.locator("svg").last()).toHaveCSS("color", AQUA);
});

test("erro aparece em vermelho e cabe na tela do celular", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page, "piloto@e2e.test", `${PASSWORD}errada`);
  const toast = notification(page, "Credenciais incorretas");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("border-top-color", RED);
  await page.waitForTimeout(600);
  const box = (await toast.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(8);
  expect(box.x + box.width).toBeLessThanOrEqual(312);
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
