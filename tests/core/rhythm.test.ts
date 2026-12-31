import { describe, expect, it } from 'vitest';
import { createRhythm, missedBeat, tap } from '../../src/core/rhythm';
import { defaultTuning } from '../../src/data/tuning';

const t = defaultTuning();
const windowBeats = (t.beatWindow * t.bpm) / 60;

describe('ritmo del andador', () => {
  it('cuatro golpes seguidos activan el modo tacataca', () => {
    const r = createRhythm();
    expect([5, 6, 7, 8].map((b) => tap(r, b + 0.05, t))).toEqual(['hit', 'hit', 'hit', 'turbo']);
    expect(r.turbo).toBe(true);
  });

  it('acepta golpes adelantados y atrasados dentro del margen', () => {
    const r = createRhythm();
    expect(tap(r, 10 - windowBeats * 0.95, t)).toBe('hit');
    expect(tap(r, 11 + windowBeats * 0.95, t)).toBe('hit');
    expect(r.streak).toBe(2);
  });

  it('un golpe a destiempo corta la racha y el modo', () => {
    const r = createRhythm();
    for (const b of [1, 2, 3, 4]) tap(r, b, t);
    expect(tap(r, 4.5, t)).toBe('miss');
    expect(r).toMatchObject({ streak: 0, turbo: false });
  });

  it('dejar pasar un pulso corta la racha, pero solo pasado el margen', () => {
    const r = createRhythm();
    tap(r, 1, t);
    expect(missedBeat(r, 2 + windowBeats * 0.9, t)).toBe(false);
    expect(missedBeat(r, 2 + windowBeats * 1.1, t)).toBe(true);
    expect(r.streak).toBe(0);
  });

  it('aporrear la tecla no funciona', () => {
    const r = createRhythm();
    for (let b = 1; b < 12; b += 0.08) tap(r, b, t);
    expect(r.turbo).toBe(false);
  });
});
