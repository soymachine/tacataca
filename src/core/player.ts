import { Rng } from './rng';
import { breakStreak, createRhythm, missedBeat, tap, type RhythmState } from './rhythm';
import { createBorja, type Borja } from './borja';
import { createDay, type Day } from './day';
import { dealDenture } from './denture';
import { createQuirks, stirQuirks, type Quirks } from './quirks';
import { surfaceDrain, type Tuning } from './tuning';
import { BONES, type BoneId, type Denture, type GameEvent, type Motion, type Phase, type PlayerInput, type Support, type Surface, type Vec2 } from './types';
import { createVirtudes, type Virtudes } from './virtudes';
import { createNurse, EMPTY_WORLD, holdSeconds, type Item, type Nurse, type WorldPlan } from './world';

export interface GameState {
  phase: Phase;
  time: number;
  motion: Motion;
  /** Segundos dentro del `motion` actual. */
  motionTime: number;
  vel: Vec2;
  /** Hacia dónde mira, en radianes: 0 = +x. */
  heading: number;
  /** Fase del paso en ciclos; cada medio ciclo es un pie. */
  gait: number;
  balance: number;
  bladder: number;
  bladderWarned: boolean;
  bones: BoneId[];
  fallDir: Vec2;
  /** El rescate exige un empujón nuevo, no uno que ya venías haciendo. */
  rescueArmed: boolean;
  bumpCooldown: number;
  surface: Surface;
  rhythm: RhythmState;
  rng: Rng;
  /** En qué se apoya. El andador da el ritmo; el bastón, aguante. */
  support: Support;
  diaper: 'none' | 'clean' | 'wet';
  denture: Denture;
  /** Lo suelta que va la enorme, 0-1. */
  dentureLoose: number;
  items: Item[];
  nurse: Nurse | null;
  /** Tareas y dignidad; `null` en el pasillo suelto. */
  day: Day | null;
  virtudes: Virtudes | null;
  borja: Borja | null;
  /** Cosas de la edad; `null` en el pasillo suelto. */
  quirks: Quirks | null;
  stats: { falls: number; saves: number; bestStreak: number; scoldings: number; duels: number; duelsWon: number; borjaCaught: number };
}

const RESCUE_DOT = 0.5;
const BUMP_COOLDOWN = 0.45;
const BLADDER_WARNING = 0.8;
/** Metros por ciclo de paso: con prisa los pasitos son más cortos y frenéticos. */
const STRIDE = { walk: 0.8, rush: 0.72, turbo: 0.95 };

export function createGame(seed: number, t: Tuning, world: WorldPlan = EMPTY_WORLD): GameState {
  const { worn, own } = dealDenture(seed, world.dentureSpots);
  return {
    phase: 'playing',
    time: 0,
    motion: 'upright',
    motionTime: 0,
    vel: { x: 0, z: 0 },
    heading: 0,
    gait: 0,
    balance: 1,
    bladder: world.day ? t.dayBladderStart : t.bladderStart,
    bladderWarned: false,
    bones: [],
    fallDir: { x: 0, z: 0 },
    rescueArmed: false,
    bumpCooldown: 0,
    surface: 'floor',
    rhythm: createRhythm(),
    rng: new Rng(seed),
    support: 'walker',
    diaper: 'none',
    denture: worn,
    dentureLoose: 0,
    items: [...world.items.map((item) => ({ ...item })), ...(own ? [{ type: 'denture' as const, denture: 'own' as const, ...own }] : [])],
    nurse: world.nurse && createNurse(world.nurse),
    day: world.day ? createDay(world.day, t) : null,
    virtudes: world.virtudes ? createVirtudes(world.virtudes, seed) : null,
    borja: world.borja ? createBorja(world.borja, t) : null,
    quirks: world.day ? createQuirks(seed, t) : null,
    stats: { falls: 0, saves: 0, bestStreak: 0, scoldings: 0, duels: 0, duelsWon: 0, borjaCaught: 0 },
  };
}

export const hasBone = (s: GameState, bone: BoneId): boolean => s.bones.includes(bone);
export const hasWalker = (s: GameState): boolean => s.support === 'walker' && !hasBone(s, 'wrist');
export const isTurbo = (s: GameState): boolean => s.rhythm.turbo;

export function isRushing(s: GameState, input: PlayerInput): boolean {
  return s.motion === 'upright' && input.rush && length(input.move) > 0.1 && !hasBone(s, 'hip') && !isTurbo(s);
}

/** Avanza las reglas un instante. Modifica `s` y devuelve lo que ha pasado. */
export function step(s: GameState, input: PlayerInput, surface: Surface, beatTime: number, t: Tuning, dt: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (s.phase !== 'playing') {
    s.vel = { x: 0, z: 0 };
    return events;
  }
  s.time += dt;
  s.motionTime += dt;
  s.bumpCooldown = Math.max(0, s.bumpCooldown - dt);

  const hadTurbo = isTurbo(s);
  if (missedBeat(s.rhythm, beatTime, t)) events.push({ type: 'beatMiss', lostTurbo: hadTurbo });

  const rushing = isRushing(s, input);
  fillBladder(s, rushing, t, dt, events);
  if (s.phase !== 'playing') return events;

  const enteredCarpet = surface === 'carpet' && s.surface !== 'carpet';
  s.surface = surface;

  switch (s.motion) {
    case 'upright':
      stepUpright(s, input, rushing, enteredCarpet, t, dt, events);
      break;
    case 'stumble':
      stepStumble(s, input, t, dt, events);
      break;
    case 'fallen':
      decelerate(s, 2.5, dt);
      if (s.motionTime >= t.fallSeconds) {
        setMotion(s, 'gettingUp');
        events.push({ type: 'gettingUp' });
      }
      break;
    case 'held':
      decelerate(s, 8, dt);
      if (s.motionTime >= holdSeconds(s, t)) {
        setMotion(s, 'upright');
        // La bronca, al menos, sirve para descansar.
        s.balance = 1;
      }
      break;
    case 'busy':
    case 'duel':
      // Lo llevan `stepDay` y `stepVirtudes`.
      s.vel = { x: 0, z: 0 };
      break;
    case 'gettingUp':
      s.vel = { x: 0, z: 0 };
      if (s.motionTime >= t.getUpSeconds) {
        setMotion(s, 'upright');
        s.balance = t.afterFallBalance;
      }
      break;
  }
  return events;
}

export function tapWalker(s: GameState, beatTime: number, t: Tuning): GameEvent[] {
  if (s.phase !== 'playing' || s.motion !== 'upright') return [];
  stirQuirks(s);
  if (!hasWalker(s)) return [{ type: 'noWalker', reason: s.support === 'cane' ? 'cane' : 'wrist' }];
  const hadTurbo = isTurbo(s);
  const result = tap(s.rhythm, beatTime, t);
  if (result === 'miss') return [{ type: 'beatMiss', lostTurbo: hadTurbo }];
  s.stats.bestStreak = Math.max(s.stats.bestStreak, s.rhythm.streak);
  const hit: GameEvent = { type: 'beatHit', streak: s.rhythm.streak };
  return result === 'turbo' ? [hit, { type: 'turbo' }] : [hit];
}

/**
 * El motor físico informa de la velocidad que de verdad se ha podido llevar.
 * Lo que falta es el golpe. `hardness` va de 0 (cartón) a 1 (carro, pared).
 */
export function applyCollision(s: GameState, actual: Vec2, hardness: number, t: Tuning): GameEvent[] {
  if (s.phase !== 'playing') return [];
  const lost = Math.hypot(s.vel.x - actual.x, s.vel.z - actual.z);
  s.vel = { ...actual };
  if (s.motion !== 'upright' || lost < t.bumpMinSpeed || s.bumpCooldown > 0) return [];
  s.bumpCooldown = BUMP_COOLDOWN;
  s.balance = Math.max(0, s.balance - lost * hardness * t.bumpHit);
  const events: GameEvent[] = [{ type: 'bump', strength: lost * hardness }];
  if (isTurbo(s)) {
    breakStreak(s.rhythm);
    events.push({ type: 'beatMiss', lostTurbo: true });
  }
  return events;
}

export function reachBathroom(s: GameState): GameEvent[] {
  if (s.phase !== 'playing' || s.motion === 'fallen' || s.motion === 'gettingUp') return [];
  return end(s, 'won');
}

function stepUpright(s: GameState, input: PlayerInput, rushing: boolean, enteredCarpet: boolean, t: Tuning, dt: number, events: GameEvent[]): void {
  const turbo = isTurbo(s);
  const want = length(input.move);
  const moving = want > 0.1;
  const pace = turbo ? 'turbo' : rushing ? 'rush' : 'walk';
  const top = (pace === 'turbo' ? t.turboSpeed : pace === 'rush' ? t.rushSpeed : t.walkSpeed) * (s.diaper === 'wet' ? t.wetDiaperSpeed : 1);

  // Paso a saltitos: la velocidad late con cada pie, con media igual a `top`.
  const pulse = 1 + t.gaitPulse * Math.cos(s.gait * Math.PI * 4);
  let target: Vec2 = { x: input.move.x * top * pulse, z: input.move.z * top * pulse };
  if (moving && hasBone(s, 'knee')) {
    // La rodilla mala tira siempre hacia la derecha de quien camina.
    target = { x: target.x - input.move.z * top * t.kneeDrift, z: target.z + input.move.x * top * t.kneeDrift };
  }

  const grip = s.surface === 'wet' ? t.wetGrip : 1;
  const accel = (pace === 'turbo' ? t.turboAccel : pace === 'rush' ? t.rushAccel : t.accel) * grip;
  const before = s.vel;
  s.vel = approach(s.vel, target, accel * dt);

  const speed = length(s.vel);
  if (speed > 0.15) s.heading = turnTowards(s.heading, Math.atan2(s.vel.z, s.vel.x), 9 * dt);
  advanceGait(s, speed, STRIDE[pace], dt, events);

  if (turbo) return; // El modo tacataca no gasta equilibrio.

  let change = 0;
  if (rushing) {
    change -= (surfaceDrain(s.surface, t) / t.rushSeconds) * (s.support === 'cane' ? t.caneDrain : 1) * dt;
    change -= t.curveDrain * turnAngle(before, s.vel);
    if (enteredCarpet) {
      change -= t.carpetEdgeHit;
      events.push({ type: 'carpetEdge' });
    }
  } else if (moving && s.surface === 'wet') {
    change -= t.wetWalkDrain * dt;
  } else {
    // Con el coxis roto, pararse no descansa más que andar.
    const rate = moving || hasBone(s, 'coccyx') ? t.walkRecover : t.idleRecover;
    change += rate * (hasBone(s, 'ribs') ? t.ribsRecoverFactor : 1) * dt;
  }
  s.balance = clamp01(s.balance + change);
  if (s.balance <= 0) startStumble(s, input, events);
}

function startStumble(s: GameState, input: PlayerInput, events: GameEvent[]): void {
  setMotion(s, 'stumble');
  breakStreak(s.rhythm);
  // Se cae siempre hacia un eje: arriba, abajo, izquierda o derecha.
  const forward: Vec2 = Math.abs(Math.cos(s.heading)) >= Math.SQRT1_2
    ? { x: Math.sign(Math.cos(s.heading)), z: 0 }
    : { x: 0, z: Math.sign(Math.sin(s.heading)) };
  const side: Vec2 = { x: -forward.z, z: forward.x };
  const roll = s.rng.next();
  s.fallDir = roll < 0.4 ? side : roll < 0.8 ? { x: -side.x, z: -side.z } : forward;
  s.rescueArmed = !pushesAgainst(s, input);
  events.push({ type: 'stumble', dir: { ...s.fallDir } });
}

function stepStumble(s: GameState, input: PlayerInput, t: Tuning, dt: number, events: GameEvent[]): void {
  const target = { x: s.fallDir.x * t.stumbleSpeed, z: s.fallDir.z * t.stumbleSpeed };
  s.vel = approach(s.vel, target, 5 * dt);
  const pushing = pushesAgainst(s, input);
  if (!pushing) s.rescueArmed = true;
  if (pushing && s.rescueArmed) {
    s.balance = t.recoveredBalance;
    s.stats.saves++;
    setMotion(s, 'upright');
    events.push({ type: 'recovered' });
  } else if (s.motionTime >= t.stumbleWindow) {
    fall(s, t, events);
  }
}

function fall(s: GameState, t: Tuning, events: GameEvent[]): void {
  setMotion(s, 'fallen');
  s.stats.falls++;
  s.balance = 0;
  const bone = s.rng.pick(BONES.filter((b) => !s.bones.includes(b)));
  s.bones.push(bone);
  events.push({ type: 'fall', bone, dir: { ...s.fallDir } });
  if (s.bones.length >= t.bonesToLose || s.bones.length === BONES.length) events.push(...end(s, 'hospital'));
}

function fillBladder(s: GameState, rushing: boolean, t: Tuning, dt: number, events: GameEvent[]): void {
  // Ni en el trono ni en plena discusión: leer con prisas no tiene gracia.
  if (s.day?.activity?.id === 'toilet' || s.motion === 'duel') return;
  const seconds = s.day ? t.dayBladderSeconds : t.bladderSeconds;
  s.bladder = Math.min(1, s.bladder + (dt / seconds) * (rushing ? t.bladderRushFactor : 1));
  if (!s.bladderWarned && s.bladder >= BLADDER_WARNING) {
    s.bladderWarned = true;
    events.push({ type: 'bladderWarning' });
  }
  if (s.bladder < 1) return;
  if (s.diaper === 'clean') {
    s.diaper = 'wet';
    s.bladder = 0;
    s.bladderWarned = false;
    events.push({ type: 'diaperUsed' });
  } else if (s.day) {
    // En un día entero no se acaba el mundo: se paga en dignidad.
    s.day.accidents++;
    s.bladder = 0;
    s.bladderWarned = false;
    events.push({ type: 'accident' });
  } else {
    events.push(...end(s, 'accident'));
  }
}

function end(s: GameState, phase: Exclude<Phase, 'playing'>): GameEvent[] {
  s.phase = phase;
  breakStreak(s.rhythm);
  return [{ type: 'end', phase }];
}

function setMotion(s: GameState, motion: Motion): void {
  s.motion = motion;
  s.motionTime = 0;
}

function advanceGait(s: GameState, speed: number, stride: number, dt: number, events: GameEvent[]): void {
  if (speed < 0.1) return;
  const half = Math.floor(s.gait * 2);
  s.gait += (speed / stride) * dt;
  const now = Math.floor(s.gait * 2);
  if (now !== half) events.push({ type: 'step', foot: now % 2 === 0 ? 0 : 1 });
}

function pushesAgainst(s: GameState, input: PlayerInput): boolean {
  return -(input.move.x * s.fallDir.x + input.move.z * s.fallDir.z) > RESCUE_DOT;
}

function decelerate(s: GameState, rate: number, dt: number): void {
  s.vel = approach(s.vel, { x: 0, z: 0 }, rate * dt);
}

function length(v: Vec2): number {
  return Math.hypot(v.x, v.z);
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function approach(from: Vec2, to: Vec2, maxDelta: number): Vec2 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d <= maxDelta) return { ...to };
  return { x: from.x + (dx / d) * maxDelta, z: from.z + (dz / d) * maxDelta };
}

function turnAngle(a: Vec2, b: Vec2): number {
  if (length(a) < 0.3 || length(b) < 0.3) return 0;
  return Math.abs(wrap(Math.atan2(b.z, b.x) - Math.atan2(a.z, a.x)));
}

function turnTowards(from: number, to: number, maxDelta: number): number {
  const d = wrap(to - from);
  return from + Math.max(-maxDelta, Math.min(maxDelta, d));
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
