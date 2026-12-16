import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Google Maps helpers.
 *
 * Under the load of a full run the Maps API key hits its quota: Google logs "OverQuotaMapError" and replaces
 * the map with "This page didn't load Google Maps correctly" (the Places autocomplete then returns nothing).
 * That is the key's configuration in Google Cloud, not a defect of the app or of the spec, so a spec that hits
 * it is skipped with that reason instead of failing. Any other Maps error (invalid key, API disabled...) still
 * fails the test.
 *
 * Call `watchGoogleMaps(page)` BEFORE `page.goto`, then `skipIfOverQuota()` where the map is needed.
 */
export function watchGoogleMaps(page: Page) {
  let overQuota = false;
  page.on('console', (message) => {
    if (!message.text().includes('OverQuotaMapError') || overQuota) return;
    overQuota = true;
    // Visible in the report even when it happens after the checks below (the test then fails, with this cause)
    test.info().annotations.push({ type: 'Google Maps', description: 'OverQuotaMapError: the Maps API key is over quota' });
  });

  return {
    get overQuota() {
      return overQuota;
    },
    /**
     * Waits until the map really works (its tiles are drawn) or Google gave up, and skips the test if it was
     * the quota. `.gm-style` alone is not enough: Google draws it first and replaces it with the error later.
     */
    async mapReadyOrSkip() {
      const tiles = page.locator('.gm-style img');
      const failed = page.locator('.gm-err-container');
      await expect(tiles.first().or(failed)).toBeAttached({ timeout: 30_000 });
      if (await failed.count()) {
        // Same screen for every Maps error: only the console says whether it was the quota
        await expect
          .poll(() => overQuota, { timeout: 5_000, message: 'Google Maps failed to load, and not because of the quota' })
          .toBe(true);
      }
      this.skipIfOverQuota();
    },
    skipIfOverQuota() {
      test.skip(overQuota, 'Google Maps API key over quota (OverQuotaMapError). Raise the key quota in Google Cloud.');
    },
  };
}

/** Waits until an element stops moving (e.g. a map marker while the map pans to it). */
export async function waitUntilStill(locator: Locator, timeout = 10_000) {
  let previous = '';
  await expect
    .poll(
      async () => {
        const box = await locator.boundingBox();
        const current = box ? `${Math.round(box.x)},${Math.round(box.y)}` : 'none';
        const still = current === previous && current !== 'none';
        previous = current;
        return still;
      },
      { timeout, intervals: [300] },
    )
    .toBe(true);
}
