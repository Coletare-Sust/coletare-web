import type { Page } from "@playwright/test";
import { API_URL, expect, login, menu, test } from "./support/panel";
import { withOneCollect } from "./support/collects";
import { layoutProblems, smallTargets, withLongTexts } from "./support/layout";

const PHONES = [320, 360, 390];
const WIDTHS = [...PHONES, 768, 1024, 1366, 1440];

const CITY_SCREENS = [
  "/dashboard?city=piloto",
  "/dashboard/inserir-dados?city=piloto",
  "/rotas",
  "/rotas/ROTA",
  "/criar-rota",
  "/rotas-andamento",
  "/solicitacoes-retirada",
  "/ecopontos",
  "/ecopontos/criar-ecoponto",
  "/destinos",
  "/destinos/cadastrar",
  "/veiculos-colaboradores",
  "/veiculos",
  "/colaboradores",
  "/cadastrar-veiculo",
  "/cadastrar-colaborador",
  "/avisos",
  "/avisos/cadastrar",
  "/integracoes",
  "/equipe"
];
const PEGASUS_SCREENS = [
  "/dashboard?city=piloto",
  "/dashboard/inserir-dados?city=piloto",
  "/solicitacoes-retirada",
  "/municipios",
  "/municipios/cadastrar",
  "/municipios/cadastrar?id=piloto",
  "/permissoes",
  "/integracoes",
  "/equipe"
];

async function setSidebar(page: Page, open: boolean) {
  const toggle = page.getByRole("button", {
    name: open ? "Expandir menu" : "Recolher menu"
  });
  if (await toggle.isVisible()) await toggle.click();
}

async function expandItems(page: Page) {
  const collapsed = page.locator("main h3 > button[aria-expanded=false]");
  for (let left = await collapsed.count(); left > 0; left--) {
    await collapsed.first().click();
    // Rotas e chaves abrem uma por vez: a anterior fecha.
    await page.waitForTimeout(250);
  }
}

/** Mede a tela aberta em todas as larguras, com o menu lateral aberto e fechado. */
async function measure(page: Page, name: string, widths = WIDTHS) {
  const problems: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 760 : 900 });
    for (const sidebarOpen of width >= 1024 ? [false, true] : [false]) {
      if (width >= 1024) await setSidebar(page, sidebarOpen);
      await page.waitForTimeout(400);
      const where = `${name} em ${width}px${
        sidebarOpen ? ", menu aberto" : ""
      }`;
      for (const problem of await layoutProblems(page))
        problems.push(`${where}: ${problem}`);
      if (PHONES.includes(width))
        for (const target of await smallTargets(page))
          problems.push(`${where}: toque pequeno ${target}`);
    }
  }
  return problems;
}

for (const { email, screens } of [
  { email: "piloto@e2e.test", screens: CITY_SCREENS },
  { email: "pegasus@e2e.test", screens: PEGASUS_SCREENS }
]) {
  test(`${email}: nada estoura nem é cortado de 320 a 1440 px`, async ({
    page
  }) => {
    test.setTimeout(600_000);
    await login(page, email);
    await expect(page).toHaveURL(/\/dashboard/);
    const routes = await page.request.get(`${API_URL}/route/piloto/city`);
    const [route] = await routes.json();
    await withOneCollect(page, "piloto");
    await withLongTexts(page);

    const problems: string[] = [];
    for (const screen of screens) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(screen.replace("ROTA", route.id));
      await expect(page.locator("main").first()).toContainText(/\S/);
      await page.waitForLoadState("networkidle");
      await expandItems(page);
      problems.push(...(await measure(page, screen)));
    }
    expect(problems).toEqual([]);
  });
}

test("login e senha cabem no celular", async ({ page }) => {
  for (const screen of ["/", "/reset-password?token=x"]) {
    await page.goto(screen);
    await page.waitForTimeout(2500);
    expect(await measure(page, screen, PHONES)).toEqual([]);
  }
});

test("modais, calendário e menu cabem no celular", async ({ page }) => {
  test.setTimeout(180_000);
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await withLongTexts(page);
  await page.setViewportSize({ width: 320, height: 640 });

  const openers: [string, string, (page: Page) => Promise<void>][] = [
    [
      "calendário",
      "/dashboard/inserir-dados?city=piloto",
      (p) => p.getByRole("button", { name: "Selecione uma data" }).click()
    ],
    [
      "período",
      "/avisos",
      (p) => p.getByRole("button", { name: "Selecione um periodo" }).click()
    ],
    [
      "excluir aviso",
      "/avisos",
      (p) => p.getByRole("button", { name: "Remover" }).first().click()
    ],
    [
      "nova integração",
      "/integracoes",
      (p) => p.getByRole("button", { name: "Nova integração" }).click()
    ],
    [
      "convite",
      "/equipe",
      (p) => p.getByRole("button", { name: "Convidar pessoa" }).click()
    ],
    [
      "remover pessoa",
      "/equipe",
      (p) =>
        p
          .getByRole("listitem", { name: /^Leitor/ })
          .getByRole("button", { name: "Remover" })
          .click()
    ],
    [
      "menu",
      "/avisos",
      (p) => p.getByRole("button", { name: "Abrir menu" }).click()
    ]
  ];
  const problems: string[] = [];
  for (const [name, screen, open] of openers) {
    await page.goto(screen);
    await page.waitForLoadState("networkidle");
    await open(page);
    await page.waitForTimeout(500);
    problems.push(...(await measure(page, name, [320])));
  }
  expect(problems).toEqual([]);
});

test("cada tela aberta pelo menu começa no topo", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.locator("main canvas")).toHaveCount(3);
  await page.locator("main canvas").last().scrollIntoViewIfNeeded();
  await menu(page).getByRole("link").nth(3).click();
  await expect(page).toHaveURL(/\/ecopontos/);
  const title = page.getByRole("heading", { name: "Ecopontos", exact: true });
  await expect(title).toBeInViewport();
  const top = await page
    .locator("main")
    .first()
    .evaluate((main) => main.getBoundingClientRect().top);
  expect(top).toBe(64);
});
