import { API_URL, expect, login, test } from "./support/panel";

test("CA4.1 a T.I. cria a integração em TEST e vê a chave uma única vez", async ({
  page
}) => {
  await login(page, "city_integration@e2e.test");
  await page.getByRole("button", { name: "Nova integração" }).click();
  await expect(page.getByText("Cidades liberadas")).toHaveCount(0);
  await expect(page.getByRole("combobox")).toContainText("TEST");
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
  await expect(page.getByText("Ativa", { exact: true }).last()).toBeVisible();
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

test("CA4.5 a cidade não reativa o que a Pegasus suspendeu", async ({
  page,
  browser
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/integracoes");
  await page.getByRole("button", { name: "Nova integração" }).click();
  await page
    .getByPlaceholder("Digite o nome da integração")
    .fill("Para suspender");
  await page.getByPlaceholder("a@parceiro.com").fill("ti@e2e.test");
  await page.getByRole("button", { name: "Cadastrar integração" }).click();
  const item = page.getByRole("button", { name: /Para suspender/ });
  await expect(item).toBeVisible();

  const pegasus = await (await browser.newContext()).newPage();
  await pegasus.route(/maps\.googleapis\.com/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      path: "e2e/support/googleMaps.js"
    })
  );
  await login(pegasus, "pegasus@e2e.test");
  await expect(pegasus).toHaveURL(/\/dashboard/);
  await pegasus.goto("/integracoes");
  await pegasus.getByRole("button", { name: /Para suspender/ }).click();
  await expect(pegasus.getByText("Cadastrada por:")).toBeVisible();
  await expect(pegasus.getByText("Cidade Piloto").first()).toBeVisible();
  await pegasus.getByRole("button", { name: "Suspender", exact: true }).click();
  await pegasus.getByRole("button", { name: "Confirmar" }).click();
  await expect(pegasus.getByRole("button", { name: "Reativar" })).toBeVisible();

  await page.reload();
  await item.click();
  await expect(page.getByText("Suspensa pela Pegasus")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reativar" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Emitir chave" })
  ).toBeDisabled();
});
