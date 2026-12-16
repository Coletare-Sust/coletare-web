// Collaborator profile photo (src/components/molecules/ImageUploadInput + utils/getCroppedImg), used on
// /cadastrar-colaborador: pick a file, crop/zoom it in a dialog, keep the cropped result as the preview and send it
// with the registration. The registration POST is stubbed so no real collaborator is created.

import { test, expect } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { generateCpf, uniqueName } from '../helpers/data';
import { stubApi } from '../helpers/stub';

const PHOTO = `${process.cwd()}/public/vehicle.png`;

test.describe('Foto do colaborador (crop)', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page);
    await page.goto('/cadastrar-colaborador');
    await expect(page.getByAltText('Profile')).toBeVisible({ timeout: 30_000 });
  });

  const choosePhoto = (page: import('@playwright/test').Page) => page.locator('input[type="file"]').setInputFiles(PHOTO);

  test('starts with the default avatar and no dialog', async ({ page }) => {
    await expect(page.getByAltText('Profile')).toHaveAttribute('src', /collaborator/);
    await expect(page.getByText('Ajustar foto de perfil')).toHaveCount(0);
  });

  test('choosing a file opens the crop dialog with a zoom control', async ({ page }) => {
    await choosePhoto(page);

    await expect(page.getByText('Ajustar foto de perfil')).toBeVisible();
    await expect(page.getByText('Zoom', { exact: true })).toBeVisible();
    const zoom = page.locator('input[type="range"]');
    await zoom.fill('2');
    await expect(zoom).toHaveValue('2');
  });

  test('cancelling the dialog keeps the default avatar', async ({ page }) => {
    await choosePhoto(page);
    await expect(page.getByText('Ajustar foto de perfil')).toBeVisible();

    await page.getByRole('button', { name: 'Cancelar' }).click();

    await expect(page.getByText('Ajustar foto de perfil')).toHaveCount(0);
    await expect(page.getByAltText('Profile')).toHaveAttribute('src', /collaborator/);
  });

  test('saving crops the image into the avatar preview', async ({ page }) => {
    await choosePhoto(page);
    await expect(page.getByText('Ajustar foto de perfil')).toBeVisible();
    // The cropper reports the crop area after it renders the image
    await expect(page.locator('.reactEasyCrop_Image, .reactEasyCrop_Container img').first()).toBeVisible({ timeout: 15_000 });
    await page.locator('input[type="range"]').fill('1.5');

    await page.getByRole('button', { name: 'Salvar Foto' }).click();

    await expect(page.getByText('Ajustar foto de perfil')).toHaveCount(0);
    // next/image serves the blob through its loader: the preview is no longer the default avatar
    await expect(page.getByAltText('Profile')).not.toHaveAttribute('src', /collaborator/);
  });

  const registerWithPhoto = async (page: import('@playwright/test').Page) => {
    await page.getByPlaceholder('Digite o nome do colaborador').fill(uniqueName('Colaborador Foto'));
    await page.getByPlaceholder('Digite o CPF do colaborador').fill(generateCpf());
    await choosePhoto(page);
    await expect(page.locator('.reactEasyCrop_Image, .reactEasyCrop_Container img').first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Salvar Foto' }).click();
    await expect(page.getByText('Ajustar foto de perfil')).toHaveCount(0);
    await page.getByRole('button', { name: /Cadastrar/i }).click();
    await expect(page.getByText(/Colaborador cadastrado/i)).toBeVisible();
  };

  test('registering after choosing a photo still registers the collaborator', async ({ page }) => {
    const calls = await stubApi(page, '**/auth/register/employee', { method: 'POST', status: 201 });

    await registerWithPhoto(page);

    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ cpf: expect.stringMatching(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/), cityId: expect.any(String) });
  });

  test('the cropped photo is sent with the registration as the "image" part', async ({ page }) => {
    test.fixme(
      true,
      'createUser (src/store/services/user.ts) ignores its image argument for employees and posts plain JSON to ' +
        '/auth/register/employee, so the profile photo the user crops is silently discarded.',
    );
    const calls = await stubApi(page, '**/auth/register/employee', { method: 'POST', status: 201 });

    await registerWithPhoto(page);

    expect(calls[0].raw).toContain('name="image"');
  });
});
