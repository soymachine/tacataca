import type { GameState } from './player';
import { Rng } from './rng';
import type { Tuning } from './tuning';
import type { GameEvent, PlayerInput, Vec2, Witness } from './types';

/** Cuántas batallitas hay escritas (`story.0`, `story.1`…). */
export const STORIES = 4;
/** Frases de cada batallita: con la última se queda dormido. */
export const STORY_LINES = 4;
/** Con la vejiga así no hay quien duerma. */
const TOO_URGENT = 0.8;

/** Cosas de la edad: batallitas, cabezadas, la rodilla que anuncia lluvia y los gases. */
export interface Quirks {
  rng: Rng;
  /** Segundos parado. */
  idle: number;
  /** Batallitas por contar; al acabarse, las repite. */
  repertoire: number[];
  story: { id: number; line: number } | null;
  asleep: boolean;
  /** Segundos hasta el próximo ronquido. */
  snore: number;
  /** Segundos andando hasta que cruje la rodilla; después, hasta que llueve. */
  knee: number;
  weather: 'dry' | 'announced' | 'raining';
  /** Segundos andando hasta el próximo gas. */
  gas: number;
}

export function createQuirks(seed: number, t: Tuning): Quirks {
  // Azar propio, para no alterar el del resto de la partida.
  const rng = new Rng(seed ^ 0x510e527f);
  return {
    rng,
    idle: 0,
    repertoire: [],
    story: null,
    asleep: false,
    snore: 0,
    knee: t.kneeFrom + rng.next() * t.kneeSpread,
    weather: 'dry',
    gas: t.gasFrom + rng.next() * t.gasSpread,
  };
}

/** Cualquier movimiento lo espabila. */
export function stirQuirks(s: GameState): void {
  if (s.quirks) s.quirks.idle = 0;
}

/** El pan y el café del comedor tardan poco en hacer efecto. */
export function digest(s: GameState, t: Tuning): void {
  if (s.quirks) s.quirks.gas = Math.min(s.quirks.gas, t.gasAfterBreakfast);
}

export function stepQuirks(s: GameState, input: PlayerInput, at: Vec2, t: Tuning, dt: number): GameEvent[] {
  const q = s.quirks;
  if (!q || s.phase !== 'playing') return [];
  const events: GameEvent[] = [];
  const free = s.motion === 'upright';
  const pushing = Math.hypot(input.move.x, input.move.z) > 0.1;
  const speed = Math.hypot(s.vel.x, s.vel.z);
  const still = free && !pushing && speed < 0.15 && s.bladder < TOO_URGENT;
  q.idle = still ? q.idle + dt : 0;

  // `stirQuirks` también pone el contador a cero: por eso se mira el tiempo y no `still`.
  if (q.idle < t.storyAfter) {
    q.story = null;
    if (q.asleep) {
      q.asleep = false;
      events.push({ type: 'wake' });
    }
  } else if (q.asleep) {
    q.snore -= dt;
    if (q.snore <= 0) {
      q.snore = t.snoreSeconds;
      events.push({ type: 'snore' });
    }
  } else {
    events.push(...tellStory(s, at, t));
  }

  if (free && speed > 0.15) events.push(...walkingQuirks(s, at, t, dt));
  return events;
}

function tellStory(s: GameState, at: Vec2, t: Tuning): GameEvent[] {
  const q = s.quirks;
  if (!q) return [];
  const line = Math.floor((q.idle - t.storyAfter) / t.storyLineSeconds);
  if (line >= STORY_LINES) {
    q.story = null;
    q.asleep = true;
    q.snore = t.snoreSeconds / 2;
    return [{ type: 'doze', witness: witness(s, at, t) }];
  }
  if (q.story?.line === line) return [];
  if (!q.story) {
    if (q.repertoire.length === 0) q.repertoire = Array.from({ length: STORIES }, (_, i) => i);
    const id = q.rng.pick(q.repertoire);
    q.repertoire = q.repertoire.filter((other) => other !== id);
    q.story = { id, line };
  }
  q.story.line = line;
  return [{ type: 'story', story: q.story.id, line }];
}

function walkingQuirks(s: GameState, at: Vec2, t: Tuning, dt: number): GameEvent[] {
  const q = s.quirks;
  if (!q) return [];
  const events: GameEvent[] = [];
  q.gas -= dt;
  if (q.gas <= 0) {
    q.gas = t.gasFrom + q.rng.next() * t.gasSpread;
    const near = witness(s, at, t);
    // Remedios se aparta y mira a otro lado: un rato para correr.
    if (near === 'nurse' && s.nurse) {
      s.nurse.suspicion = 0;
      s.nurse.calm = Math.max(s.nurse.calm, t.gasCalm);
    }
    // De uno en uno: que no se pisen las frases.
    q.knee = Math.max(q.knee, t.quirkGap);
    return [{ type: 'gas', witness: near }];
  }
  if (q.weather === 'raining') return events;
  q.knee -= dt;
  if (q.knee > 0) return events;
  q.gas = Math.max(q.gas, t.quirkGap);
  if (q.weather === 'dry') {
    q.weather = 'announced';
    q.knee = t.rainDelay;
    return [{ type: 'kneeCreak' }];
  }
  q.weather = 'raining';
  return [{ type: 'rain' }];
}

/** El vecino más cercano que se entera; `null` si está solo. */
export function witness(s: GameState, at: Vec2, t: Tuning): Witness | null {
  const people: [Witness, Vec2 | null][] = [
    ['nurse', s.nurse],
    ['virtudes', s.virtudes],
    ['borja', s.borja && s.borja.mode !== 'away' ? s.borja : null],
  ];
  let best: Witness | null = null;
  let nearest = t.witnessReach;
  for (const [who, p] of people) {
    const d = p ? Math.hypot(p.x - at.x, p.z - at.z) : Infinity;
    if (d < nearest) [best, nearest] = [who, d];
  }
  return best;
}
