import { Page } from '@playwright/test';

/**
 * Navigates an open react-day-picker calendar back to the given month.
 *
 * The date picker opens on the *current* month, so a spec that hard-codes "click previous
 * month N times" silently breaks as the calendar date moves on. Compute N from today instead.
 *
 * @param month 1-12
 */
export async function goToCalendarMonth(page: Page, year: number, month: number) {
  const today = new Date();
  const monthsBack = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month);

  if (monthsBack < 0) {
    throw new Error(`goToCalendarMonth only navigates to past months (got ${month}/${year})`);
  }

  for (let i = 0; i < monthsBack; i += 1) {
    await page.getByRole('button', { name: 'Go to previous month' }).click();
  }
}
