import type { Page } from "@playwright/test";
import { API_URL, expect } from "./panel";

/** Telas da prefeitura. `ROTA` vira o id de uma rota existente. */
export const CITY_SCREENS = [
  "/dashboard?city=piloto",
  "/dashboard/inserir-dados?city=piloto",
  "/rotas",
  "/rotas/ROTA",
  "/rota/coleta-1",
  "/criar-rota",
  "/rotas-andamento",
  "/solicitacoes-retirada",
  "/ecopontos",
  "/ecopontos/criar-ecoponto",
  "/destinos",
  "/destinos/cadastrar",
  "/veiculos-colaboradores",
  "/veiculos",
  "/colaboradores",
  "/cadastrar-veiculo",
  "/cadastrar-colaborador",
  "/avisos",
  "/avisos/cadastrar",
  "/avisos/cadastrar/AVISO",
  "/integracoes",
  "/equipe"
];

/** Telas do administrador da plataforma. */
export const PEGASUS_SCREENS = [
  "/dashboard?city=piloto",
  "/dashboard/inserir-dados?city=piloto",
  "/solicitacoes-retirada",
  "/municipios",
  "/municipios/cadastrar",
  "/municipios/cadastrar?id=piloto",
  "/permissoes",
  "/integracoes",
  "/equipe"
];

/** Devolve um jeito de abrir cada tela, conferindo que é ela mesma que apareceu. */
export async function screenOpener(page: Page) {
  const firstId = async (path: string) => {
    const response = await page.request.get(`${API_URL}${path}`);
    return ((await response.json()) as { id: string }[])[0].id;
  };
  const route = await firstId("/route/piloto/city");
  const warning = await firstId("/warning/piloto/city");

  return async (screen: string) => {
    const url = screen.replace("ROTA", route).replace("AVISO", warning);
    await page.goto(url);
    await expect(page.locator("main").first()).toContainText(/\S/);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).toBe(url.split("?")[0]);
    await expect(page.getByText("Acesso restrito")).toHaveCount(0);
  };
}

/**
 * Abre os cartões expansíveis, para medir também o que fica dentro deles.
 * Rotas e chaves abrem uma por vez: a última fica aberta.
 */
export async function expandItems(page: Page) {
  const items = page.locator("main h3 > button");
  for (let i = 0; i < (await items.count()); i++) {
    if ((await items.nth(i).getAttribute("aria-expanded")) === "true") continue;
    await items.nth(i).click();
    await page.waitForTimeout(250);
  }
}
