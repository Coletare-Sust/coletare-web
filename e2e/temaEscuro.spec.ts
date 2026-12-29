import type { Page } from "@playwright/test";
import { withOneCollect } from "./support/collects";
import { lowContrast } from "./support/contrast";
import { API_URL, expect, login, test } from "./support/panel";
import { CITY_SCREENS, expandItems, PEGASUS_SCREENS } from "./support/screens";

const DARK_PAGE = "rgb(0, 46, 53)";
const LIGHT_PAGE = "rgb(249, 247, 249)";

const pageColor = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function chooseTheme(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu da conta" }).click();
  await page.getByRole("menuitemradio", { name }).click();
  await page.keyboard.press("Escape");
}

const startDark = (page: Page) =>
  page.addInitScript(() => localStorage.setItem("coletapp-tema", "dark"));

test("começa no claro, e a escolha vale depois de recarregar e de sair", async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  expect(await pageColor(page)).toBe(LIGHT_PAGE);

  await chooseTheme(page, "Escuro");
  expect(await pageColor(page)).toBe(DARK_PAGE);
  await page.reload();
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole("button", { name: "Menu da conta" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /confirmar|sair|sim/i })
    .click();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await chooseTheme(page, "Claro");
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
});

test("igual ao sistema acompanha o aparelho", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await chooseTheme(page, "Igual ao sistema");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);
});

test("a tela já nasce escura, sem piscar branco", async ({ page }) => {
  await startDark(page);
  await page.addInitScript(() => {
    const seen = window as unknown as { firstPaintIsDark?: boolean };
    new MutationObserver(() => {
      // O primeiro elemento visível entra na página depois do script do tema.
      if (seen.firstPaintIsDark === undefined && document.querySelector("main"))
        seen.firstPaintIsDark =
          document.documentElement.classList.contains("dark");
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect(page.getByLabel("E-mail")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { firstPaintIsDark: boolean }).firstPaintIsDark
    )
  ).toBe(true);
});

test("o login é igual nos dois temas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const colors = async () => {
    await page.goto("/");
    await expect(page.getByLabel("E-mail")).toBeVisible();
    return page.evaluate(() =>
      Array.from(document.querySelectorAll("main, main *")).map((el) => {
        const { color, backgroundColor, borderColor } = getComputedStyle(el);
        return [el.tagName, color, backgroundColor, borderColor].join(" ");
      })
    );
  };
  const light = await colors();
  await startDark(page);
  expect(await colors()).toEqual(light);
});

test("mapa, gráfico e notificação acompanham o tema", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await chooseTheme(page, "Escuro");

  await expect(page.locator("main canvas").first()).toBeVisible();
  const legend = page
    .getByText("Custo entrega aterro", { exact: true })
    .locator("xpath=preceding-sibling::span");
  await expect(legend).toHaveCSS("background-color", "rgb(196, 231, 232)");

  await page.route(`${API_URL}/warning/**`, (route) =>
    route.request().method() === "DELETE" ? route.abort() : route.fallback()
  );
  await page.goto("/avisos");
  await page.getByRole("button", { name: "Remover" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /confirmar|excluir|remover|sim/i })
    .last()
    .click();
  await expect(page.locator("[data-sonner-toast]").first()).toHaveCSS(
    "background-color",
    "rgb(0, 74, 85)"
  );
});

for (const { email, screens } of [
  { email: "piloto@e2e.test", screens: CITY_SCREENS },
  { email: "pegasus@e2e.test", screens: PEGASUS_SCREENS }
]) {
  test(`${email}: todo texto é legível no escuro`, async ({ page }) => {
    test.setTimeout(300_000);
    await startDark(page);
    await login(page, email);
    await expect(page).toHaveURL(/\/dashboard/);
    const routes = await page.request.get(`${API_URL}/route/piloto/city`);
    const [route] = await routes.json();
    await withOneCollect(page, "piloto");

    const problems: string[] = [];
    for (const width of [390, 1366])
      for (const screen of screens) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(screen.replace("ROTA", route.id));
        await expect(page.locator("main").first()).toContainText(/\S/);
        await page.waitForLoadState("networkidle");
        await expandItems(page);
        await page.waitForTimeout(400);
        for (const problem of await lowContrast(page))
          problems.push(`${screen} em ${width}px: ${problem}`);
      }
    expect(problems).toEqual([]);
  });
}

test("menus, listas e modais são legíveis no escuro", async ({ page }) => {
  test.setTimeout(120_000);
  await startDark(page);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);

  const openers: [string, string][] = [
    ["/dashboard?city=piloto", "Menu da conta"],
    ["/dashboard/inserir-dados?city=piloto", "Selecione uma data"],
    ["/avisos", "Remover"],
    ["/integracoes", "Nova integração"],
    ["/equipe", "Convidar pessoa"]
  ];
  const problems: string[] = [];
  const measure = async (where: string) => {
    await page.waitForTimeout(500);
    for (const problem of await lowContrast(page))
      problems.push(`${where}: ${problem}`);
  };
  for (const [screen, name] of openers) {
    await page.goto(screen);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name }).first().click();
    await measure(name);
  }
  await page.goto("/ecopontos");
  await page.getByRole("combobox").first().click();
  await measure("lista de tipos");
  expect(problems).toEqual([]);
});
