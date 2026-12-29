import type { Page } from "@playwright/test";
import { API_URL, expect, login, test } from "./support/panel";

/** O que mais depende das bibliotecas de tela: máscara, busca, calendário, menu, gráfico e planilha. */
async function signIn(page: Page) {
  await login(page, "antiga@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
}

const cpf = (page: Page) => page.locator("input[name=cpf]");
const plate = (page: Page) => page.locator("input[name=carPlate]");

const cursor = (page: Page) =>
  cpf(page).evaluate((input: HTMLInputElement) => input.selectionStart);

test("CPF ganha pontos e traço enquanto se digita", async ({ page }) => {
  await signIn(page);
  await page.goto("/cadastrar-colaborador");
  await cpf(page).click();

  await page.keyboard.type("529");
  await expect(cpf(page)).toHaveValue("529.");
  await page.keyboard.type("a98x2247");
  await expect(cpf(page)).toHaveValue("529.982.247-");
  await page.keyboard.type("25999");
  await expect(cpf(page)).toHaveValue("529.982.247-25");
});

test("CPF aceita colar com ou sem pontuação", async ({ page }) => {
  await signIn(page);
  await page.goto("/cadastrar-colaborador");
  for (const pasted of ["52998224725", "529.982.247-25"]) {
    await cpf(page).fill("");
    await cpf(page).click();
    await page.keyboard.insertText(pasted);
    await expect(cpf(page)).toHaveValue("529.982.247-25");
  }
});

test("CPF pode ser corrigido no meio sem o cursor pular", async ({ page }) => {
  await signIn(page);
  await page.goto("/cadastrar-colaborador");
  await cpf(page).click();
  await page.keyboard.type("52998224725");

  // Volta até depois do quinto número: 529.98|2.247-25
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(100);
  await page.keyboard.press("Backspace");
  await expect(cpf(page)).toHaveValue("529.922.472-5");
  expect(await cursor(page)).toBe(5);

  await page.waitForTimeout(100);
  await page.keyboard.type("8");
  await expect(cpf(page)).toHaveValue("529.982.247-25");
  expect(await cursor(page)).toBe(6);
});

test("CPF cheio troca o número seguinte, e Delete pula a pontuação", async ({
  page
}) => {
  await signIn(page);
  await page.goto("/cadastrar-colaborador");
  await cpf(page).click();
  await page.keyboard.type("52998224725");
  await page.keyboard.press("Home");
  await page.waitForTimeout(100);
  await page.keyboard.type("1");
  await expect(cpf(page)).toHaveValue("129.982.247-25");

  // 129|.982.247-25
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(100);
  await page.keyboard.press("Delete");
  await expect(cpf(page)).toHaveValue("129.822.472-5");
});

test("CPF pode ser apagado até o fim", async ({ page }) => {
  await signIn(page);
  await page.goto("/cadastrar-colaborador");
  await cpf(page).click();
  await page.keyboard.type("5299");
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(50);
  }
  await expect(cpf(page)).toHaveValue("");
});

test("o colaborador é cadastrado com o CPF digitado", async ({ page }) => {
  await signIn(page);
  let sent: { cpf?: string } = {};
  await page.route(`${API_URL}/auth/register/employee`, (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent = JSON.parse(
      route
        .request()
        .postData()
        ?.match(/\{.*\}/s)?.[0] ?? "{}"
    );
    return route.fulfill({ status: 400, json: { message: "teste" } });
  });
  await page.goto("/cadastrar-colaborador");
  await page.locator("input[name=name]").fill("Pessoa de Teste");
  await cpf(page).click();
  await page.keyboard.type("52998224725");
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect.poll(() => sent.cpf).toBeTruthy();
  expect(sent.cpf).toMatch(/^529\.?982\.?247-?25$/);
});

test("a edição abre com os dados que já existem", async ({ page }) => {
  await signIn(page);
  await page.goto("/colaboradores");
  await page.locator("main [aria-haspopup=menu]").first().click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await expect(cpf(page)).toHaveValue("529.982.247-25");

  await page.goto("/veiculos");
  await page.locator("main [aria-haspopup=menu]").first().click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await expect(plate(page)).toHaveValue("ABC-1D23");
});

test("placa separa letras e números e descarta o que sobra", async ({
  page
}) => {
  await signIn(page);
  await page.goto("/cadastrar-veiculo");
  await plate(page).click();
  await page.keyboard.type("abc 1d239");
  await expect(plate(page)).toHaveValue("abc-1d23");
});

test("campos sem máscara aceitam correção no meio do texto", async ({
  page
}) => {
  await signIn(page);
  await page.goto("/cadastrar-veiculo");
  const name = page.locator("input[name=name]");
  await name.click();
  await page.keyboard.type("Caminho");
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("nã");
  await expect(name).toHaveValue("Caminnãho");
});

const COLLECT = {
  id: "coleta-1",
  cityId: "antiga",
  driverId: "",
  vehicleId: "caminhao-antiga",
  legacy: { vehicleName: "Caminhao antiga", carPlate: "ABC1D23" },
  realTimePosition: [],
  hasEnded: true,
  metrics: { durationSeconds: 3600, kmRun: 12 },
  environmentalData: { mass: 3, consume: 1, emission: 1 },
  cost: { fuel: 6, landfillDelivery: 100 }
};

/** Uma coleta no dia 10 do mês atual, na única rota da cidade. */
async function withOneCollect(page: Page) {
  const day = new Date();
  day.setDate(10);
  day.setHours(12, 0, 0, 0);
  await page.route(`${API_URL}/collect/antiga/city`, async (route) => {
    const headers = {
      "Access-Control-Allow-Origin": "http://localhost:3100",
      "Access-Control-Allow-Credentials": "true"
    };
    if (route.request().method() !== "GET") return route.fallback();
    const routes = await page.request.get(`${API_URL}/route/antiga/city`);
    const [{ id }] = await routes.json();
    return route.fulfill({
      headers,
      json: [{ ...COLLECT, routeId: id, createdAt: day.toISOString() }]
    });
  });
}

test("a busca do dashboard leva da rota ao dia da coleta", async ({ page }) => {
  await withOneCollect(page);
  await signIn(page);

  const search = page.locator("main").getByRole("combobox").first();
  await search.click();
  await page.getByPlaceholder("Pesquisar rota").fill("inexistente");
  await expect(page.getByText("Sem resultados")).toBeVisible();
  await page.getByPlaceholder("Pesquisar rota").fill("rota");
  await expect(page.getByRole("option", { name: "Rota antiga" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(search).toHaveText("Rota antiga");

  await page.getByRole("button", { name: "Selecione uma data" }).click();
  const days = page.getByRole("grid");
  await expect(days).toBeVisible();
  await expect(
    days.getByRole("gridcell", { name: "11", exact: true })
  ).toBeDisabled();
  await days.getByRole("gridcell", { name: "10", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^10\/\d{2}\/\d{4}$/ })
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pesquisar rota" }).click();
  await expect(page).toHaveURL(/\/rota\/coleta-1/);
});

test("os gráficos do dashboard são desenhados", async ({ page }) => {
  await signIn(page);
  const charts = page.locator("main canvas");
  await expect(charts).toHaveCount(3);
  await page.waitForTimeout(1500);
  for (const chart of await charts.all()) {
    const painted = await chart.evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      return pixels.some((value) => value !== 0);
    });
    expect(painted).toBe(true);
  }
});

test("o relatório é baixado como planilha", async ({ page }) => {
  await withOneCollect(page);
  await signIn(page);
  await expect(page.locator("main canvas").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.locator("main section [aria-haspopup=menu]").first().click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Extrair informação" }).click();
  expect((await download).suggestedFilename()).toBe(
    "Relatório - Cidade Antiga.xlsx"
  );
});

test("sem coletas, o relatório avisa em vez de baixar", async ({ page }) => {
  await signIn(page);
  await expect(page.locator("main canvas").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.locator("main section [aria-haspopup=menu]").first().click();
  await page.getByRole("menuitem", { name: "Extrair informação" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não há dados" })
  ).toBeVisible();
});
