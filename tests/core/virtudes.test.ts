import { describe, expect, it } from 'vitest';
import { createGame, type GameState } from '../../src/core/player';
import { INSULTS, reply, REPLIES, stepVirtudes, type Reply } from '../../src/core/virtudes';
import { EMPTY_WORLD } from '../../src/core/world';
import { defaultTuning } from '../../src/data/tuning';
import es from '../../src/locales/es.json';

const t = defaultTuning();
const here = { x: 0, z: 0 };
const insulted = (seed = 1): GameState => {
  const s = createGame(seed, t, { ...EMPTY_WORLD, day: { stations: [] }, virtudes: here });
  expect(stepVirtudes(s, { x: 9, z: 0 }, t, 0.1)).toEqual([]);
  expect(stepVirtudes(s, here, t, 0.1)[0]?.type).toBe('insult');
  return s;
};
const answer = (s: GameState, kind: Reply): void => {
  const duel = s.virtudes?.duel;
  if (duel) reply(s, duel.order.indexOf(REPLIES.indexOf(kind as 'good')), t);
};
const dignity = (s: GameState): number => s.day?.dignity ?? 0;

describe('Doña Virtudes', () => {
  it('una buena réplica sube la dignidad y una mala la baja', () => {
    const good = insulted();
    answer(good, 'good');
    expect(dignity(good)).toBeCloseTo(t.dignityStart + t.dignityReply);
    const bad = insulted();
    answer(bad, 'bad');
    expect(dignity(bad)).toBeCloseTo(t.dignityStart - t.dignityInsult);
    // Solo vale la primera.
    answer(bad, 'good');
    expect(dignity(bad)).toBeCloseTo(t.dignityStart - t.dignityInsult);
  });

  it('callarse cuenta como perder, y luego te deja en paz un rato', () => {
    const s = insulted();
    s.motionTime = t.duelSeconds;
    expect(stepVirtudes(s, here, t, 0.1)).toEqual([{ type: 'reply', answer: 'late' }]);
    s.motionTime = t.duelReactSeconds;
    stepVirtudes(s, here, t, 0.1);
    expect(s.motion).toBe('upright');
    expect(stepVirtudes(s, here, t, 0.1)).toEqual([]);
  });

  it('a ritmo de tacataca no le da tiempo a decir nada', () => {
    const s = createGame(1, t, { ...EMPTY_WORLD, day: { stations: [] }, virtudes: here });
    s.rhythm.turbo = true;
    expect(stepVirtudes(s, here, t, 0.1)).toEqual([]);
  });

  it('la buena no sale siempre en el mismo hueco, y hay texto para todos', () => {
    const slots = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => insulted(seed).virtudes?.duel?.order.indexOf(0)));
    expect(slots.size).toBe(3);
    for (let i = 0; i < INSULTS; i++) expect((es as Record<string, unknown>)[`duel.${i}`]).toHaveLength(4);
  });
});
