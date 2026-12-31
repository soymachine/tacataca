import { expect, test, type Page } from '@playwright/test';
import type { Tuning } from '../../src/core/tuning';
import { open, startBot } from './bot';

const tune = (page: Page, values: Partial<Tuning>): Promise<void> =>
  page.evaluate((v) => void Object.assign(window.__tacataca.tuning, v), values);
const until = (page: Page, condition: () => boolean, timeout = 30_000): Promise<unknown> =>
  page.waitForFunction(condition, null, { polling: 16, timeout });

test('andar mueve a Eusebio y R reinicia al momento', async ({ page }) => {
  const errors = await open(page);
  await page.keyboard.down('KeyD');
  await until(page, () => window.__tacataca.position.x > 3);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyR');
  const after = await page.evaluate(() => ({ x: window.__tacataca.position.x, time: window.__tacataca.state.time }));
  expect(after.x).toBeCloseTo(1.8, 1);
  expect(after.time).toBeLessThan(0.5);
  expect(errors).toEqual([]);
});

test('la prisa hace tropezar y empujar al revés salva', async ({ page }) => {
  await open(page);
  await tune(page, { rushSeconds: 0.8, stumbleWindow: 2 });
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ShiftLeft');
  await until(page, () => window.__tacataca.state.motion === 'stumble');
  await page.keyboard.up('KeyD');
  const key = await page.locator('.rescue.show .for-keyboard').textContent();
  await page.keyboard.down(`Key${key}`);
  await until(page, () => window.__tacataca.state.motion === 'upright');
  expect(await page.evaluate(() => window.__tacataca.state.stats)).toMatchObject({ saves: 1, falls: 0 });
});

test('si no reaccionas te rompes un hueso y te levantas', async ({ page }) => {
  await open(page);
  await tune(page, { rushSeconds: 0.8 });
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ShiftLeft');
  await until(page, () => window.__tacataca.state.motion === 'fallen');
  await page.keyboard.up('ShiftLeft');
  await expect(page.locator('.bones li')).toHaveCount(1);
  await until(page, () => window.__tacataca.state.motion === 'upright');
});

test('cuatro golpes a ritmo activan el modo tacataca', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 225 });
  await open(page);
  // El render por software va a pocos fotogramas; se ensancha el margen, no la regla.
  await tune(page, { beatWindow: 0.2 });
  await startBot(page, 'rhythm');
  await until(page, () => window.__tacataca.state.rhythm.turbo);
  await expect(page.locator('.turbo-banner.show')).toBeVisible();
  await until(page, () => window.__tacataca.state.vel.x > window.__tacataca.tuning.rushSpeed);
});

test('se gana al llegar al baño', async ({ page }) => {
  const errors = await open(page);
  await tune(page, { walkSpeed: 3.4, rushSpeed: 4.5, bumpHit: 0, wetGrip: 1 });
  await startBot(page, 'careful');
  await until(page, () => window.__tacataca.state.phase !== 'playing', 60_000);
  await expect(page.locator('.result.show')).toHaveAttribute('data-phase', 'won');
  await page.keyboard.press('KeyR');
  await expect(page.locator('.result.show')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('si no llegas, accidente', async ({ page }) => {
  await open(page);
  await tune(page, { bladderSeconds: 5 });
  await expect(page.locator('.result.show')).toHaveAttribute('data-phase', 'accident', { timeout: 20_000 });
});

test('F1 cambia valores en marcha, los recuerda y no roba teclas', async ({ page }) => {
  await open(page);
  await page.keyboard.press('F1');
  await page.locator('#tune-walkSpeed').fill('2.5');
  expect(await page.evaluate(() => window.__tacataca.tuning.walkSpeed)).toBe(2.5);
  await page.keyboard.down('KeyD');
  await until(page, () => window.__tacataca.state.vel.x > 1.5);
  await page.reload();
  await page.locator('.how').waitFor();
  expect(await page.evaluate(() => window.__tacataca.tuning.walkSpeed)).toBe(2.5);
});
