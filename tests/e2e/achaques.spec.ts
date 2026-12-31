import { expect, test } from '@playwright/test';
import { open } from './bot';

test('parado cuenta una batallita, se duerme y se despierta al andar', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await page.evaluate(() => Object.assign(window.__tacataca.tuning, { storyAfter: 1, storyLineSeconds: 1 }));
  await expect(page.locator('.speech.mine.show')).not.toBeEmpty();
  await expect(page.locator('.speech.mine.show')).toContainText('Zzz', { timeout: 30_000 });
  await page.screenshot({ path: 'captures/dormido.png' });
  await page.keyboard.down('KeyD');
  await expect.poll(() => page.evaluate(() => window.__tacataca.state.quirks!.asleep)).toBe(false);
  await page.keyboard.up('KeyD');
  expect(errors).toEqual([]);
});

test('la rodilla anuncia lluvia, y a Remedios le llega el olor', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await page.evaluate(() => {
    const g = window.__tacataca;
    g.state.denture = 'own';
    g.moveTo(3, 1);
    Object.assign(g.state.quirks!, { knee: 0.2, gas: 90 });
  });
  await page.keyboard.down('KeyD');
  await expect(page.locator('.speech.mine.show')).toContainText('rodilla', { timeout: 20_000 });
  await page.evaluate(() => {
    const g = window.__tacataca;
    const { nurse } = g.state;
    g.moveTo(nurse!.x - 2, 0.6);
    g.state.quirks!.gas = 0.1;
  });
  await expect(page.locator('.speech.nurse.show')).not.toBeEmpty({ timeout: 20_000 });
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__tacataca.state.nurse!.calm)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
