import type { Page } from "@playwright/test";

/** Telas da prefeitura. `ROTA` vira o id de uma rota existente. */
export const CITY_SCREENS = [
  "/dashboard?city=piloto",
  "/dashboard/inserir-dados?city=piloto",
  "/rotas",
  "/rotas/ROTA",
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

/** Abre os cartões expansíveis, para medir também o que fica dentro deles. */
export async function expandItems(page: Page) {
  const collapsed = page.locator("main h3 > button[aria-expanded=false]");
  for (let left = await collapsed.count(); left > 0; left--) {
    await collapsed.first().click();
    // Rotas e chaves abrem uma por vez: a anterior fecha.
    await page.waitForTimeout(250);
  }
}
