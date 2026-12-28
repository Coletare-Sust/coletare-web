import {
  expect,
  lastEmailTo,
  login,
  menu,
  openMenu,
  test
} from "./support/panel";

const PASSWORD = "Outra-Senha-456!";

test("CA5.1 cidade sem liberação não vê Equipe nem Integrações", async ({
  page
}) => {
  await login(page, "antiga@e2e.test");
  await openMenu(page);
  await expect(menu(page).getByRole("link", { name: "Avisos" })).toBeVisible();
  await expect(menu(page).getByRole("link", { name: "Equipe" })).toHaveCount(0);
  await expect(
    menu(page).getByRole("link", { name: "Integrações" })
  ).toHaveCount(0);

  await page.goto("/equipe");
  await expect(page.getByText("Acesso restrito")).toBeVisible();
});

test("CA1.1, CA3.1, CA3.2 e CA3.4 do convite à remoção", async ({
  page,
  browser
}) => {
  const email = "nova.pessoa@e2e.test";
  await login(page, "piloto@e2e.test");
  await openMenu(page);
  await menu(page).getByRole("link", { name: "Equipe" }).click();

  // Convida
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  await page.getByPlaceholder("Nome da pessoa").fill("Nova Pessoa");
  await page.getByPlaceholder("pessoa@prefeitura.gov.br").fill(email);
  await page.getByRole("radio", { name: /Integrações \(T\.I\.\)/ }).check();
  await page.getByRole("button", { name: "Enviar convite" }).click();
  const row = page.getByRole("listitem", { name: "Nova Pessoa" });
  await expect(row).toContainText("Convite pendente");

  // A pessoa define a senha pelo link e entra
  const { body } = await lastEmailTo(email);
  const link = body.match(/href="([^"]*reset-password[^"]*)"/)?.[1] as string;
  const invited = await (await browser.newContext()).newPage();
  await invited.goto(link.replace(/&amp;/g, "&"));
  const passwords = invited.locator("input[type=password]");
  await passwords.nth(0).fill(PASSWORD);
  await passwords.nth(1).fill(PASSWORD);
  await invited.getByRole("button", { name: /senha/i }).last().click();
  await expect(invited.getByRole("link", { name: /login/i })).toBeVisible();

  const context = await browser.newContext();
  const member = await context.newPage();
  await member.route(/^https:\/\//, (route) => route.abort());
  await login(member, email, PASSWORD);
  await expect(member).toHaveURL(/\/integracoes/);

  // Emite uma chave pela API com a sessão da pessoa
  const created = await context.request.post(
    `${process.env.PANEL_E2E_API_URL}/city/piloto/integrations`,
    {
      headers: { Origin: "http://localhost:3100" },
      data: {
        name: "Sistema dela",
        ownerEmails: ["ti@e2e.test"],
        environment: "TEST"
      }
    }
  );
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const issued = await context.request.post(
    `${process.env.PANEL_E2E_API_URL}/city/piloto/integrations/${id}/keys`,
    { headers: { Origin: "http://localhost:3100" }, data: {} }
  );
  expect(issued.status()).toBe(201);

  // Muda o perfil: vale sem novo login
  await page.reload();
  await expect(row).toContainText("Ativo");
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByRole("radio", { name: /Consulta/ }).check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(row).toContainText("Consulta");
  const integrations = await context.request.get(
    `${process.env.PANEL_E2E_API_URL}/city/piloto/integrations`
  );
  expect(integrations.status()).toBe(403);
  await member.goto("/avisos");
  await openMenu(member);
  await expect(
    menu(member).getByRole("link", { name: "Avisos" })
  ).toBeVisible();
  await expect(
    menu(member).getByRole("link", { name: "Integrações" })
  ).toHaveCount(0);

  // Desativa: a sessão aberta cai
  await row.getByRole("button", { name: "Desativar" }).click();
  await expect(row).toContainText("Desativado");
  await member.goto("/avisos");
  await expect(member).toHaveURL(/localhost:3100\/$/);
  await login(member, email, PASSWORD);
  await expect(member.getByText(/Credenciais incorretas/)).toBeVisible();

  // Remove: antes, mostra a chave que continua valendo
  await row.getByRole("button", { name: "Remover" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("continuam funcionando");
  await expect(dialog).toContainText("Sistema dela");
  await dialog.getByRole("button", { name: "Remover" }).click();
  await expect(row).toHaveCount(0);
});

test("CA1.2 e-mail já usado mostra o motivo e não cria ninguém", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  await page.getByPlaceholder("Nome da pessoa").fill("Repetida");
  await page
    .getByPlaceholder("pessoa@prefeitura.gov.br")
    .fill("city_viewer@e2e.test");
  await page.getByRole("radio", { name: /Consulta/ }).check();
  await page.getByRole("button", { name: "Enviar convite" }).click();
  await expect(page.getByText(/e-mail/i).last()).toBeVisible();
  await expect(
    page.getByRole("form", { name: "Convidar pessoa" })
  ).toBeVisible();
  await expect(page.getByRole("listitem", { name: "Repetida" })).toHaveCount(0);
});

test("ajustes por pessoa são gravados e reaparecem", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  const row = page.getByRole("listitem", { name: "Membro CITY_OPERATOR" });
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByRole("button", { name: "Ajustar permissões" }).click();
  const canDeleteRoutes = page.getByRole("checkbox", {
    name: /excluir rotas/i
  });
  await expect(canDeleteRoutes).toBeChecked();
  await canDeleteRoutes.uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(row).toContainText("com ajustes");

  await row.getByRole("button", { name: "Editar" }).click();
  await expect(canDeleteRoutes).not.toBeChecked();
  await canDeleteRoutes.check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(row).not.toContainText("com ajustes");
});

test("CA3.3 ninguém altera o próprio acesso", async ({ page }) => {
  await login(page, "city_admin@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  const other = page.getByRole("listitem", { name: "Membro CITY_VIEWER" });
  await expect(other.getByRole("button", { name: "Editar" })).toBeVisible();
  const self = page.getByRole("listitem", { name: "Membro CITY_ADMIN" });
  await expect(self).toBeVisible();
  await expect(self.getByRole("button")).toHaveCount(0);
});

test("a Pegasus escolhe a cidade e gerencia a equipe dela", async ({
  page
}) => {
  await login(page, "pegasus@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Cidade Piloto" }).click();
  await expect(
    page.getByRole("listitem", { name: "Membro CITY_VIEWER" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Convidar pessoa" })
  ).toBeEnabled();
});
