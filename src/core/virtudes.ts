import type { GameState } from './player';
import { isTurbo } from './player';
import { Rng } from './rng';
import { breakStreak } from './rhythm';
import type { Tuning } from './tuning';
import type { GameEvent, Vec2 } from './types';

/** Cuántos insultos hay escritos (`duel.0`, `duel.1`…). */
export const INSULTS = 8;
/** Calidad de cada réplica; coincide con su orden en el archivo de idioma. */
export const REPLIES = ['good', 'dull', 'bad'] as const;
export type Reply = (typeof REPLIES)[number] | 'late';

export interface Duel {
  insult: number;
  /** Qué réplica sale en cada hueco: así la buena no está siempre en el mismo. */
  order: number[];
  /** `null` mientras piensas la respuesta. */
  answer: Reply | null;
}

export interface Virtudes extends Vec2 {
  /** Insultos sin estrenar, en el orden en que los dirá. */
  repertoire: number[];
  calm: number;
  duel: Duel | null;
  rng: Rng;
}

export function createVirtudes(at: Vec2, seed: number): Virtudes {
  const rng = new Rng(seed ^ 0x1f83d9ab);
  return { ...at, repertoire: shuffled(INSULTS, rng), calm: 0, duel: null, rng };
}

/** Si pasas cerca, lo suelta. A ritmo de tacataca no le da tiempo. */
export function stepVirtudes(s: GameState, at: Vec2, t: Tuning, dt: number): GameEvent[] {
  const v = s.virtudes;
  if (!v || !s.day || s.phase !== 'playing') return [];
  if (v.duel && s.motion === 'duel') {
    if (v.duel.answer === null) return s.motionTime >= t.duelSeconds ? resolve(s, 'late', t) : [];
    if (s.motionTime < t.duelReactSeconds) return [];
    v.duel = null;
    v.calm = t.duelCalmSeconds;
    s.motion = 'upright';
    s.motionTime = 0;
    s.balance = 1;
    return [{ type: 'duelOver' }];
  }
  v.duel = null;
  v.calm = Math.max(0, v.calm - dt);
  if (v.calm > 0 || s.motion !== 'upright' || isTurbo(s) || s.stats.duels >= t.duelsPerDay) return [];
  if (Math.hypot(at.x - v.x, at.z - v.z) > t.duelReach) return [];
  const insult = v.repertoire.shift();
  if (insult === undefined) return [];
  v.duel = { insult, order: shuffled(REPLIES.length, v.rng), answer: null };
  s.stats.duels++;
  s.motion = 'duel';
  s.motionTime = 0;
  s.vel = { x: 0, z: 0 };
  breakStreak(s.rhythm);
  return [{ type: 'insult', insult }];
}

/** `slot` = hueco elegido, de 0 a 2. */
export function reply(s: GameState, slot: number, t: Tuning): GameEvent[] {
  const duel = s.virtudes?.duel;
  if (!duel || duel.answer !== null || s.motion !== 'duel' || s.phase !== 'playing') return [];
  const answer = REPLIES[duel.order[slot] ?? -1];
  return answer ? resolve(s, answer, t) : [];
}

function resolve(s: GameState, answer: Reply, t: Tuning): GameEvent[] {
  const { day, virtudes } = s;
  if (!day || !virtudes?.duel) return [];
  virtudes.duel.answer = answer;
  s.motionTime = 0;
  // La enorme impone; con la de caballo no se entiende ni lo bueno ni lo malo.
  const force = s.denture === 'huge' ? t.hugeReply : s.denture === 'horse' ? t.horseReply : 1;
  if (answer === 'good') {
    s.stats.duelsWon++;
    day.dignity = Math.min(1, day.dignity + t.dignityReply * force);
  } else if (answer !== 'dull') {
    day.dignity = Math.max(0, day.dignity - t.dignityInsult * force);
  }
  return [{ type: 'reply', answer }];
}

function shuffled(count: number, rng: Rng): number[] {
  const list = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
