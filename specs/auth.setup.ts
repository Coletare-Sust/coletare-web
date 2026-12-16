import { chromium, FullConfig } from '@playwright/test';
import { Account, STORAGE_STATE, credentials, uiLogin } from './helpers/session';

/**
 * Runs once before the whole suite: logs in through the real UI (one login per
 * account) and saves the session so no spec has to log in again.
 *
 *  - auth.json   -> E2E_EMAIL   (regular admin, used by almost every spec)
 *  - auth-a.json -> E2E_A_EMAIL (platform admin, used by the município specs)
 */
async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL ?? 'http://localhost:3000';
  const browser = await chromium.launch();

  const accounts: Account[] = ['default', 'platformAdmin'];

  for (const account of accounts) {
    const { email, password } = credentials(account);

    // The platform admin account is optional: only the município/RBAC specs need it
    if (account === 'platformAdmin' && !email) continue;

    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();

    await uiLogin(page, email, password);
    await context.storageState({ path: STORAGE_STATE[account] });
    await context.close();
  }

  await browser.close();
}

export default globalSetup;
