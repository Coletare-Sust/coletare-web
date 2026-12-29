import type { Page } from "@playwright/test";
import {
  expect,
  login,
  menuItems,
  openMenu,
  PASSWORD,
  test
} from "./support/panel";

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
  await page.waitForLoadState("networkidle");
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
    if (await collapsed.count()) {
      await collapsed.first().click();
      await expect(main.locator("h3 > button[aria-expanded=true]")).toHaveCount(
        1
      );
    }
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
  // Sem dashboard, começa na primeira tela do próprio menu.
  await expect(page).toHaveURL(/\/rotas-andamento/);
  await page.waitForLoadState("networkidle");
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
  await page.goto("/cadastrar-colaborador");
  await page
    .getByPlaceholder("Digite o nome do colaborador")
    .fill("Gari do operador");
  await page
    .getByPlaceholder("Digite o CPF do colaborador")
    .fill("390.533.447-05");
  await page.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await expect(page).toHaveURL(/\/veiculos-colaboradores/);
  await expect(page.getByText("Gari do operador")).toBeVisible();

  await page.goto("/cadastrar-veiculo");
  await page
    .getByPlaceholder("Digite o nome do veículo")
    .fill("Caminhao do operador");
  await page.getByPlaceholder("Digite a placa").fill("QWE1R23");
  await page.getByPlaceholder("Digite a emissão").fill("1");
  await page.getByPlaceholder("Digite o consumo").fill("1");
  await page.getByPlaceholder("Digite o email").fill("novo@caminhao.test");
  await page.getByPlaceholder("Digite a senha", { exact: true }).fill(PASSWORD);
  await page.getByPlaceholder("Digite a senha novamente").fill(PASSWORD);
  await page.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await expect(page).toHaveURL(/\/veiculos$/);
  await expect(page.getByText("Caminhao do operador")).toBeVisible();

  await page.goto("/avisos/cadastrar");
  await page.getByPlaceholder("Inserir título").fill("Aviso do operador");
  await page.getByPlaceholder("Inserir descrição").fill("Coleta no sábado");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/collaborator.png");
  await page.getByRole("button", { name: "Realizar post" }).click();
  await expect(page).toHaveURL(/\/avisos$/);
  await expect(page.getByText("Aviso do operador")).toBeVisible();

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

test("cada botão segue a permissão da própria ação", async ({ page }) => {
  await login(page, "sem_excluir@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  const main = page.locator("main").first();
  for (const [screen, name] of [
    ["/ecopontos", "Ecoponto piloto"],
    ["/avisos", "Aviso piloto"],
    ["/rotas", "Rota piloto"]
  ]) {
    await page.goto(screen);
    await expect(main.getByText(name).first()).toBeVisible();
    const collapsed = main.getByRole("button", { name: new RegExp(name) });
    if (await collapsed.count()) await collapsed.click();
    await expect(
      main.getByRole("button", { name: /^editar/i }).first(),
      screen
    ).toBeVisible();
    await expect(
      main.getByRole("button", { name: /^(excluir|remover)/i }),
      screen
    ).toHaveCount(0);
  }

  await page.goto("/veiculos");
  await page.locator("main [aria-haspopup=menu]").first().click();
  await expect(page.getByRole("menuitem", { name: "Editar" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Excluir" })).toHaveCount(0);
});

test("CA6.1 a conta principal edita e exclui veículos e colaboradores pelo menu", async ({
  page
}) => {
  await login(page, "antiga@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  for (const [screen, form] of [
    ["/veiculos", /\/cadastrar-veiculo\?isEdit=true/],
    ["/colaboradores", /\/cadastrar-colaborador\?isEdit=true/]
  ] as const) {
    await page.goto(screen);
    await page.locator("main [aria-haspopup=menu]").first().click();
    await expect(page.getByRole("menuitem", { name: "Excluir" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    await expect(page).toHaveURL(form);
  }
});

test("CA6.1 a conta principal vê quem fez a solicitação", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/solicitacoes-retirada");
  const main = page.locator("main").first();
  await expect(main.getByText("Rua do Pedido, 9").first()).toBeVisible();
  await expect(main.getByText("Cidadao Piloto").first()).toBeVisible();
  await expect(main.getByText("cidadao@piloto.test").first()).toBeVisible();
});

test("o membro vê o nome da prefeitura na conta", async ({ page }) => {
  await login(page, "city_viewer@e2e.test");
  await openMenu(page);
  await page.getByRole("button", { name: "Menu da conta" }).click();
  await expect(page.getByRole("menu")).toContainText("Cidade Piloto");
});

test("a Pegasus notifica a cidade com o e-mail na identidade do Coletapp", async ({
  page
}) => {
  await login(page, "pegasus@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  let sent = { html: "" };
  await page.route("**/api/email", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { error: null } });
  });
  await page.goto("/solicitacoes-retirada");
  await page.getByRole("combobox").filter({ hasText: "Cidade" }).click();
  await page.getByRole("option", { name: "Cidade Piloto" }).click();
  await expect(page.getByText("Rua do Pedido, 9").first()).toBeVisible();
  await page.getByRole("button", { name: /notificar/i }).click();
  await expect(page.getByText("Município notificado!")).toBeVisible();
  expect(sent.html).toContain("cid:coletapp-banner");
  expect(sent.html).toContain("Rua do Pedido, 9");
  expect(sent.html).toContain("/solicitacoes-retirada");
});
