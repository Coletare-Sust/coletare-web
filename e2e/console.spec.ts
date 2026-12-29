import { expect, login, test } from "./support/panel";

/** Erros que o React registra em produção: hidratação (#418 a #425) e falhas de renderização. */
const SCREENS = [
  "/",
  "/reset-password?token=x",
  "/dashboard?city=antiga",
  "/dashboard/inserir-dados?city=antiga",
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

test("nenhuma tela registra erro do React no console", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  let screen = "login";
  page.on("pageerror", (error) => errors.push(`${screen}: ${error.message}`));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /react|hydrat|minified/i.test(message.text())
    )
      errors.push(`${screen}: ${message.text()}`);
  });

  await login(page, "antiga@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  for (screen of SCREENS) {
    await page.goto(screen);
    await page.waitForLoadState("networkidle");
  }
  expect(errors).toEqual([]);
});
