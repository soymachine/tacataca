import { describe, expect, it } from 'vitest';
import { createGame, hasWalker, step, tapWalker } from '../../src/core/player';
import type { Denture, PlayerInput } from '../../src/core/types';
import { grab, nearestItem, stepNurse, type WorldPlan } from '../../src/core/world';
import { defaultTuning } from '../../src/data/tuning';

const t = defaultTuning();
const DT = 1 / 60;
const plan: WorldPlan = { items: [{ type: 'cane', x: 1, z: 0 }, { type: 'diaper', x: 5, z: 0 }], nurse: { x0: 10, x1: 20, z: 0 }, dentureSpots: [] };
const rush: PlayerInput = { move: { x: 1, z: 0 }, rush: true };
const still: PlayerInput = { move: { x: 0, z: 0 }, rush: false };
const game = () => createGame(1, t, plan);

describe('objetos', () => {
  it('solo se coge lo que está al alcance', () => {
    const s = game();
    expect(grab(s, { x: 3, z: 0 }, t)).toEqual([]);
    expect(nearestItem(s, { x: 1.5, z: 0 }, t)?.type).toBe('cane');
  });

  it('el bastón se cambia por el andador, y al revés', () => {
    const s = game();
    grab(s, { x: 1, z: 0 }, t);
    expect(s.support).toBe('cane');
    expect(hasWalker(s)).toBe(false);
    expect(tapWalker(s, 1, t)).toEqual([{ type: 'noWalker', reason: 'cane' }]);
    grab(s, { x: 1, z: 0 }, t);
    expect(hasWalker(s)).toBe(true);
    expect(s.items.some((i) => i.type === 'cane')).toBe(true);
  });

  it('con la muñeca rota el andador no se recupera', () => {
    const s = game();
    grab(s, { x: 1, z: 0 }, t);
    s.bones.push('wrist');
    expect(nearestItem(s, { x: 1, z: 0 }, t)).toBeNull();
  });

  it('con bastón la prisa gasta un 40 % menos', () => {
    const spent = (cane: boolean): number => {
      const s = game();
      if (cane) grab(s, { x: 1, z: 0 }, t);
      for (let i = 0; i < 60; i++) step(s, rush, 'floor', 0, t, DT);
      return 1 - s.balance;
    };
    expect(spent(true) / spent(false)).toBeCloseTo(t.caneDrain, 1);
  });

  it('el pañal absorbe una emergencia, y solo una', () => {
    const s = game();
    grab(s, { x: 5, z: 0 }, t);
    s.bladder = 0.99999;
    expect(step(s, still, 'floor', 0, t, DT)).toContainEqual({ type: 'diaperUsed' });
    expect(s.phase).toBe('playing');
    expect(s.bladder).toBeLessThan(0.01);
    s.bladder = 0.99999;
    step(s, still, 'floor', 0, t, DT);
    expect(s.phase).toBe('accident');
  });
});

describe('Remedios', () => {
  /** Eusebio a `x`, moviéndose a `speed`, durante `seconds`. */
  const meet = (x: number, speed: number, seconds = 1, denture: Denture = 'own') => {
    const s = game();
    s.denture = denture;
    const events = [];
    for (let i = 0; i < seconds * 60; i++) {
      s.vel = { x: speed, z: 0 };
      events.push(...stepNurse(s, { x, z: 0 }, t, DT).map((e) => e.type));
    }
    return { s, events };
  };

  it('te para si corres delante de ella', () => {
    const { s, events } = meet(16, t.rushSpeed);
    expect(events).toContain('caught');
    expect(s.motion).toBe('held');
    expect(s.stats.scoldings).toBe(1);
  });

  it('andando, de espaldas o de lejos no dice nada', () => {
    expect(meet(16, t.walkSpeed).events).toEqual([]);
    expect(meet(21.5, t.rushSpeed).events).toEqual([]);
    expect(meet(8, t.rushSpeed).events).toEqual([]);
  });

  it('la diminuta te delata por la espalda, y sin dientes das pena', () => {
    expect(meet(21.5, t.rushSpeed, 1, 'tiny').events).toContain('caught');
    expect(meet(21.5, t.walkSpeed, 1, 'tiny').events).toEqual([]);
    expect(meet(16, t.rushSpeed, t.nurseReact * 1.5, 'none').events).toEqual([]);
  });

  it('te suelta descansado y te deja en paz un rato', () => {
    const { s } = meet(16, t.rushSpeed);
    s.balance = 0.2;
    s.motionTime = 0;
    for (let i = 0; i < t.nurseHoldSeconds * 60 + 2; i++) step(s, still, 'floor', 0, t, DT);
    expect(s.motion).toBe('upright');
    expect(s.balance).toBe(1);
    expect(stepNurse(s, { x: 16, z: 0 }, t, DT)).toEqual([{ type: 'released' }]);
    s.vel = { x: t.rushSpeed, z: 0 };
    for (let i = 0; i < 60; i++) expect(stepNurse(s, { x: 16, z: 0 }, t, DT)).toEqual([]);
  });

  it('va y viene sin salirse de su tramo', () => {
    const s = game();
    let [min, max] = [Infinity, -Infinity];
    for (let i = 0; i < 60 * 60; i++) {
      stepNurse(s, { x: 0, z: 0 }, t, DT);
      min = Math.min(min, s.nurse?.x ?? 0);
      max = Math.max(max, s.nurse?.x ?? 0);
    }
    expect([min, max]).toEqual([10, 20]);
  });
});
