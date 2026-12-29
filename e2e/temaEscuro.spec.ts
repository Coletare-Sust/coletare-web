import type { Page } from "@playwright/test";
import { withOneCollect } from "./support/collects";
import { TRUCKS, withLiveTrucks } from "./support/liveTrucks";
import { lowContrast } from "./support/contrast";
import { API_URL, expect, login, test } from "./support/panel";
import {
  CITY_SCREENS,
  expandItems,
  PEGASUS_SCREENS,
  screenOpener
} from "./support/screens";

const DARK_PAGE = "rgb(0, 38, 43)";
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

test("o seletor desliza até a opção e anda com as setas do teclado", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole("button", { name: "Menu da conta" }).click();
  const thumb = page.locator("[data-theme-thumb]");
  await expect(thumb).toBeVisible();
  await page.waitForTimeout(400);
  // Posições, em px, a cada quadro depois do clique em "Escuro".
  const steps = await thumb.evaluate(async (el) => {
    const x = () => new DOMMatrix(getComputedStyle(el).transform).m41;
    const seen = [x()];
    document
      .querySelector<HTMLElement>("[role=menuitemradio][aria-label=Escuro]")!
      .click();
    const end = performance.now() + 600;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      seen.push(x());
    }
    return seen;
  });
  expect(steps[0]).toBe(0);
  expect(steps.at(-1)).toBe(44);
  expect(steps.filter((x) => x > 1 && x < 43).length).toBeGreaterThan(2);
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole("menuitemradio", { name: "Escuro" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("menuitemradio", { name: "Claro" })
  ).toHaveAttribute("aria-checked", "true");
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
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

/** Quantos pontos do gráfico têm exatamente esta cor. */
const pixelsOf = (page: Page, color: [number, number, number]) =>
  page
    .locator("main canvas")
    .first()
    .evaluate((canvas: HTMLCanvasElement, [r, g, b]) => {
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      let found = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === r && data[i + 1] === g && data[i + 2] === b) found++;
      return found;
    }, color);

test("o gráfico acompanha o tema", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect.poll(() => pixelsOf(page, [0, 74, 85])).toBeGreaterThan(50);

  await chooseTheme(page, "Escuro");
  await expect.poll(() => pixelsOf(page, [250, 247, 250])).toBeGreaterThan(50);
  await expect.poll(() => pixelsOf(page, [0, 74, 85])).toBe(0);
  await expect(
    page
      .getByText("Custo entrega aterro", { exact: true })
      .locator("xpath=preceding-sibling::span")
  ).toHaveCSS("background-color", "rgb(196, 231, 232)");
});

test("o mapa acompanha o tema", async ({ page }) => {
  const lastMap = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            createdMaps?: { colorScheme: string; backgroundColor?: string }[];
          }
        ).createdMaps?.at(-1)
    );
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/rotas-andamento");
  await expect.poll(lastMap).toMatchObject({
    colorScheme: "LIGHT",
    backgroundColor: "#dbe9ed"
  });
  await chooseTheme(page, "Escuro");
  await expect.poll(lastMap).toMatchObject({
    colorScheme: "DARK",
    backgroundColor: "#00262B"
  });
});

test("a notificação de erro é legível no escuro", async ({ page }) => {
  await startDark(page);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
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
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toHaveCSS("background-color", "rgb(0, 74, 85)");
  await expect(toast.locator("[data-icon] svg")).toHaveCSS(
    "color",
    "rgb(255, 180, 166)"
  );
  await page.waitForTimeout(500);
  expect(await lowContrast(page)).toEqual([]);
});

test("o claro mantém as cores de antes do modo escuro", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/ecopontos");
  const css = async (
    locator: ReturnType<Page["locator"]>,
    expected: Record<string, string>
  ) => {
    for (const [property, value] of Object.entries(expected))
      await expect(locator).toHaveCSS(property, value);
  };
  await css(page.getByRole("heading", { name: "Ecopontos", exact: true }), {
    color: "rgb(0, 74, 85)"
  });
  await css(page.getByRole("button", { name: "Criar novo ecoponto" }), {
    color: "rgb(250, 247, 250)",
    "background-color": "rgb(0, 74, 85)"
  });
  await css(page.getByPlaceholder("Buscar por nome"), {
    color: "rgb(0, 74, 85)",
    "background-color": "rgb(250, 247, 250)",
    "border-top-color": "rgb(49, 108, 117)"
  });
  await css(page.getByRole("combobox").first(), {
    "background-color": "rgb(232, 241, 241)"
  });
  await css(page.locator("main h3 > button").first(), {
    color: "rgb(35, 43, 34)",
    "background-color": "rgb(250, 247, 250)",
    "border-top-color": "rgb(147, 177, 181)"
  });
  await css(page.getByRole("button", { name: "Menu da conta" }), {
    "background-color": "rgba(0, 0, 0, 0)"
  });
});

test("a lista de veículos ao vivo é legível no escuro", async ({ page }) => {
  test.setTimeout(120_000);
  await startDark(page);
  await withLiveTrucks(page, TRUCKS);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/rotas-andamento");
  await expect(page.getByText("2 veiculos ativos")).toBeVisible();
  await page
    .getByRole("button", { name: /Caçamba/ })
    .last()
    .click();
  // Sem mensagem há 30 s, a lista avisa que o veículo está sem sinal.
  await expect(page.getByText(/Sem sinal há/).first()).toBeVisible({
    timeout: 45_000
  });
  expect(await lowContrast(page)).toEqual([]);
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
    await withOneCollect(page, "piloto");
    const open = await screenOpener(page);

    const problems: string[] = [];
    for (const width of [390, 1366])
      for (const screen of screens) {
        await page.setViewportSize({ width, height: 900 });
        await open(screen);
        expect(await pageColor(page)).toBe(DARK_PAGE);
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
  await page.getByRole("button", { name: "Expandir menu" }).click();
  await measure("menu lateral aberto");
  await page.getByRole("combobox").first().click();
  await measure("lista de tipos");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ecopontos");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await measure("menu do celular");
  expect(problems).toEqual([]);
});
