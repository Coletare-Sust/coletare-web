import { expect, test } from "./support/panel";

test("sem o código do link, explica como conseguir outro", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(
    page.getByRole("heading", { name: "Link inválido" })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar senha" })).toHaveCount(
    0
  );
  await page.getByRole("link", { name: "Ir para o login" }).click();
  await expect(
    page.getByRole("heading", { name: "Entrar no painel" })
  ).toBeVisible();
});

test("aponta senha curta e senhas diferentes antes de enviar", async ({
  page
}) => {
  let sent = false;
  page.on("request", (request) => {
    if (request.method() === "POST") sent = true;
  });
  await page.goto("/reset-password?token=qualquer");
  const password = page.getByLabel("Nova senha");
  const confirm = page.getByLabel("Confirmar senha");
  await password.fill("curta");
  await confirm.fill("outra-coisa");
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page.getByText(/no mínimo 8 caracteres/)).toBeVisible();
  await password.fill("Senha-Forte-123!");
  await expect(page.getByText("As senhas não coincidem")).toBeVisible();
  expect(sent).toBe(false);
});

test("mostra a senha digitada quando a pessoa pede", async ({ page }) => {
  await page.goto("/reset-password?token=qualquer");
  const password = page.getByLabel("Nova senha");
  await password.fill("Senha-Forte-123!");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar senha" }).first().click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByLabel("Confirmar senha")).toHaveAttribute(
    "type",
    "password"
  );
});

test("link vencido ou já usado deixa o motivo na tela", async ({ page }) => {
  await page.goto("/reset-password?token=nao-existe");
  await page.getByLabel("Nova senha").fill("Senha-Forte-123!");
  await page.getByLabel("Confirmar senha").fill("Senha-Forte-123!");
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "expirado ou já ter sido usado" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Salvar senha" })
  ).toBeEnabled();
});
