import { expect, login, menu, test } from "./support/panel";

const MAP_SCREENS = [
  "/criar-rota",
  "/rotas-andamento",
  "/ecopontos/criar-ecoponto",
  "/destinos/cadastrar"
];

test("telas de mapa têm a barra lateral e ocupam a altura sem rolar", async ({
  page
}) => {
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  for (const screen of MAP_SCREENS)
    for (const size of [
      { width: 1366, height: 700 },
      { width: 390, height: 800 }
    ]) {
      await page.setViewportSize(size);
      await page.goto(screen);
      const map = page.locator(".app-map");
      await expect(map).toBeVisible();
      if (size.width > 1024) await expect(menu(page)).toBeVisible();
      else
        await expect(
          page.getByRole("button", { name: "Abrir menu" })
        ).toBeVisible();

      const box = await map.boundingBox();
      expect(Math.round(box!.y), screen).toBe(64);
      expect(Math.round(box!.y + box!.height), screen).toBe(size.height);
      const scrolls = await page
        .locator("main")
        .first()
        .evaluate(
          ({ parentElement: page }) => page!.scrollHeight > page!.clientHeight
        );
      expect(scrolls, screen).toBe(false);
    }
});

test("no celular, o painel abre e fecha deslizando", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await login(page, "piloto@e2e.test");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/rotas-andamento");
  const toggle = page.getByRole("button", { name: /lista de veículos/ });
  const list = page.getByText("Nenhuma coleta ativa agora.");
  await expect(toggle).toBeVisible();
  await expect(list).toBeHidden();

  /** Posições da alça, em px, a cada quadro depois do toque. */
  const slide = () =>
    toggle.evaluate(async (el) => {
      const seen = [el.getBoundingClientRect().top];
      (el as HTMLElement).click();
      const end = performance.now() + 600;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        seen.push(el.getBoundingClientRect().top);
      }
      return seen;
    });
  const between = (steps: number[]) => {
    const [from, to] = [steps[0], steps.at(-1)!].sort((a, b) => a - b);
    return steps.filter((top) => top > from + 1 && top < to - 1).length;
  };

  expect(between(await slide())).toBeGreaterThan(3);
  await expect(list).toBeVisible();
  expect(between(await slide())).toBeGreaterThan(3);
  await expect(list).toBeHidden();
});
