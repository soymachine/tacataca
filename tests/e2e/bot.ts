import { expect, type Page } from '@playwright/test';
import type { GameState } from '../../src/core/player';
import type { Tuning } from '../../src/core/tuning';
import type { Level } from '../../src/data/level';
import { decide, type Style } from '../decide';

export interface Debug {
  readonly state: GameState;
  readonly position: { x: number; z: number };
  readonly beat: number;
  readonly props: { type: string; x: number; y: number; z: number }[];
  moveTo(x: number, z: number): void;
  tuning: Tuning;
  level: Level;
}

declare global {
  interface Window {
    __tacataca: Debug;
  }
}

export async function open(page: Page, seed = 7, options: { closeup?: boolean; monday?: boolean } = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`./?debug&seed=${seed}${options.monday ? '' : '&pasillo'}`);
  await page.locator('.how').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('.title').waitFor({ state: 'hidden' });
  if (!options.closeup) {
    await expect(async () => {
      await page.keyboard.press('Enter');
      await expect(page.locator('.hud.close')).toHaveCount(0, { timeout: 150 });
    }).toPass();
  }
  return errors;
}

/** Juega pulsando teclas dentro de la página, como una persona. */
export async function startBot(page: Page, style: Style): Promise<void> {
  await page.evaluate(
    ({ source, style }) => {
      const g = window.__tacataca;
      const decideHere = new Function(`return (${source})`)() as typeof decide;
      const memory = { resting: false, lane: 0 };
      const held = new Set<string>();
      const press = (code: string, on: boolean): void => {
        if (held.has(code) === on) return;
        if (on) held.add(code);
        else held.delete(code);
        window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }));
      };
      let lastBeat = -1;
      window.setInterval(() => {
        if (g.state.phase !== 'playing') return;
        const { move, rush } = decideHere({ state: g.state, position: g.position, props: g.props, length: g.level.length }, memory, style);
        press('KeyD', move.x > 0.5);
        press('KeyA', move.x < -0.5);
        press('KeyS', move.z > 0.5);
        press('KeyW', move.z < -0.5);
        press('ShiftLeft', rush);
        const beat = Math.round(g.beat);
        if (style === 'rhythm' && beat > lastBeat && Math.abs(g.beat - beat) < 0.08) {
          lastBeat = beat;
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
        }
      }, 8);
    },
    { source: decide.toString(), style },
  );
}
