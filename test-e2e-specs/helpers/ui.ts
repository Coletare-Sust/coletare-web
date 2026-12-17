import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Locators shared by several specs.
 *
 * The login form is located by the inputs' `name` (set by react-hook-form's `register`) instead of their
 * placeholder: the redesigned login page on `main` changed the placeholders ("Insira seu email" became
 * "voce@prefeitura.gov.br") but kept the field names, so these locators work on both versions.
 */
export function loginForm(page: Page) {
  return {
    email: page.locator('form input[name="email"]'),
    password: page.locator('form input[name="password"]'),
    submit: page.locator('form button[type="submit"]'),
  };
}

/** The error toast (react-toastify), optionally with the given text. */
export function errorToast(page: Page, text?: string | RegExp) {
  const toast = page.locator('.Toastify__toast--error');
  return text ? toast.filter({ hasText: text }) : toast;
}

/** The success toast (react-toastify), optionally with the given text. */
export function successToast(page: Page, text?: string | RegExp) {
  const toast = page.locator('.Toastify__toast--success');
  return text ? toast.filter({ hasText: text }) : toast;
}

/**
 * Records every `alert()` / `confirm()` / `prompt()` the page opens and dismisses it.
 * An injected script that runs shows up here, so a spec can assert the list stays empty.
 */
export function collectDialogs(page: Page) {
  const dialogs: string[] = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(`${dialog.type()}: ${dialog.message()}`);
    await dialog.dismiss();
  });
  return dialogs;
}

/**
 * The app's Select (src/components/atoms/Select, Radix) replaced the native <select> on `main`: its trigger is a
 * `combobox` and the choices are `option`s in a popup, so `selectOption()` no longer works. Opens the trigger,
 * picks the option by its visible label and waits for the popup to close.
 */
export async function chooseOption(page: Page, trigger: Locator, label: string | RegExp) {
  await trigger.click();
  await page.getByRole('option', typeof label === 'string' ? { name: label, exact: true } : { name: label }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

/** A Select that has no aria-label, found by the <label> text shown next to it (same wrapper element). */
export function selectByLabelText(page: Page, labelText: string) {
  return page.getByText(labelText, { exact: true }).locator('xpath=..').getByRole('combobox');
}

/**
 * Platform admin's city picker in the filter bar (a Select). The route search next to it is also a
 * `combobox` (a Popover button); only Radix Select triggers carry aria-autocomplete="none".
 */
export function cityPicker(page: Page) {
  return page.locator('form [role="combobox"][aria-autocomplete="none"]').first();
}
