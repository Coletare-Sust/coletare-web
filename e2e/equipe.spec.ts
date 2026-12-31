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

  // Os itens vêm em grupos, e um grupo sem nenhum item liberado não aparece
  const group = (name: string) => menu(page).getByRole("list", { name });
  await expect(group("Indicadores").getByRole("link")).toHaveText([
    "Dashboard"
  ]);
  await expect(
    group("Frota e equipe").getByRole("link", { name: /Colaboradores/ })
  ).toBeVisible();
  await expect(group("Logística")).toBeVisible();
  await expect(group("Administração")).toHaveCount(0);
  await expect(menu(page).getByText("Administração")).toHaveCount(0);

  await page.goto("/equipe");
  await expect(page.getByText("Acesso restrito")).toBeVisible();
});

test("CA1.1, CA3.1, CA3.2 e CA3.4 do convite à remoção", async ({
  page,
  newPerson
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
  await lastEmailTo(email);
  await row.getByRole("button", { name: "Reenviar convite" }).click();
  const { body } = await lastEmailTo(email, 2);
  const link = body.match(/href="([^"]*reset-password[^"]*)"/)?.[1] as string;
  const invited = await newPerson();
  await invited.goto(link.replace(/&amp;/g, "&"));
  const passwords = invited.locator("input[type=password]");
  await passwords.nth(0).fill(PASSWORD);
  await passwords.nth(1).fill(PASSWORD);
  await invited.getByRole("button", { name: /senha/i }).last().click();
  await expect(invited.getByRole("link", { name: /login/i })).toBeVisible();

  const member = await newPerson();
  const context = member.context();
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

  // Muda o perfil: vale sem novo login, mesmo com o perfil antigo guardado no navegador
  await expect
    .poll(() => member.evaluate(() => JSON.stringify(localStorage)))
    .toContain("CITY_INTEGRATION_READ");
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

  // Reativa: volta a entrar
  await row.getByRole("button", { name: "Reativar" }).click();
  await expect(row).toContainText("Ativo");
  await login(member, email, PASSWORD);
  await expect(member).toHaveURL(/\/dashboard/);

  // Remove: antes, mostra a chave que continua valendo
  await row.getByRole("button", { name: "Remover" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("continuam funcionando");
  await expect(dialog).toContainText("Sistema dela");
  await dialog.getByRole("button", { name: "Remover" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("listitem", { name: "Membro CITY_VIEWER" })
  ).toBeVisible();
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
  await expect(page.getByText(/já tem uma conta no Coletapp/)).toBeVisible();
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

test("a troca de perfil descarta os ajustes do perfil anterior", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  const row = page.getByRole("listitem", { name: "Sem Excluir" });
  const extra = page.getByRole("checkbox", { name: /visualizar equipe/i });

  await row.getByRole("button", { name: "Editar" }).click();
  await expect(extra).not.toBeChecked();
  await extra.check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Acesso atualizado")).toBeVisible();
  await row.getByRole("button", { name: "Editar" }).click();
  await expect(extra).toBeChecked();

  await page.getByRole("radio", { name: /Administrador/ }).check();
  await expect(
    page.getByRole("checkbox", { name: /excluir rotas/i })
  ).toBeChecked();
  await page.getByRole("radio", { name: /Operador/ }).check();
  await expect(extra).not.toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: /excluir rotas/i })
  ).toBeChecked();
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Sai como entrou: outro teste depende das revogações desta pessoa.
  await row.getByRole("button", { name: "Editar" }).click();
  await extra.uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await row.getByRole("button", { name: "Editar" }).click();
  await expect(extra).not.toBeChecked();
});

test("CA1.3 quem não pode conceder o perfil da pessoa não ajusta as permissões dela", async ({
  page
}) => {
  await login(page, "gestor_limitado@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  await page
    .getByRole("listitem", { name: "Gestor Igual" })
    .getByRole("button", { name: "Editar" })
    .click();
  await expect(page.getByText(/não pode ajustar o perfil atual/)).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);

  await page.getByRole("radio", { name: /Consulta/ }).check();
  await expect(
    page.getByRole("checkbox", { name: /visualizar rotas/i })
  ).toBeChecked();
});

test("quem só vê a equipe não encontra ações", async ({ page }) => {
  await login(page, "leitor@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/equipe");
  const row = page.getByRole("listitem", { name: "Membro CITY_VIEWER" });
  await expect(row).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Convidar pessoa" })
  ).toHaveCount(0);
});

test("falha ao carregar os perfis é avisada", async ({ page }) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.route("**/members/profiles", (route) =>
    route.fulfill({ status: 500, json: {} })
  );
  await page.goto("/equipe");
  await expect(
    page.getByRole("listitem", { name: "Membro CITY_VIEWER" })
  ).toBeVisible();
  await expect(
    page.getByText(/Não foi possível carregar os perfis de acesso/)
  ).toBeVisible({ timeout: 30_000 });
});

test("CA3.4 sem saber das chaves, avisa e só remove depois de verificar", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api-keys", async (route) => {
    await answered;
    await route.fulfill({ status: 500, json: {} });
  });
  await page.goto("/equipe");
  await page
    .getByRole("listitem", { name: "Membro CITY_VIEWER" })
    .getByRole("button", { name: "Remover" })
    .click();
  const dialog = page.getByRole("dialog");
  const remove = dialog.getByRole("button", { name: "Remover" });
  await expect(remove).toBeDisabled();
  answer();
  await expect(dialog.getByRole("alert")).toContainText(
    "Não foi possível verificar as chaves",
    { timeout: 30_000 }
  );
  await dialog.getByRole("button", { name: "Cancelar" }).click();
});
