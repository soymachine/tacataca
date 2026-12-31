import { expect, test, type Page } from '@playwright/test';

/** Mando simulado con la distribución estándar. */
async function plug(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      index: 0, id: 'Mando de prueba', connected: true, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
}

async function set(page: Page, change: { axes?: number[]; button?: number; down?: boolean }): Promise<void> {
  await page.evaluate(({ axes, button, down }) => {
    const { pad } = window as unknown as { pad: { axes: number[]; timestamp: number; buttons: { pressed: boolean; value: number }[] } };
    if (axes) pad.axes = axes;
    if (button !== undefined) Object.assign(pad.buttons[button]!, { pressed: down, value: down ? 1 : 0 });
    pad.timestamp = performance.now();
  }, change);
}

/** Espera turnos de temporizador, no ms: con render por software un fotograma puede durar más que una pulsación. */
const ticks = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => {
    let left = 12;
    const id = window.setInterval(() => {
      if (--left > 0) return;
      window.clearInterval(id);
      done();
    }, 4);
  }));

const press = async (page: Page, button: number): Promise<void> => {
  await set(page, { button, down: true });
  await ticks(page);
  await set(page, { button, down: false });
  await ticks(page);
};
const until = (page: Page, condition: () => boolean) => page.waitForFunction(condition, null, { polling: 16, timeout: 20_000 });

test.beforeEach(async ({ page }) => {
  await plug(page);
  await page.goto('./?debug&seed=7&pasillo');
  await page.locator('.how').waitFor();
  await press(page, 0);
  await page.locator('.title').waitFor({ state: 'hidden' });
  // Otro botón se salta el primer plano de la dentadura.
  await expect(async () => {
    await press(page, 0);
    await expect(page.locator('.hud.close')).toHaveCount(0, { timeout: 150 });
  }).toPass();
});

test('stick, zona muerta, prisa con RT y salvarse con el stick contrario', async ({ page }) => {
  await set(page, { axes: [0.15, 0, 0, 0] });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__tacataca.position.x)).toBeCloseTo(1.8, 1);

  await page.evaluate(() => Object.assign(window.__tacataca.tuning, { rushSeconds: 0.8, stumbleWindow: 2 }));
  await set(page, { axes: [1, 0, 0, 0], button: 7, down: true });
  await until(page, () => window.__tacataca.state.motion === 'stumble');
  await expect(page.locator('.rescue .for-gamepad')).toBeVisible();
  const away = await page.evaluate(() => [-window.__tacataca.state.fallDir.x, -window.__tacataca.state.fallDir.z]);
  await set(page, { axes: [...away, 0, 0], button: 7, down: false });
  await until(page, () => window.__tacataca.state.motion === 'upright');
  expect(await page.evaluate(() => window.__tacataca.state.stats)).toMatchObject({ saves: 1, falls: 0 });
});

test('Start reinicia, Select abre los ajustes e Y el plano', async ({ page }) => {
  await set(page, { axes: [1, 0, 0, 0] });
  await until(page, () => window.__tacataca.position.x > 2.6);
  await set(page, { axes: [0, 0, 0, 0] });
  await press(page, 9);
  expect(await page.evaluate(() => window.__tacataca.position.x)).toBeLessThan(2.2);
  await press(page, 8);
  await expect(page.locator('.panel.show')).toBeVisible();
  await press(page, 3);
  await expect(page.locator('.bigmap')).toBeVisible();
  await press(page, 3);
  await expect(page.locator('.bigmap')).toBeHidden();
});

test('A a ritmo activa el modo tacataca, y mantenerlo pulsado no', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 225 });
  await page.evaluate(() => (window.__tacataca.tuning.beatWindow = 0.2));
  await set(page, { button: 0, down: true });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__tacataca.state.stats.bestStreak)).toBeLessThanOrEqual(1);
  await set(page, { button: 0, down: false });
  await page.evaluate(() => {
    const { pad } = window as unknown as { pad: { timestamp: number; buttons: { pressed: boolean; value: number }[] } };
    window.setInterval(() => {
      const phase = (window.__tacataca.beat + 0.5) % 1;
      const down = phase > 0.5 && phase < 0.8;
      if (pad.buttons[0]!.pressed !== down) pad.timestamp = performance.now();
      Object.assign(pad.buttons[0]!, { pressed: down, value: down ? 1 : 0 });
    }, 4);
  });
  await until(page, () => window.__tacataca.state.rhythm.turbo);
});

test('las réplicas a Doña Virtudes van con X, Y y B', async ({ page }) => {
  await page.goto('./?debug&seed=7');
  await page.locator('.how').waitFor();
  await press(page, 0);
  await expect(async () => {
    await press(page, 0);
    await expect(page.locator('.hud.close')).toHaveCount(0, { timeout: 150 });
  }).toPass();
  await page.evaluate(() => window.__tacataca.moveTo(17.4, -1.2));
  await expect(page.locator('.hud.duelling .duel li')).toHaveCount(3);
  const slot = await page.evaluate(() => window.__tacataca.state.virtudes?.duel?.order.indexOf(0) ?? -1);
  await press(page, [2, 3, 1][slot]!);
  await until(page, () => window.__tacataca.state.stats.duelsWon === 1);
});
