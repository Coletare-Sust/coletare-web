import type { Page } from '@playwright/test';

/**
 * Stubs a backend endpoint (the API lives on another origin than the app, so the stub also answers
 * the CORS preflight and sends the credentials headers the browser requires).
 *
 * Use it for calls that must not really happen in a shared dev database: password-reset e-mails,
 * permission changes, deleting a city, or a login that should fail deterministically.
 * Returns the list of calls the app made, so a spec can assert on the request payload.
 */
export type StubbedCall = { method: string; url: string; body: unknown; raw: string | null };

export async function stubApi(
  page: Page,
  urlGlob: string | RegExp,
  options: { status?: number; json?: unknown | ((url: URL) => unknown); method?: string; delayMs?: number } = {},
): Promise<StubbedCall[]> {
  const { status = 200, json = {}, method, delayMs = 0 } = options;
  const calls: StubbedCall[] = [];

  await page.route(urlGlob, async (route) => {
    const request = route.request();
    const cors = {
      'access-control-allow-origin': request.headers()['origin'] ?? 'http://localhost:3000',
      'access-control-allow-credentials': 'true',
    };

    if (request.method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...cors,
          'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
        },
      });
      return;
    }

    // Only the requested HTTP method is stubbed; the rest (e.g. a GET on the same URL) is real.
    if (method && request.method() !== method) {
      await route.fallback();
      return;
    }

    let body: unknown = null;
    try {
      body = request.postDataJSON();
    } catch {
      body = request.postData();
    }
    calls.push({ method: request.method(), url: request.url(), body, raw: request.postData() });

    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));

    await route.fulfill({
      status,
      contentType: 'application/json',
      headers: cors,
      body: JSON.stringify(typeof json === 'function' ? (json as (url: URL) => unknown)(new URL(request.url())) : json),
    });
  });

  return calls;
}

/**
 * Makes calls to a backend endpoint fail at the network level (no HTTP response at all), like a dropped
 * connection or a timeout. Only `method` is failed; other methods on the same URL go through.
 * Returns the list of calls, so a spec can assert the request was attempted.
 */
export async function failApi(page: Page, urlGlob: string | RegExp, method: string, reason = 'timedout') {
  const calls: string[] = [];
  await page.route(urlGlob, async (route) => {
    const verb = route.request().method();
    // The preflight of a cross-origin JSON request fails too: the browser reports it the same way.
    if (verb !== method && verb !== 'OPTIONS') {
      await route.fallback();
      return;
    }
    if (verb === method) calls.push(route.request().url());
    await route.abort(reason);
  });
  return calls;
}

/** Storage state with no cookies: for specs that exercise the anonymous visitor. */
export const ANONYMOUS: { cookies: []; origins: [] } = { cookies: [], origins: [] };
