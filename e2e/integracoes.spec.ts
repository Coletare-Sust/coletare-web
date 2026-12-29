import type { Page } from "@playwright/test";
import { API_URL, expect, login, test } from "./support/panel";

test("CA4.1 a T.I. cria a integração em TEST e vê a chave uma única vez", async ({
  page
}) => {
  await login(page, "city_integration@e2e.test");
  await page.getByRole("button", { name: "Nova integração" }).click();
  await expect(page.getByRole("combobox")).toContainText("TEST");
  await expect(page.getByText("Cidades liberadas")).toHaveCount(0);
  await page
    .getByPlaceholder("Digite o nome da integração")
    .fill("Sistema da TI");
  await page.getByPlaceholder("a@parceiro.com").fill("ti@e2e.test");
  await page.getByRole("button", { name: "Cadastrar integração" }).click();

  await page.getByRole("button", { name: /Sistema da TI/ }).click();
  await page.getByRole("button", { name: "Emitir chave" }).click();
  const apiKey = await page.getByTestId("issued-api-key").innerText();
  expect(apiKey).toMatch(/^cka_test_/);

  // A chave funciona e não fica em lugar nenhum do navegador.
  const cities = await page.request.get(
    `${API_URL}/integrations/sandbox/v1/cities`,
    { headers: { "X-Api-Key": apiKey } }
  );
  expect(cities.status()).toBe(200);
  await page.getByRole("button", { name: "Já guardei a chave" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Sistema da TI/ }).click();
  await expect(page.getByRole("button", { name: "Rotacionar" })).toBeVisible();
  expect(await page.content()).not.toContain(apiKey);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    apiKey
  );

  // Rotacionar e revogar
  await page.getByRole("button", { name: "Rotacionar" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.getByRole("button", { name: "Já guardei a chave" }).click();
  await expect(page.getByRole("button", { name: "Revogar" })).toHaveCount(2);
  await page.getByRole("button", { name: "Revogar" }).last().click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText("Revogada", { exact: true })).toBeVisible();
});

test("CA4.5 a cidade reativa o que suspendeu, mas não o que a Pegasus suspendeu", async ({
  page,
  newPerson
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/integracoes");
  await page.getByRole("button", { name: "Nova integração" }).click();
  await page
    .getByPlaceholder("Digite o nome da integração")
    .fill("Sistema pausado");
  await page.getByPlaceholder("a@parceiro.com").fill("ti@e2e.test");
  await page.getByRole("button", { name: "Cadastrar integração" }).click();

  const open = (who: Page) =>
    who.getByRole("button", { name: /Sistema pausado/ }).click();
  const suspend = async (who: Page) => {
    await who.getByRole("button", { name: "Suspender", exact: true }).click();
    await who.getByRole("button", { name: "Confirmar" }).click();
  };
  const reactivate = (who: Page) =>
    who.getByRole("button", { name: "Reativar" });
  const issue = page.getByRole("button", { name: "Emitir chave" });

  await open(page);
  await suspend(page);
  await expect(issue).toBeDisabled();
  await reactivate(page).click();
  await expect(issue).toBeEnabled();
  await suspend(page);
  await expect(issue).toBeDisabled();

  // A Pegasus trava o que a cidade já tinha suspendido.
  const pegasus = await newPerson();
  await login(pegasus, "pegasus@e2e.test");
  await expect(pegasus).toHaveURL(/\/dashboard/);
  await pegasus.goto("/integracoes");
  await open(pegasus);
  await expect(pegasus.getByText("Cadastrada por:")).toBeVisible();
  await expect(pegasus.getByText("Cidade Piloto").first()).toBeVisible();
  await expect(reactivate(pegasus)).toBeVisible();
  await suspend(pegasus);
  await expect(pegasus.getByText("Suspensa pela Pegasus")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Suspensa pela Pegasus")).toBeVisible();
  await open(page);
  await expect(issue).toBeDisabled();
  await expect(reactivate(page)).toHaveCount(0);

  await reactivate(pegasus).click();
  await expect(
    pegasus.getByRole("button", { name: "Emitir chave" })
  ).toBeEnabled();
});

test("quem só vê as integrações não encontra ações", async ({ page }) => {
  await login(page, "leitor@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/integracoes");
  await page.getByRole("button", { name: /Sistema da TI/ }).click();
  await expect(page.getByText("Revogada", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /nova integração|emitir|rotacionar|revogar|suspender|reativar/i
    })
  ).toHaveCount(0);
});
