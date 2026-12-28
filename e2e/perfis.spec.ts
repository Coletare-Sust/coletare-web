import type { Page } from "@playwright/test";
import { expect, login, menuItems, test } from "./support/panel";

/** Mensagens e telas de erro que um perfil não deveria encontrar no uso normal. */
function collectForbidden(page: Page) {
  const forbidden: string[] = [];
  page.on("response", (response) => {
    if (response.status() === 403) forbidden.push(response.url());
  });
  return forbidden;
}

test("CA2.1 a T.I. só vê Integrações e cai nela ao entrar", async ({
  page
}) => {
  const forbidden = collectForbidden(page);
  await login(page, "city_integration@e2e.test");
  await expect(page).toHaveURL(/\/integracoes/);
  await expect(
    page.getByRole("button", { name: "Nova integração" })
  ).toBeVisible();
  expect(await menuItems(page)).toEqual(["Integrações"]);
  expect(forbidden).toEqual([]);

  await page.goto("/rotas");
  await expect(page.getByText("Acesso restrito")).toBeVisible();
});

test("CA2.3 a Consulta lê, mas não vê ações de alterar", async ({ page }) => {
  await login(page, "city_viewer@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const items = await menuItems(page);
  expect(items).toContain("Avisos");
  expect(items).not.toContain("Equipe");
  expect(items).not.toContain("Integrações");

  const screens: [string, string][] = [
    ["/dashboard", "Pesquisar rota"],
    ["/ecopontos", "Ecoponto piloto"],
    ["/destinos", "Aterro piloto"],
    ["/rotas", "Rota piloto"],
    ["/avisos", "Aviso piloto"],
    ["/veiculos-colaboradores", "Caminhao piloto"],
    ["/veiculos", "Caminhao piloto"],
    ["/colaboradores", "Gari piloto"],
    // O pedido aparece mesmo sem acesso aos dados de quem pediu.
    ["/solicitacoes-retirada", "Rua do Pedido, 9"]
  ];
  for (const [screen, content] of screens) {
    await page.goto(screen);
    const main = page.locator("main").first();
    await expect(main.getByText(content).first()).toBeVisible();
    const collapsed = main.locator("h3 > button[aria-expanded=false]");
    if (await collapsed.count()) await collapsed.first().click();
    await expect(
      main.getByRole("button", {
        name: /criar|cadastrar|inserir|editar|excluir|remover|desativar/i
      }),
      screen
    ).toHaveCount(0);
    // No dashboard, o único menu é o seletor de período.
    if (screen !== "/dashboard") {
      await expect(main.locator("[aria-haspopup=menu]"), screen).toHaveCount(0);
    }
  }

  for (const screen of ["/criar-rota", "/cadastrar-veiculo", "/equipe"]) {
    await page.goto(screen);
    await expect(page.getByText("Acesso restrito")).toBeVisible();
  }
});

test("quem só vê veículos não encontra erro na tela de colaboradores", async ({
  page
}) => {
  const forbidden = collectForbidden(page);
  await login(page, "so_veiculos@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  forbidden.length = 0;
  await page.goto("/veiculos-colaboradores");
  await expect(page.getByText("Caminhao piloto")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Colaboradores" })
  ).toHaveCount(0);
  expect(forbidden).toEqual([]);
});

test("CA2.4 o Operador opera, sem Equipe nem Integrações", async ({ page }) => {
  await login(page, "city_operator@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const items = await menuItems(page);
  expect(items).not.toContain("Equipe");
  expect(items).not.toContain("Integrações");

  // Grava na cidade, e não no próprio usuário.
  await page.goto("/veiculos-colaboradores");
  await expect(page.getByText("Caminhao piloto")).toBeVisible();
  await page.goto("/ecopontos");
  await expect(
    page.getByRole("button", { name: "Criar novo ecoponto" })
  ).toBeVisible();
  await page.goto("/integracoes");
  await expect(page.getByText("Acesso restrito")).toBeVisible();
});

test("CA2 o Administrador vê o que a conta principal vê", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const main = await menuItems(page);
  expect(main).toContain("Equipe");
  expect(main).toContain("Integrações");

  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await login(page, "city_admin@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  expect(await menuItems(page)).toEqual(main);
});
