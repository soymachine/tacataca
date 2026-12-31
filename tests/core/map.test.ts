import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/core/player';
import { hallwayLevel, mondayLevel } from '../../src/data/level';
import { mapBounds, mapMarks } from '../../src/data/map';
import { defaultTuning } from '../../src/data/tuning';

const t = defaultTuning();
const start = () => createGame(1, t, mondayLevel);
const ids = (s: ReturnType<typeof start>, x: number, z: number): string[] => mapMarks(mondayLevel, s, { x, z }).map((m) => m.id);

describe('mapa', () => {
  it('abarca todas las zonas', () => {
    expect(mapBounds(mondayLevel)).toEqual({ x0: 0, x1: 48.5, z0: -8, z1: 2.4 });
    expect(mapBounds(hallwayLevel).z0).toBe(-hallwayLevel.halfWidth);
  });

  it('marca los recados pendientes, y la cama solo al final', () => {
    const s = start();
    expect(ids(s, 4, -5)).toEqual(expect.arrayContaining(['teeth', 'breakfast', 'toilet']));
    expect(ids(s, 4, -5)).not.toContain('bed');
    Object.assign(s.day!.tasks, { breakfast: 'done', toilet: 'done' });
    expect(ids(s, 4, -5)).toContain('bed');
    expect(ids(s, 4, -5)).not.toContain('breakfast');
  });

  it('no chiva dónde está Remedios si no estás en su zona', () => {
    const s = start();
    expect(ids(s, 4, -5)).not.toContain('nurse');
    expect(ids(s, 10, 0)).toContain('nurse');
  });

  it('Borja solo sale desde lejos mientras registra', () => {
    const s = start();
    Object.assign(s.borja!, { mode: 'coming', x: 5.6, z: -6.2 });
    expect(ids(s, 40, 0)).not.toContain('borja');
    s.borja!.mode = 'searching';
    expect(ids(s, 40, 0)).toContain('borja');
    s.borja!.mode = 'away';
    expect(ids(s, 5, -5)).not.toContain('borja');
  });
});
