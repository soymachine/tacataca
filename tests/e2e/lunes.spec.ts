import { expect, test, type Page } from '@playwright/test';
import type { StationId } from '../../src/core/day';
import { open } from './bot';

const goTo = (page: Page, id: StationId | 'teeth'): Promise<void> =>
  page.evaluate((id) => {
    const g = window.__tacataca;
    const to = id === 'teeth' ? g.state.items.find((i) => i.denture === 'own') : g.level.day?.stations.find((p) => p.id === id);
    if (to) g.moveTo(to.x, to.z);
  }, id);

test('el lunes se juega entero: dientes, desayuno, baño y siesta', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await expect(page.locator('.tasks li')).toHaveCount(3);
  await goTo(page, 'bed');
  await expect(page.locator('.offer.show.waiting')).toContainText('Aún no');

  await goTo(page, 'teeth');
  await expect(page.locator('.offer.show')).toContainText('dientes');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.tasks li.done')).toHaveCount(1);
  await expect(page.locator('.hud.close')).toHaveCount(0);

  await goTo(page, 'breakfast');
  await expect(page.locator('.offer.show')).toContainText('Desayunar');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'captures/desayuno.png' });
  await expect(page.locator('.tasks li.done')).toHaveCount(2, { timeout: 20_000 });

  await goTo(page, 'toilet');
  await expect(page.locator('.offer.show')).toContainText('trono');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.tasks li.done')).toHaveCount(3, { timeout: 20_000 });
  expect(await page.evaluate(() => window.__tacataca.state.bladder)).toBeLessThan(0.1);

  await goTo(page, 'bed');
  await expect(page.locator('.offer.show')).toContainText('siesta');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.speech.show:not(.nurse, .virtudes, .borja)')).toHaveText('Un día más, un día menos.', { timeout: 20_000 });
  await expect(page.locator('.result.show')).toContainText('Lunes redondo', { timeout: 20_000 });
  await page.screenshot({ path: 'captures/lunes-superado.png' });
  expect(errors).toEqual([]);
});

test('se sale de la habitación andando por la puerta, y los tabiques paran', async ({ page }) => {
  await open(page, 7, { monday: true });
  await page.evaluate(() => window.__tacataca.moveTo(6.5, -4));
  await page.keyboard.down('KeyS');
  await expect(page.locator('.distance')).toHaveText('PASILLO', { timeout: 20_000 });
  await page.keyboard.up('KeyS');
  await page.evaluate(() => window.__tacataca.moveTo(3, -3.4));
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => window.__tacataca.position.z)).toBeLessThan(-2.6);
});
