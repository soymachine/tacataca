import { expect, test, type Page } from '@playwright/test';
import { open } from './bot';

const state = (page: Page) => page.evaluate(() => {
  const s = window.__tacataca.state;
  return { support: s.support, diaper: s.diaper, motion: s.motion, scoldings: s.stats.scoldings, phase: s.phase };
});

test('E cambia el andador por el bastón y se puede volver atrás', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.__tacataca.moveTo(16.2, -1.0));
  await expect(page.locator('.offer.show')).toContainText('bastón');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).support).toBe('cane');
  await expect(page.locator('.offer.show')).toContainText('andador');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'captures/baston.png' });
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).support).toBe('walker');
  expect(errors).toEqual([]);
});

test('el pañal salva de un accidente', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.__tacataca.moveTo(20.0, 1.0));
  await expect(page.locator('.offer.show')).toContainText('pañal');
  await page.screenshot({ path: 'captures/panal.png' });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.diaper')).toContainText('Pañal puesto');
  await page.evaluate(() => (window.__tacataca.state.bladder = 0.9999));
  await expect.poll(async () => (await state(page)).diaper).toBe('wet');
  expect((await state(page)).phase).toBe('playing');
  expect(errors).toEqual([]);
});

test('Remedios para a quien corre, y andando no', async ({ page }) => {
  const errors = await open(page);
  // Viene de frente por su tramo; él entra por delante de ella.
  const meet = () => page.evaluate(() => {
    window.__tacataca.moveTo(32.2, 0.5);
    const { nurse } = window.__tacataca.state;
    if (nurse) Object.assign(nurse, { x: 37, facing: -1 });
  });
  await meet();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  expect((await state(page)).scoldings).toBe(0);
  // Quieto durante la captura: si no, le da tiempo a pasar de largo.
  await page.keyboard.up('KeyD');
  await page.screenshot({ path: 'captures/remedios-ronda.png' });
  // La captura tarda lo que quiera y ella sigue andando: se vuelven a colocar.
  await meet();
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await state(page)).motion).toBe('held');
  await expect(page.locator('.speech.nurse.show')).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'captures/remedios-bronca.png' });
  await page.keyboard.up('ShiftLeft');
  await expect.poll(async () => (await state(page)).motion).toBe('upright');
  expect((await state(page)).scoldings).toBe(1);
  expect(errors).toEqual([]);
});
