import fs from "fs";
import path from "path";
import {
  expect,
  test as base,
  type BrowserContext,
  type Page
} from "@playwright/test";

export const API_URL = process.env.PANEL_E2E_API_URL as string;
export const PASSWORD = "Senha-Forte-123!";

const isLocal = (url: string) =>
  ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

if (!isLocal(API_URL)) {
  throw new Error("Os testes de tela só rodam contra uma API local.");
}

/** A página usa o Google Maps de mentira e não alcança nada fora da máquina. */
async function isolate(page: Page) {
  await page.route(
    (url) => url.protocol.startsWith("http") && !isLocal(url.href),
    (route) =>
      route
        .request()
        .url()
        .startsWith("https://maps.googleapis.com/maps/api/js")
        ? route.fulfill({
            contentType: "text/javascript",
            path: path.join(__dirname, "googleMaps.js")
          })
        : route.abort()
  );
}

export const test = base.extend<{ newPerson: () => Promise<Page> }>({
  page: async ({ page }, use) => {
    await isolate(page);
    await use(page);
  },
  /** Outra pessoa ao mesmo tempo, em um navegador com sessão própria. */
  newPerson: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext();
      contexts.push(context);
      const page = await context.newPage();
      await isolate(page);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
  }
});

export { expect };

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

export const menu = (page: Page) =>
  page.getByRole("navigation", { name: "Principal" });

export async function openMenu(page: Page) {
  const expand = page.getByRole("button", { name: "Expandir menu" });
  await expect(menu(page)).toBeVisible();
  if (await expand.isVisible()) await expand.click();
}

export async function menuItems(page: Page) {
  await openMenu(page);
  const links = menu(page).getByRole("link");
  await expect(links.first()).toHaveText(/\S/);
  return links.allInnerTexts();
}

type Email = { to: string; subject: string; body: string };

/** Último e-mail que o backend "enviou" para o endereço, quando já houver `count`. */
export async function lastEmailTo(address: string, count = 1): Promise<Email> {
  const outbox = process.env.PANEL_E2E_OUTBOX as string;
  const files = () =>
    fs.existsSync(outbox)
      ? fs.readdirSync(outbox).filter((f) => f.startsWith(`${address}-`))
      : [];
  await expect.poll(() => files().length).toBeGreaterThanOrEqual(count);
  const last = files().sort().at(-1) as string;
  return JSON.parse(fs.readFileSync(path.join(outbox, last), "utf8"));
}
