import { beforeAll, describe, expect, it } from 'vitest';
import { defaultTuning } from '../../src/data/tuning';
import { initPhysics } from '../../src/game/physics';
import type { Style } from '../decide';
import { play } from './play';

/** Con obstáculos y física. Si falla tras tocar un ajuste, el juego ha perdido su tensión. */
const SEEDS = [1, 2, 3, 4, 5, 6];
const games = (style: Style, tapError?: number) => SEEDS.map((seed) => play(seed, style, defaultTuning(), tapError));

describe('pasillo completo con los valores de fábrica', () => {
  beforeAll(initPhysics);

  it('andando sin prisa te quedas a las puertas', () => {
    for (const { state, x } of games('walk')) {
      expect(state.phase).toBe('accident');
      expect(x).toBeGreaterThan(40);
    }
  }, 30_000);

  it('corriendo sin corregir te rompes y no llegas', () => {
    for (const { state } of games('rush')) {
      expect(state.phase).not.toBe('won');
      expect(state.bones.length).toBeGreaterThan(0);
    }
  }, 30_000);

  it('alternando prisa y descanso se llega, con la vejiga apretando', () => {
    for (const { state } of games('careful')) {
      expect(state.phase).toBe('won');
      expect(state.bladder).toBeGreaterThan(0.85);
    }
  }, 30_000);

  it('con buen ritmo se llega antes que de ninguna otra forma', () => {
    for (const { state } of games('rhythm')) {
      expect(state.phase).toBe('won');
      expect(state.time).toBeLessThan(40);
    }
  }, 30_000);
});
