import { expect, login, menuItems, test } from "./support/panel";

test("CA5.1 e CA5.2 a Pegasus liga e desliga a equipe de uma cidade", async ({
  page,
  newPerson
}) => {
  await login(page, "pegasus@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/permissoes");
  const readTeam = page.getByRole("checkbox", { name: /visualizar equipe/i });
  const readRoutes = page.getByRole("checkbox", { name: /visualizar rotas/i });
  const save = async () => {
    const saved = page.waitForResponse(
      (response) => response.request().method() === "PUT"
    );
    await page.getByRole("button", { name: "Salvar permissoes" }).click();
    expect((await saved).status()).toBe(200);
  };
  const cityMenu = async () => {
    const city = await newPerson();
    await login(city, "piloto@e2e.test");
    return menuItems(city);
  };

  await page.getByRole("button", { name: /Cidade Antiga/ }).click();
  await expect(readRoutes).toBeChecked();
  await expect(readTeam).not.toBeChecked();

  await page.getByRole("button", { name: /Cidade Piloto/ }).click();
  await expect(readTeam).toBeChecked();
  await readTeam.uncheck();
  await save();
  expect(await cityMenu()).not.toContain("Equipe");

  await readTeam.check();
  await save();
  expect(await cityMenu()).toContain("Equipe");
});
