import type { Page } from "@playwright/test";
import { API_URL, expect, login, menuItems, test } from "./support/panel";

/**
 * CA6.1 e CA6.2: quem já usa o painel continua com as mesmas telas e os mesmos pedidos ao backend.
 * Os snapshots foram gravados antes da equipe da cidade; depois dela, só mudaram o menu da Pegasus
 * (Equipe) e a busca de cidades em /integracoes, que a lista vazia não faz mais. Os do menu
 * foram regravados quando ele passou a ser dividido em grupos.
 */
const CITY_SCREENS = [
  "/dashboard?city=antiga",
  "/rotas",
  "/criar-rota",
  "/rotas-andamento",
  "/solicitacoes-retirada",
  "/ecopontos",
  "/destinos",
  "/veiculos-colaboradores",
  "/veiculos",
  "/colaboradores",
  "/cadastrar-veiculo",
  "/cadastrar-colaborador",
  "/avisos",
  "/avisos/cadastrar",
  "/municipios",
  "/integracoes",
  "/permissoes"
];

const ACCOUNTS = [
  { name: "conta-principal", email: "antiga@e2e.test", screens: CITY_SCREENS },
  {
    name: "pegasus",
    email: "pegasus@e2e.test",
    screens: [
      "/dashboard?city=antiga",
      "/rotas?city=antiga",
      "/solicitacoes-retirada",
      "/ecopontos",
      "/destinos",
      "/veiculos-colaboradores",
      "/avisos",
      "/municipios",
      "/integracoes",
      "/permissoes"
    ]
  }
];

/** Abre os itens recolhidos, onde ficam os botões de editar e excluir. */
async function expandItems(page: Page) {
  const collapsed = page.locator("main h3 > button[aria-expanded=false]");
  // Cada item aberto sai do filtro, então o próximo é sempre o primeiro.
  for (let left = await collapsed.count(); left > 0; left--) {
    await collapsed.first().click();
    await expect(collapsed).toHaveCount(left - 1);
  }
}

for (const account of ACCOUNTS) {
  test(`CA6 ${account.name}: mesmo menu`, async ({ page }) => {
    await login(page, account.email);
    await expect(page).toHaveURL(/\/dashboard/);
    expect((await menuItems(page)).join("\n")).toMatchSnapshot(
      `${account.name}-menu.txt`
    );
  });

  for (const screen of account.screens) {
    const name = `${account.name}-${screen
      .split("?")[0]
      .slice(1)
      .replace(/\//g, "-")}`;

    test(`CA6 ${account.name}: ${screen} como antes`, async ({ page }) => {
      await login(page, account.email);
      await expect(page).toHaveURL(/\/dashboard/);
      // Sai do dashboard para não registrar os pedidos dele.
      await page.goto("about:blank");

      const calls = new Set<string>();
      page.on("response", (response) => {
        const url = new URL(response.url());
        if (url.origin !== API_URL || url.pathname.startsWith("/ws")) return;
        const method = response.request().method();
        if (method === "OPTIONS") return;
        // Com ?city=, a Pegasus às vezes pede a cidade antes de ler a URL: depende do tempo, não da mudança.
        if (screen.includes("?city=") && url.pathname.includes("/undefined/"))
          return;
        calls.add(
          `${method} ${url.pathname}${url.search} ${response.status()}`
        );
      });
      await page.goto(screen);
      const main = page.locator("main").first();
      await expect(main).toContainText(/\S/);
      await page.waitForLoadState("networkidle");
      await expandItems(page);

      const text = (await main.innerText())
        .replace(/\s+/g, " ")
        .replace(/\d{2}\/\d{2}\/\d{4}/g, "DATA")
        .trim();
      expect(text).toMatchSnapshot(`${name}-tela.txt`);
      expect(Array.from(calls).sort().join("\n")).toMatchSnapshot(
        `${name}-api.txt`
      );
    });
  }
}
