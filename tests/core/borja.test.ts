import { describe, expect, it } from 'vitest';
import { stepBorja } from '../../src/core/borja';
import { createGame, type GameState } from '../../src/core/player';
import type { GameEvent, Vec2 } from '../../src/core/types';
import { EMPTY_WORLD } from '../../src/core/world';
import { mondayLevel, wayThrough } from '../../src/data/level';
import { defaultTuning } from '../../src/data/tuning';

const t = defaultTuning();
const DT = 1 / 60;
const way = wayThrough(mondayLevel);
const far = { x: 45, z: 0 };
const start = (): GameState => {
  const s = createGame(1, t, { ...EMPTY_WORLD, day: { stations: [] }, borja: mondayLevel.borja! });
  s.denture = 'own';
  return s;
};
const run = (s: GameState, at: Vec2, seconds: number): string[] => {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) events.push(...stepBorja(s, at, way, t, DT));
  return events.map((e) => e.type);
};
const money = (s: GameState): number => Math.round(s.day?.inheritance ?? 0);

describe('Borja', () => {
  it('entra, registra y se va con los bolsillos llenos si nadie vuelve', () => {
    const s = start();
    expect(run(s, far, t.borjaArrives + 15)).toEqual(['borjaComes', 'borjaSearches']);
    expect(money(s)).toBeLessThan(t.inheritanceStart);
    expect(run(s, far, t.borjaPockets / t.borjaSteals + 15)).toEqual(['borjaLeaves', 'borjaGone']);
    expect(money(s)).toBeCloseTo(t.inheritanceStart - t.borjaPockets, -2);
  });

  it('si lo pillas lo devuelve todo', () => {
    const s = start();
    run(s, far, t.borjaArrives + 25);
    expect(money(s)).toBeLessThan(t.inheritanceStart);
    expect(run(s, { x: s.borja!.x + 0.5, z: s.borja!.z }, 0.1)).toEqual(['borjaCaught']);
    expect(money(s)).toBe(t.inheritanceStart);
  });

  it('desde el otro lado del tabique no vale', () => {
    const s = start();
    run(s, far, t.borjaArrives + 25);
    Object.assign(s.borja!, { x: 2, z: -2.9 });
    expect(run(s, { x: 2, z: -1.9 }, DT)).toEqual([]);
  });

  it('rodea los muebles en vez de atravesarlos', () => {
    for (const at of [{ x: 34, z: -6.5 }, { x: 40.2, z: -7 }, { x: 29.5, z: -7.2 }, { x: 13.3, z: -6.6 }, { x: 21, z: -6.3 }]) {
      const s = start();
      s.denture = 'gold';
      const b = s.borja!;
      for (let i = 0; i < 90 * 60 && s.denture === 'gold'; i++) {
        stepBorja(s, at, way, t, DT);
        for (const f of mondayLevel.furniture) {
          const [sx, , sz] = mondayLevel.furnitureSizes[f.type];
          expect(Math.abs(b.x - f.x) < sx / 2 && Math.abs(b.z - f.z) < sz / 2).toBe(false);
        }
      }
      expect(s.denture).toBe('none');
    }
  });

  it('la dentadura de caballo lo espanta de lejos', () => {
    const s = start();
    run(s, far, t.borjaArrives + 25);
    s.denture = 'horse';
    expect(run(s, { x: s.borja!.x, z: s.borja!.z + 2.5 }, DT)).toEqual(['borjaCaught']);
  });

  it('con la de oro te persigue por toda la residencia, y se puede recuperar', () => {
    const s = start();
    s.denture = 'gold';
    const at = { x: 34, z: -6.5 };
    expect(run(s, at, 60)).toEqual(['borjaComes', 'borjaChases', 'goldStolen', 'borjaGone']);
    expect(s.denture).toBe('none');
    const again = start();
    again.denture = 'gold';
    while (again.denture === 'gold') run(again, at, DT);
    run(again, far, t.borjaHeadStart + 0.1);
    expect(run(again, { x: again.borja!.x, z: again.borja!.z + 0.5 }, DT)).toEqual(['borjaCaught']);
    expect(again.items.some((i) => i.denture === 'gold')).toBe(true);
  });
});
