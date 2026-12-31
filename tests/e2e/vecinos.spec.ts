import { expect, test } from '@playwright/test';
import { open } from './bot';

test('la versión se ve en la portada y jugando', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.title .version')).toHaveText(/^Versión 0\.\d+\.\d+ \([0-9a-f]{7}\)$/);
  await open(page, 7, { monday: true });
  await expect(page.locator('.keys .version')).toHaveText(/^Versión 0\.\d+\.\d+$/);
});

test('Doña Virtudes insulta al pasar y se le contesta con 1, 2 o 3', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await page.evaluate(() => window.__tacataca.moveTo(17.4, -1.2));
  await expect(page.locator('.hud.duelling .duel li')).toHaveCount(3);
  await expect(page.locator('.speech.virtudes.show')).not.toBeEmpty();
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'captures/virtudes.png' });
  const before = await page.evaluate(() => window.__tacataca.state.day!.dignity);
  const good = await page.evaluate(() => window.__tacataca.state.virtudes!.duel!.order.indexOf(0) + 1);
  await page.keyboard.press(`Digit${good}`);
  await expect(page.locator('.hud.duelling')).toHaveCount(0);
  expect(await page.evaluate(() => window.__tacataca.state.day!.dignity)).toBeGreaterThan(before);
  await expect.poll(() => page.evaluate(() => window.__tacataca.state.motion)).toBe('upright');
  expect(errors).toEqual([]);
});

test('Borja vacía la cartilla hasta que lo pillas', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await page.evaluate(() => {
    const g = window.__tacataca;
    g.state.denture = 'own';
    g.moveTo(9, 1);
    Object.assign(g.state.borja!, { x: 6.5, z: -5, wait: 0, mode: 'coming' });
  });
  await expect(page.locator('.alert.show')).toBeVisible();
  await expect(page.locator('.inheritance.robbing')).toContainText('9.');
  await page.evaluate(() => window.__tacataca.moveTo(5.6, -5));
  await expect(page.locator('.speech.borja.show')).toBeVisible();
  await expect(page.locator('.inheritance')).toHaveText('Herencia: 10.000 €');
  await page.screenshot({ path: 'captures/borja.png' });
  expect(errors).toEqual([]);
});
