import { describe, expect, it } from 'vitest';
import { createGame, step, tapWalker, type GameState } from '../../src/core/player';
import { stepDay, useStation } from '../../src/core/day';
import { stepQuirks, STORIES, STORY_LINES } from '../../src/core/quirks';
import type { GameEvent, PlayerInput } from '../../src/core/types';
import { EMPTY_WORLD } from '../../src/core/world';
import { defaultTuning } from '../../src/data/tuning';
import es from '../../src/locales/es.json';

const DT = 1 / 60;
const t = defaultTuning();
const still: PlayerInput = { move: { x: 0, z: 0 }, rush: false };
const walk: PlayerInput = { move: { x: 1, z: 0 }, rush: false };
const far = { x: 500, z: 0 };
const start = (seed = 1): GameState => {
  const seat = { x: 0, z: 0, heading: 0 };
  const s = createGame(seed, t, { ...EMPTY_WORLD, nurse: { x0: 0, x1: 10, z: 0 }, day: { stations: [{ id: 'breakfast', x: 0, z: 0, seat }] } });
  s.bladder = 0;
  return s;
};
const run = (s: GameState, input: PlayerInput, seconds: number, at = far): GameEvent[] => {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    events.push(...step(s, input, 'floor', 0, t, DT), ...stepDay(s, t), ...stepQuirks(s, input, at, t, DT));
    s.bladder = Math.min(s.bladder, 0.5);
  }
  return events;
};
const only = (events: GameEvent[], ...types: GameEvent['type'][]): GameEvent[] => events.filter((e) => types.includes(e.type));
const untilAsleep = t.storyAfter + STORY_LINES * t.storyLineSeconds + 0.1;

describe('cosas de la edad', () => {
  it('parado cuenta una batallita entera y se duerme', () => {
    const s = start();
    const events = only(run(s, still, untilAsleep), 'story', 'doze');
    expect(events.map((e) => e.type)).toEqual([...Array(STORY_LINES).fill('story'), 'doze']);
    expect(s.quirks?.asleep).toBe(true);
    expect(only(run(s, still, t.snoreSeconds * 3), 'snore').length).toBeGreaterThanOrEqual(2);
  });

  it('se despierta al andar o al dar un golpe de andador, y obedece al momento', () => {
    const s = start();
    run(s, still, untilAsleep);
    expect(only(run(s, walk, DT), 'wake')).toHaveLength(1);
    run(s, walk, 0.5);
    expect(s.vel.x).toBeGreaterThan(0.3);
    const other = start();
    run(other, still, untilAsleep);
    tapWalker(other, 3, t);
    expect(only(run(other, still, DT), 'wake')).toHaveLength(1);
  });

  it('pararse a recobrar el equilibrio no lo duerme, y con la vejiga llena tampoco', () => {
    const s = start();
    expect(only(run(s, still, t.storyAfter - 0.5), 'story')).toHaveLength(0);
    s.bladder = 0.85;
    for (let i = 0; i < untilAsleep * 60; i++) expect(stepQuirks(s, still, far, t, DT)).toEqual([]);
  });

  it('no repite batallita hasta contarlas todas', () => {
    const s = start();
    const told = Array.from({ length: STORIES }, () => {
      const [first] = only(run(s, still, t.storyAfter + 0.1), 'story');
      run(s, walk, 0.1);
      return first?.type === 'story' ? first.story : -1;
    });
    expect([...told].sort()).toEqual(Array.from({ length: STORIES }, (_, i) => i));
  });

  it('la rodilla cruje una vez y después llueve', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const events = only(run(start(seed), walk, 120), 'kneeCreak', 'rain');
      expect(events.map((e) => e.type)).toEqual(['kneeCreak', 'rain']);
    }
  });

  it('el desayuno se nota enseguida', () => {
    const s = start();
    useStation(s, { x: 0, z: 0 }, t);
    run(s, still, t.breakfastSeconds * t.badTeethChew + 0.2);
    expect(only(run(s, walk, t.gasAfterBreakfast + 0.5), 'gas')).toEqual([{ type: 'gas', witness: null }]);
  });

  it('si Remedios está delante, se aparta un rato', () => {
    const s = start();
    s.quirks!.gas = 0;
    const at = { x: s.nurse!.x - 1, z: 0 };
    expect(only(run(s, walk, 0.5, at), 'gas')).toEqual([{ type: 'gas', witness: 'nurse' }]);
    expect(s.nurse?.calm).toBe(t.gasCalm);
  });

  it('en el pasillo suelto no hay nada de esto', () => {
    expect(createGame(1, t).quirks).toBeNull();
  });

  it('todas las batallitas están escritas', () => {
    const texts = es as Record<string, unknown>;
    for (let i = 0; i < STORIES; i++) expect(texts[`story.${i}`]).toHaveLength(STORY_LINES);
    expect(texts[`story.${STORIES}`]).toBeUndefined();
  });
});
