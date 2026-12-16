// Next server routes /api/email and /api/notifications (src/app/api/**). Both used to be open relays (anyone could
// send e-mail from the project account or push notifications to a city's citizens), so they must keep rejecting
// unauthenticated callers (CLAUDE.md: "must keep their session checks").
//
// SAFETY: these routes really send (nodemailer / Expo push) when given a valid payload by an authorised caller.
// So no test here ever sends a schema-valid e-mail or push body. Every rejection check uses a MALFORMED body: the
// session check runs before body validation, so a missing session answers 401, and if it ever failed open the route
// would answer 400 (test fails) instead of sending anything.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { ANONYMOUS } from '../helpers/stub';

const MALFORMED = {};
const REQUEST_TIMEOUT = 90_000; // the first hit compiles the route in `next dev`

test.describe.configure({ timeout: 120_000 });

test.describe('without a valid session', () => {
  // Explicit empty storageState: playwright.request.newContext() inherits the config's logged-in state otherwise
  const anonymousContext = (playwright: import('@playwright/test').PlaywrightWorkerArgs['playwright'], baseURL: string | undefined) =>
    playwright.request.newContext({ baseURL, storageState: ANONYMOUS });

  for (const route of ['/api/email', '/api/notifications']) {
    test(`${route} rejects a caller with no session`, async ({ playwright, baseURL }) => {
      const anonymous = await anonymousContext(playwright, baseURL);
      const res = await anonymous.post(route, { data: MALFORMED, timeout: REQUEST_TIMEOUT });

      expect(res.status()).toBe(401);
      expect(await res.json()).toEqual({ error: 'Não autenticado' });
      await anonymous.dispose();
    });

    test(`${route} rejects a caller whose session cookie is forged`, async ({ playwright, baseURL }) => {
      const forged = await playwright.request.newContext({
        baseURL,
        storageState: ANONYMOUS,
        extraHTTPHeaders: { cookie: 'jwt=nao-e-um-token-valido' },
      });
      const res = await forged.post(route, { data: MALFORMED, timeout: REQUEST_TIMEOUT });

      expect(res.status()).toBe(401);
      await forged.dispose();
    });
  }
});

test.describe('with a valid session', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
  });

  test('/api/email validates the body (and sends nothing)', async ({ page }) => {
    for (const body of [{}, { email: 'isto-nao-e-email', subject: 'x', html: '<p>x</p>' }, { email: 'a@example.com', subject: '', html: '<p>x</p>' }]) {
      const res = await page.request.post('/api/email', { data: body, timeout: REQUEST_TIMEOUT });
      expect(res.status(), JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error: 'Dados inválidos' });
    }
  });

  test('/api/notifications validates the body (and sends nothing)', async ({ page }) => {
    for (const body of [{}, { title: '', content: 'y', routeId: 'r', cityId: 'c' }, { title: 'x', content: 'y' }]) {
      const res = await page.request.post('/api/notifications', { data: body, timeout: REQUEST_TIMEOUT });
      expect(res.status(), JSON.stringify(body)).toBe(400);
    }
  });
});
