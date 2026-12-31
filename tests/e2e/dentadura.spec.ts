import { expect, test } from '@playwright/test';
import { open } from './bot';

test('despiertas en primer plano con la de otro, y la partida espera', async ({ page }) => {
  const errors = await open(page, 7, { closeup: true });
  await expect(page.locator('.closeup > strong')).toContainText('Dentadura');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'captures/despertar.png' });
  expect(await page.evaluate(() => window.__tacataca.state.time)).toBe(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('.hud.close')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__tacataca.state.time)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('E en el vaso recupera la tuya', async ({ page }) => {
  const errors = await open(page);
  const before = await page.evaluate(() => {
    const g = window.__tacataca;
    const glass = g.state.items.find((i) => i.denture === 'own');
    if (glass) g.moveTo(glass.x, glass.z * 0.6);
    return g.state.denture;
  });
  expect(before).not.toBe('own');
  await expect(page.locator('.offer.show')).toContainText('dientes');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hud.close .closeup > strong')).toHaveText('Tu dentadura');
  await expect(page.locator('.hud.close')).toHaveCount(0);
  await expect(page.locator('.teeth')).toHaveText('Tu dentadura');
  await expect(page.locator('.teeth-away')).toBeEmpty();
  expect(errors).toEqual([]);
});

test('la enorme sale volando al correr', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    const g = window.__tacataca;
    g.state.denture = 'huge';
    g.tuning.hugeHoldSeconds = 0.6;
  });
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyD');
  await expect(page.locator('.teeth')).toHaveText('Sin dentadura');
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'captures/dentadura-volando.png' });
  expect(errors).toEqual([]);
});
