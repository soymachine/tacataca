import { describe, expect, it } from 'vitest';
import { stepDenture, WRONG_DENTURES } from '../../src/core/denture';
import { createGame } from '../../src/core/player';
import { grab, type WorldPlan } from '../../src/core/world';
import { defaultTuning } from '../../src/data/tuning';

const t = defaultTuning();
const DT = 1 / 60;
const spots = [{ x: 3, z: 0 }, { x: 8, z: 1 }];
const plan: WorldPlan = { items: [], nurse: null, dentureSpots: spots };
const bounds = { x0: 0, x1: 20, z0: -2.4, z1: 2.4 };
const rush = { move: { x: 1, z: 0 }, rush: true };

describe('dentadura', () => {
  it('nunca amaneces con la tuya, y siempre está en algún vaso', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const s = createGame(seed, t, plan);
      seen.add(s.denture);
      const own = s.items.filter((i) => i.denture === 'own');
      expect(own).toHaveLength(1);
      expect(spots.some((p) => p.x === own[0]?.x)).toBe(true);
      expect(createGame(seed, t, plan).denture).toBe(s.denture);
    }
    expect([...seen].sort()).toEqual([...WRONG_DENTURES].sort());
  });

  it('al cambiarla dejas la otra en el vaso', () => {
    const s = createGame(1, t, plan);
    const before = s.denture;
    const glass = s.items[0];
    if (!glass) throw new Error('sin vaso');
    expect(grab(s, glass, t)).toEqual([{ type: 'grab', item: 'denture', denture: 'own' }]);
    expect(s.denture).toBe('own');
    expect(s.items.map((i) => i.denture)).toEqual([before]);
  });

  const run = (seconds: number, x = 5) => {
    const s = createGame(1, t);
    s.denture = 'huge';
    const events = [];
    for (let i = 0; i < seconds * 60; i++) events.push(...stepDenture(s, rush, { x, z: 0 }, bounds, t, DT));
    return { s, events };
  };

  it('la enorme sale volando si corres demasiado seguido', () => {
    expect(run(t.hugeHoldSeconds * 0.9).events).toEqual([]);
    const { s, events } = run(t.hugeHoldSeconds + 0.1);
    expect(events).toEqual([{ type: 'dentureLost' }]);
    expect(s.denture).toBe('none');
    expect(s.items[0]).toMatchObject({ denture: 'huge', loose: true, x: 5 + t.hugeFlight });
  });

  it('no se pierde fuera del pasillo, y se puede recoger', () => {
    const { s } = run(t.hugeHoldSeconds + 0.1, 19.8);
    const item = s.items[0];
    if (!item) throw new Error('sin dentadura');
    expect(item.x).toBeLessThan(bounds.x1);
    grab(s, item, t);
    expect(s.denture).toBe('huge');
    expect(s.items).toEqual([]);
  });
});
