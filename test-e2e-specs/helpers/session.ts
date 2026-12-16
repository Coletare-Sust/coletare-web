import { expect, Page } from '@playwright/test';

/**
 * Session helpers for the e2e specs.
 *
 * Why this exists: the backend rate-limits POST /auth/login (HTTP 429 with a
 * `Retry-After` header, ~1 minute window). Logging in through the UI in every
 * test's beforeEach fires hundreds of logins on the same account, so a random
 * subset of tests got a 429 and never reached /dashboard (the flaky
 * "waitForURL('**\/dashboard') timed out" failures).
 *
 * The session is created once in `specs/auth.setup.ts` (auth.json / auth-a.json)
 * and Playwright loads it into every test through `storageState`. Specs should
 * call `ensureLoggedIn(page)` instead of filling the login form.
 */

export type Account = 'default' | 'platformAdmin';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

export const STORAGE_STATE: Record<Account, string> = {
  default: './auth.json',
  platformAdmin: './auth-a.json',
};

export function credentials(account: Account = 'default') {
  if (account === 'platformAdmin') {
    return {
      email: process.env.E2E_A_EMAIL ?? '',
      password: process.env.E2E_A_PASSWORD ?? '',
    };
  }
  return {
    email: process.env.E2E_EMAIL ?? '',
    password: process.env.E2E_PASSWORD ?? '',
  };
}

/**
 * Logs in through the real login form. If the backend answers 429 it waits for
 * `Retry-After` and tries again instead of failing with a confusing timeout.
 */
export async function uiLogin(page: Page, email: string, password: string, attempts = 4) {
  expect(email, 'E2E credentials are missing (check .env.local)').not.toBe('');

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await page.goto('/');
    await page.getByPlaceholder('Insira seu email').fill(email);
    await page.getByPlaceholder('Insira sua senha').fill(password);

    const loginResponse = page.waitForResponse(
      (res) => res.url().includes('/auth/login') && res.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await page.getByRole('button', { name: /Entrar/i }).click();
    const res = await loginResponse;

    if (res.status() === 429) {
      if (attempt === attempts) {
        throw new Error(`POST /auth/login still rate-limited (429) after ${attempts} attempts`);
      }
      const retryAfter = Number(res.headers()['retry-after'] ?? 60);
      await page.waitForTimeout((retryAfter + 1) * 1000);
      continue;
    }

    await page.waitForURL('**/dashboard', { timeout: 30_000 });
    return;
  }
}

/**
 * Makes sure the page's browser context is authenticated and lands on /dashboard
 * (the same place the old UI login ended, so the rest of each spec is unchanged).
 * Fast path: the cookie loaded from storageState is still valid (GET /auth/me).
 * Slow path: log in through the UI (rate-limit aware).
 */
export async function ensureLoggedIn(page: Page, account: Account = 'default') {
  const me = await page.request.get(`${API_URL}/auth/me`).catch(() => null);

  if (me?.ok()) {
    await page.goto('/dashboard');
    return;
  }

  const { email, password } = credentials(account);
  await uiLogin(page, email, password);
}
