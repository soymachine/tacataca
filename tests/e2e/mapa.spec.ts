import { expect, test } from '@playwright/test';
import { open } from './bot';

test('el minimapa sigue a Eusebio y con M se abre entero y para la partida', async ({ page }) => {
  const errors = await open(page, 7, { monday: true });
  await expect(page.locator('.minimap')).toBeVisible();
  await expect(page.locator('.minimap .mark[data-id=toilet]')).toHaveCount(1);
  const view = () => page.locator('.minimap .plan').getAttribute('viewBox');
  const before = await view();
  await page.evaluate(() => window.__tacataca.moveTo(27, 0));
  await expect.poll(view).not.toBe(before);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'captures/minimapa.png' });

  await page.keyboard.press('KeyM');
  await expect(page.locator('.bigmap')).toBeVisible();
  await expect(page.locator('.bigmap .legend li')).not.toHaveCount(0);
  const time = () => page.evaluate(() => window.__tacataca.state.time);
  await page.waitForTimeout(300);
  const paused = await time();
  await page.waitForTimeout(500);
  expect(await time()).toBe(paused);
  await page.screenshot({ path: 'captures/plano.png' });

  await page.keyboard.press('Escape');
  await expect(page.locator('.bigmap')).toBeHidden();
  await expect.poll(time).toBeGreaterThan(paused);
  await page.locator('.minimap').click();
  await expect(page.locator('.bigmap')).toBeVisible();
  await page.locator('.bigmap').click();
  await expect(page.locator('.bigmap')).toBeHidden();
  expect(errors).toEqual([]);
});

test('en plena discusión no se puede abrir', async ({ page }) => {
  await open(page, 7, { monday: true });
  await page.evaluate(() => window.__tacataca.moveTo(17.4, -1.2));
  await expect(page.locator('.hud.duelling')).toHaveCount(1);
  await page.keyboard.press('KeyM');
  await expect(page.locator('.bigmap')).toBeHidden();
});
