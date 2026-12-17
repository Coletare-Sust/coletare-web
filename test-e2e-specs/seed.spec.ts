// specs/seed.spec.ts
import { test } from './fixtures';
import { loginForm } from './helpers/ui';

test('authenticate user', async ({ page, context }) => {
  await page.goto('http://localhost:3000');

  await loginForm(page).email.fill(process.env.E2E_EMAIL!);

  await loginForm(page).password.fill(process.env.E2E_PASSWORD!);

  await loginForm(page).submit.click();

  // Wait for redirect to dashboard before saving session
  await page.waitForURL('**/dashboard', { timeout: 30000 });

  await context.storageState({ path: 'auth.json' });
});

