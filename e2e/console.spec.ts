import { withOneCollect } from "./support/collects";
import { expect, login, test } from "./support/panel";
import { CITY_SCREENS, PEGASUS_SCREENS, screenOpener } from "./support/screens";

/**
 * Erros que o React registra em produção: hidratação (#418 a #425) e falhas de
 * renderização. Avisos que só existem em `next dev` não aparecem aqui.
 */
for (const { email, screens } of [
  { email: "piloto@e2e.test", screens: CITY_SCREENS },
  { email: "pegasus@e2e.test", screens: PEGASUS_SCREENS }
]) {
  test(`${email}: nenhuma tela registra erro do React no console`, async ({
    page
  }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    let screen = "login";
    page.on("pageerror", (error) => errors.push(`${screen}: ${error.message}`));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /react|hydrat|minified/i.test(message.text())
      )
        errors.push(`${screen}: ${message.text()}`);
    });

    await page.goto("/reset-password?token=x");
    await login(page, email);
    await expect(page).toHaveURL(/\/dashboard/);
    await withOneCollect(page, "piloto");
    const open = await screenOpener(page);
    for (screen of screens) await open(screen);
    expect(errors).toEqual([]);
  });
}
