// spec: specs/criar-rota/editar-rota.plan.md
// seed: specs/seed.spec.ts

import { expect, test } from '../fixtures';
import { ensureLoggedIn } from '../helpers/session';
import { uniqueName } from '../helpers/data';
import { createRouteViaApi, deleteRoutesByNamePrefix, getCityId, openRouteInList } from '../helpers/routes';

test.describe('Editar rota no fluxo de criação', () => {
  // These specs drive the live Google Places autocomplete / Maps widgets, which are slow or
  // return empty results under load (e.g. an address input ending up as "undefined"). Retrying
  // only these specs absorbs that third-party flakiness without loosening the rest of the suite.
  test.describe.configure({ retries: 2 });

  test('Editar rota no fluxo de criação', async ({ page }) => {
    test.skip(
      !process.env.E2E_EMAIL || !process.env.E2E_PASSWORD,
      'E2E_EMAIL/E2E_PASSWORD não configurados.'
    );
    // Self-contained: the original spec edited a pre-existing route called "Rota Aliança 1" (and
    // renamed it), so it failed as soon as that route was gone. Create a disposable one instead.
    await ensureLoggedIn(page);
    const cityId = await getCityId(page);
    const routeName = uniqueName('Rota Editar');
    await createRouteViaApi(page, cityId, routeName);

    const editRouteButton = page.getByRole('button', { name: 'Editar rota' });
    const routeNameInput = page.getByRole('textbox', { name: 'Digite o nome para a rota' });
    const finalizeButton = page.getByRole('button', { name: 'Finalizar' });
    const editedName = `${routeName} - Editado`;
    const editedRouteButton = page.getByRole('button', { name: new RegExp(editedName) }).first();

    try {
      // 1. Acessar /rotas e abrir uma rota existente; clicar em Editar rota
      await openRouteInList(page, cityId, routeName);
      await editRouteButton.click();

      await expect(page.getByRole('heading', { name: /Editar rota/ })).toBeVisible();
      await expect(routeNameInput).toHaveValue(routeName);
      await expect(page.locator('#address-0')).toBeVisible();
      await expect(page.getByText('Adicionar mais um endereço')).toBeVisible();

      // 2. Inspecionar os endereços listados
      await expect(page.locator('#address-0')).toHaveAttribute(
        'placeholder',
        'Digite o endereço ou clique no mapa'
      );

      // 3. Abrir edição de uma rota existente
      await routeNameInput.fill(editedName);

      // 4. Alterar o valor do campo Nome (ex.: adicionar sufixo “- Editado”)
      await finalizeButton.click();
      await expect(editedRouteButton).toBeVisible();

      // 5. Abrir edição de uma rota existente
      await openRouteInList(page, cityId, editedName);
      await editRouteButton.click();
      await expect(page.getByRole('heading', { name: /Editar rota/ })).toBeVisible();

      // 6. Alternar dias de coleta (ex.: desmarcar um dia e marcar outro). Os dias são <label> com o texto.
      await page.getByText('Seg', { exact: true }).click();
      await page.getByText('Ter', { exact: true }).click();

      // 7. Alterar o período (Manhã/Tarde/Noite)
      await page.getByText('Tarde', { exact: true }).click();

      // 8. Clicar em Finalizar
      await finalizeButton.click();
      await expect(editedRouteButton).toBeVisible();
    } finally {
      await deleteRoutesByNamePrefix(page, cityId, routeName);
    }
  });
});
