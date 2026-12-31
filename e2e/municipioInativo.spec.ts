import type { Page } from "@playwright/test";
import { lowContrast } from "./support/contrast";
import { API_URL, expect, login, menu, openMenu, test } from "./support/panel";

const PAUSED_TITLE = "Acesso pausado";

const cityRow = (page: Page, name: string) =>
  page.getByRole("listitem", { name });

/** Muda o status pela tela, como a Pegasus faz. */
async function setStatusOnScreen(page: Page, status: "Ativo" | "Inativo") {
  await page.goto("/municipios");
  await cityRow(page, "Cidade Pausada").locator("[aria-haspopup=menu]").click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await page.getByRole("radio", { name: status, exact: true }).click();
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PUT"
  );
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(
    page.getByText("Município atualizado com sucesso!")
  ).toBeVisible();
}

const setStatus = async (pegasus: Page, status: boolean) => {
  const response = await pegasus.request.put(`${API_URL}/user/pausada`, {
    data: { status }
  });
  expect(response.status()).toBe(200);
};

test.describe("município inativo", () => {
  let pegasus: Page;

  test.beforeEach(async ({ newPerson }) => {
    pegasus = await newPerson();
    await login(pegasus, "pegasus@e2e.test");
    // O dashboard da Pegasus ainda navega sozinho para a primeira cidade.
    await expect(pegasus).toHaveURL(/\/dashboard\?city=/);
    // O formulário exige cor, custos, facilitador e e-mail de suporte.
    const response = await pegasus.request.put(`${API_URL}/user/pausada`, {
      data: {
        status: true,
        color: "blue",
        calcData: { landFillDeliveryCost: 10, fuelCost: 5 },
        facilitatorData: {
          facilitatorName: "Fulano de Tal",
          supportEmail: "suporte@pausada.test"
        }
      }
    });
    expect(response.status()).toBe(200);
  });

  test.afterEach(() => setStatus(pegasus, true));

  test("a Pegasus inativa pela tela e o status fica gravado", async () => {
    await pegasus.goto("/municipios");
    await expect(cityRow(pegasus, "Cidade Pausada")).toContainText("Ativo");

    // Salvar volta para a lista, já com o status novo.
    await setStatusOnScreen(pegasus, "Inativo");
    await expect(cityRow(pegasus, "Cidade Pausada")).toContainText("Inativo");
    await expect(cityRow(pegasus, "Cidade Piloto")).not.toContainText(
      "Inativo"
    );
    await pegasus.goto("/municipios/cadastrar?id=pausada");
    await expect(
      pegasus.getByRole("radio", { name: "Inativo", exact: true })
    ).toBeChecked();

    await setStatusOnScreen(pegasus, "Ativo");
    await expect(cityRow(pegasus, "Cidade Pausada")).not.toContainText(
      "Inativo"
    );
  });

  test("a lista mostra fotos redondas do mesmo tamanho", async () => {
    await pegasus.goto("/municipios");
    const photo = cityRow(pegasus, "Cidade Pausada").getByRole("img", {
      name: "Foto de Cidade Pausada"
    });
    await expect(photo).toBeVisible();
    const measure = (name: string) =>
      cityRow(pegasus, name)
        .getByTestId("city-photo")
        .evaluate((element) => {
          const { width, height } = element.getBoundingClientRect();
          const { borderTopLeftRadius, overflow } = getComputedStyle(element);
          return {
            width,
            height,
            round: parseFloat(borderTopLeftRadius) >= width / 2,
            overflow
          };
        });
    const withPhoto = await measure("Cidade Pausada");
    expect(withPhoto).toEqual({
      width: 64,
      height: 64,
      round: true,
      overflow: "hidden"
    });
    expect(await measure("Cidade Piloto")).toEqual(withPhoto);
    await expect(cityRow(pegasus, "Cidade Piloto")).toContainText("CP");
  });

  test("a exclusão explica o que é apagado e sugere inativar", async () => {
    await pegasus.goto("/municipios");
    await cityRow(pegasus, "Cidade Pausada")
      .locator("[aria-haspopup=menu]")
      .click();
    await pegasus.getByRole("menuitem", { name: "Excluir" }).click();
    const dialog = pegasus.getByRole("dialog");
    await expect(dialog).toContainText("inative o município");
    await expect(dialog).not.toContainText("Todos os dados relativos");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(cityRow(pegasus, "Cidade Pausada")).toBeVisible();
  });

  for (const [who, email] of [
    ["a conta principal", "pausada@e2e.test"],
    ["um membro da equipe", "pausado@e2e.test"]
  ]) {
    test(`${who} entra, navega pelo menu, vê o aviso e sai`, async ({
      page
    }) => {
      await setStatus(pegasus, false);
      const blocked: string[] = [];
      page.on("response", (response) => {
        if (response.url().startsWith(API_URL) && response.status() === 403)
          blocked.push(response.url());
      });

      await login(page, email);
      await expect(page).toHaveURL(/\/dashboard/);
      const main = page.locator("main").first();
      await expect(main).toContainText(PAUSED_TITLE);
      await expect(main).toContainText("Cidade Pausada");

      await openMenu(page);
      const links = await menu(page).getByRole("link").all();
      expect(links.length).toBeGreaterThan(5);
      for (const link of links) {
        const href = (await link.getAttribute("href")) as string;
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(main).toContainText(PAUSED_TITLE);
        await expect(main.getByRole("button")).toHaveText([
          "Verificar novamente"
        ]);
      }
      for (const screen of ["/criar-rota", "/cadastrar-veiculo"]) {
        await page.goto(screen);
        await expect(main).toContainText(PAUSED_TITLE);
      }
      expect(blocked, "a tela não deve pedir dados que serão negados").toEqual(
        []
      );

      await page.goto("/dashboard");
      await page.getByRole("button", { name: "Menu da conta" }).first().click();
      await page.getByRole("menuitem", { name: "Sair" }).click();
      await page.getByRole("button", { name: "Confirmar" }).click();
      await expect(page.getByLabel("E-mail")).toBeVisible();
    });
  }

  test("o aviso tem figura, orienta a falar com a Pegasus e cabe na tela", async ({
    page
  }) => {
    await setStatus(pegasus, false);
    await login(page, "pausada@e2e.test");
    const main = page.locator("main").first();
    await expect(main).toContainText(PAUSED_TITLE);
    await expect(main).toContainText("Entre em contato com a Pegasus");
    const scene = main.locator("svg");
    await expect(scene).toBeVisible();

    const moving = () =>
      scene.evaluate(
        (svg) =>
          document
            .getAnimations()
            .filter((animation) =>
              svg.contains((animation.effect as KeyframeEffect).target)
            ).length
      );
    expect(await moving()).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await moving()).toBe(0);

    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (value) => localStorage.setItem("coletapp-tema", value),
        theme
      );
      for (const [width, height] of [
        [360, 740],
        [1280, 720]
      ]) {
        await page.setViewportSize({ width, height });
        await page.reload();
        await expect(
          main.getByRole("button", { name: "Verificar novamente" })
        ).toBeInViewport({ ratio: 1 });
        await expect(scene).toBeInViewport({ ratio: 1 });
        expect(await lowContrast(page), `${theme} ${width}`).toEqual([]);
      }
    }
  });

  test("chamar a API ou as rotas do painel direto não contorna o bloqueio", async ({
    page
  }) => {
    await setStatus(pegasus, false);
    await login(page, "pausada@e2e.test");
    await expect(page.getByText(PAUSED_TITLE)).toBeVisible();

    const vehicles = await page.request.get(
      `${API_URL}/user/pausada/city/vehicles`
    );
    expect(vehicles.status()).toBe(403);
    expect((await vehicles.json()).code).toBe("CITY_INACTIVE");
    const reactivate = await page.request.put(`${API_URL}/user/pausada`, {
      data: { status: true }
    });
    expect(reactivate.status()).toBe(403);
    const mail = await page.request.post("/api/email", {
      data: { email: "a@b.test", subject: "x", html: "x" }
    });
    expect(mail.status()).toBe(403);
  });

  test("com o painel aberto, o aviso aparece ao inativar e some ao reativar", async ({
    page
  }) => {
    await login(page, "pausada@e2e.test");
    await expect(page).toHaveURL(/\/dashboard/);
    await openMenu(page);
    await menu(page).getByRole("link", { name: "Cadastrar ecopontos" }).click();
    await expect(page.getByText("Ecoponto pausada")).toBeVisible();

    await setStatus(pegasus, false);
    await menu(page).getByRole("link", { name: "Avisos" }).click();
    await expect(page.getByText(PAUSED_TITLE)).toBeVisible();
    await page.getByRole("button", { name: "Verificar novamente" }).click();
    await expect(page.getByText("ainda está pausado")).toBeVisible();

    await setStatus(pegasus, true);
    await page.getByRole("button", { name: "Verificar novamente" }).click();
    // O pedido negado não pode ficar guardado como lista vazia.
    await expect(page.getByText("Aviso pausada")).toBeVisible();
    await expect(page.getByText(PAUSED_TITLE)).toHaveCount(0);
  });

  test("a prefeitura não vê a lista de municípios", async ({ page }) => {
    await login(page, "pausada@e2e.test");
    await openMenu(page);
    await expect(
      menu(page).getByRole("link", { name: "Municípios" })
    ).toHaveCount(0);
    await page.goto("/municipios");
    await expect(page.getByText("Acesso restrito")).toBeVisible();
    await expect(page.locator("main").first().locator("svg")).toHaveCount(0);
  });
});
