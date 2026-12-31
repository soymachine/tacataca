import { describe, expect, it } from 'vitest';
import { applyCollision, createGame, isRushing, reachBathroom, step, tapWalker, type GameState } from '../../src/core/player';
import type { BoneId, GameEvent, PlayerInput, Surface } from '../../src/core/types';
import { defaultTuning } from '../../src/data/tuning';

const DT = 1 / 120;
const t = { ...defaultTuning(), bladderStart: 0 };
const idle: PlayerInput = { move: { x: 0, z: 0 }, rush: false };
const walk: PlayerInput = { move: { x: 1, z: 0 }, rush: false };
const rush: PlayerInput = { move: { x: 1, z: 0 }, rush: true };

function run(s: GameState, input: PlayerInput, seconds: number, surface: Surface = 'floor', tuning = t): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...step(s, input, surface, 0, tuning, DT));
  return out;
}

function untilStumble(seed: number): GameState {
  const s = createGame(seed, t);
  while (s.motion === 'upright') step(s, rush, 'floor', 0, t, DT);
  return s;
}

const opposite = (s: GameState): PlayerInput => ({ move: { x: -s.fallDir.x, z: -s.fallDir.z }, rush: false });

describe('equilibrio', () => {
  it('andar en suelo seco es seguro', () => {
    const s = createGame(1, t);
    run(s, walk, 20);
    expect(s.balance).toBe(1);
  });

  it('la prisa en línea recta aguanta lo que dice el ajuste', () => {
    const s = createGame(1, t);
    run(s, rush, t.rushSeconds - 0.2);
    expect(s.motion).toBe('upright');
    run(s, rush, 0.4);
    expect(s.motion).toBe('stumble');
  });

  it.each(['carpet', 'wet'] as const)('la prisa gasta más sobre %s', (surface) => {
    const dry = createGame(1, t);
    const bad = createGame(1, t);
    run(dry, rush, 1);
    run(bad, rush, 1, surface);
    expect(bad.balance).toBeLessThan(dry.balance);
  });

  it('las curvas con prisa gastan más', () => {
    const straight = createGame(1, t);
    const curvy = createGame(1, t);
    run(straight, rush, 2);
    for (let i = 0; i < 4; i++) run(curvy, { move: { x: 0.7, z: i % 2 ? 0.7 : -0.7 }, rush: true }, 0.5);
    expect(curvy.balance).toBeLessThan(straight.balance - 0.1);
  });

  it('parado se recupera más rápido que andando', () => {
    const a = createGame(1, t);
    const b = createGame(1, t);
    a.balance = b.balance = 0.2;
    run(a, idle, 1);
    run(b, walk, 1);
    expect(a.balance).toBeGreaterThan(b.balance);
    expect(b.balance).toBeGreaterThan(0.2);
  });

  it('chocar fuerte quita equilibrio y corta el modo tacataca', () => {
    const s = createGame(1, t);
    s.vel = { x: 3, z: 0 };
    s.rhythm = { streak: 5, lastBeat: 5, turbo: true };
    const events = applyCollision(s, { x: 0, z: 0 }, 1, t);
    expect(events.map((e) => e.type)).toEqual(['bump', 'beatMiss']);
    expect(s.balance).toBeCloseTo(1 - 3 * t.bumpHit);
    expect(s.rhythm.turbo).toBe(false);
  });
});

describe('tropiezo y caída', () => {
  it('empujar al lado contrario salva', () => {
    const s = untilStumble(3);
    run(s, idle, 0.2);
    const events = run(s, opposite(s), DT);
    expect(events).toContainEqual({ type: 'recovered' });
    expect(s.bones).toEqual([]);
  });

  it('no vale una dirección que ya estaba pulsada', () => {
    // Se busca una semilla con caída lateral y se mantiene pulsado justo lo contrario.
    for (let seed = 0; seed < 50; seed++) {
      const g = createGame(seed, t);
      g.balance = 0.0001;
      const held: PlayerInput = { move: { x: 0.7, z: 0.7 }, rush: true };
      run(g, held, DT);
      if (g.fallDir.z !== -1) continue;
      run(g, held, t.stumbleWindow + 0.05);
      expect(g.motion).toBe('fallen');
      return;
    }
    throw new Error('ninguna semilla cae hacia el lado buscado');
  });

  it('si no reaccionas en menos de un segundo, se rompe un hueso y te levantas', () => {
    expect(t.stumbleWindow).toBeLessThan(1);
    const s = untilStumble(3);
    const events = run(s, idle, t.stumbleWindow + 0.05);
    expect(events.some((e) => e.type === 'fall')).toBe(true);
    expect(s.bones).toHaveLength(1);
    run(s, idle, t.fallSeconds + t.getUpSeconds + 0.1);
    expect(s.motion).toBe('upright');
  });

  it('tres huesos rotos: hospital, y sin repetir hueso', () => {
    const s = createGame(9, t);
    run(s, rush, 60);
    expect(s.phase).toBe('hospital');
    expect(new Set(s.bones).size).toBe(3);
  });

  it('la misma semilla repite la misma partida', () => {
    const play = (): GameState => {
      const s = createGame(42, t);
      run(s, rush, 30);
      return s;
    };
    expect(play()).toEqual(play());
  });
});

describe('efecto de cada hueso', () => {
  const broken = (bone: BoneId): GameState => {
    const s = createGame(1, t);
    s.bones = [bone];
    return s;
  };

  it('cadera: no hay prisa', () => {
    expect(isRushing(broken('hip'), rush)).toBe(false);
  });

  it('rodilla: te desvías', () => {
    const s = broken('knee');
    run(s, walk, 1);
    expect(s.vel.z).toBeGreaterThan(0.1);
  });

  it('muñeca: no hay andador', () => {
    const s = broken('wrist');
    expect(tapWalker(s, 1, t)).toEqual([{ type: 'noWalker', reason: 'wrist' }]);
    expect(s.rhythm.streak).toBe(0);
  });

  it('costillas y coxis: se descansa peor', () => {
    const rest = (s: GameState): number => {
      s.balance = 0.1;
      run(s, idle, 0.5);
      return s.balance;
    };
    const healthy = rest(createGame(1, t));
    expect(rest(broken('ribs'))).toBeLessThan(healthy);
    expect(rest(broken('coccyx'))).toBeLessThan(healthy);
  });
});

describe('modo tacataca', () => {
  it('es lo más rápido y no gasta equilibrio', () => {
    const s = createGame(1, t);
    s.balance = 0.5;
    for (let b = 1; b <= 4; b++) tapWalker(s, b, t);
    for (let i = 0; i < 360; i++) step(s, rush, 'wet', 4, t, DT);
    expect(s.vel.x).toBeGreaterThan(t.rushSpeed);
    expect(s.balance).toBe(0.5);
  });
});

describe('vejiga y final', () => {
  it('se llena sola en el tiempo indicado y acaba en accidente', () => {
    const s = createGame(1, t);
    const events = run(s, idle, t.bladderSeconds + 1);
    expect(s.phase).toBe('accident');
    expect(s.time).toBeCloseTo(t.bladderSeconds, 0);
    expect(events.filter((e) => e.type === 'end')).toHaveLength(1);
  });

  it('se gana al llegar al baño, pero no rodando por el suelo', () => {
    const s = untilStumble(3);
    run(s, idle, t.stumbleWindow + 0.05);
    expect(reachBathroom(s)).toEqual([]);
    run(s, idle, t.fallSeconds + t.getUpSeconds + 0.1);
    expect(reachBathroom(s)).toEqual([{ type: 'end', phase: 'won' }]);
  });
});
