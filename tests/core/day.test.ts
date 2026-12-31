import { describe, expect, it } from 'vitest';
import { activitySeconds, nearestStation, stepDay, useStation, type DayPlan } from '../../src/core/day';
import { createGame, step, type GameState } from '../../src/core/player';
import type { GameEvent } from '../../src/core/types';
import { EMPTY_WORLD } from '../../src/core/world';
import { defaultTuning } from '../../src/data/tuning';

const DT = 1 / 60;
const t = defaultTuning();
const seat = { x: 0, z: 0, heading: 0 };
const plan: DayPlan = { stations: [{ id: 'bed', x: 0, z: 0, seat }, { id: 'breakfast', x: 10, z: 0, seat }, { id: 'toilet', x: 20, z: 0, seat }] };
const still = { move: { x: 0, z: 0 }, rush: false };
const start = (): GameState => {
  const s = createGame(1, t, { ...EMPTY_WORLD, day: plan });
  s.denture = 'huge';
  return s;
};
const run = (s: GameState, seconds: number): GameEvent[] => {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) events.push(...step(s, still, 'floor', 0, t, DT), ...stepDay(s, t));
  return events;
};

describe('un día', () => {
  it('no deja acostarse hasta tener dos tareas, y con dos se gana', () => {
    const s = start();
    expect(nearestStation(s, { x: 0, z: 0 }, t)?.ready).toBe(false);
    expect(useStation(s, { x: 0, z: 0 }, t)).toEqual([]);
    s.denture = 'own';
    run(s, 0.1);
    useStation(s, { x: 20, z: 0 }, t);
    run(s, t.toiletSeconds + 0.1);
    expect(s.day?.tasks).toMatchObject({ teeth: 'done', toilet: 'done', breakfast: 'todo' });
    expect(s.bladder).toBeLessThan(0.01);
    useStation(s, { x: 0, z: 0 }, t);
    run(s, t.bedSeconds + 0.1);
    expect(s.phase).toBe('won');
  });

  it('el desayuno cierra, pero al que ya está sentado le dejan acabar', () => {
    const late = start();
    late.time = t.breakfastCloses;
    expect(run(late, 0.1)).toContainEqual({ type: 'taskFailed', task: 'breakfast' });
    expect(nearestStation(late, { x: 10, z: 0 }, t)?.ready).toBe(false);
    const seated = start();
    seated.time = t.breakfastCloses - 0.5;
    useStation(seated, { x: 10, z: 0 }, t);
    run(seated, activitySeconds(seated, 'breakfast', t) + 0.1);
    expect(seated.day?.tasks.breakfast).toBe('done');
  });

  it('con tus dientes se desayuna antes', () => {
    const s = start();
    const slow = activitySeconds(s, 'breakfast', t);
    s.denture = 'own';
    expect(activitySeconds(s, 'breakfast', t)).toBeLessThan(slow);
  });

  it('un accidente cuesta dignidad, y sin dignidad te mandan a la Planta 3', () => {
    const s = start();
    s.bladder = 0.9999;
    expect(run(s, 0.1)).toContainEqual({ type: 'accident' });
    expect(s.phase).toBe('playing');
    expect(s.day?.dignity).toBeCloseTo(t.dignityStart - t.dignityAccident);
    s.bladder = 0.9999;
    run(s, 0.1);
    expect(s.phase).toBe('planta3');
  });
});
