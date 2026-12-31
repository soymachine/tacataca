import type { GameState } from './player';
import { digest } from './quirks';
import { breakStreak } from './rhythm';
import type { Tuning } from './tuning';
import type { GameEvent, Vec2 } from './types';

export const TASKS = ['teeth', 'breakfast', 'toilet'] as const;
export type TaskId = (typeof TASKS)[number];
/** Con dos de tres ya puedes acostarte; la tercera es el premio. */
export const TASKS_NEEDED = 2;

export type StationId = 'toilet' | 'breakfast' | 'bed';

/** Sitio donde Eusebio se sienta a hacer algo. */
export interface Station extends Vec2 {
  id: StationId;
  /** Dónde se le ve sentado, y hacia dónde mira (radianes). */
  seat: Vec2 & { heading: number };
}

export interface DayPlan {
  stations: Station[];
}

export interface Day {
  tasks: Record<TaskId, 'todo' | 'done' | 'failed'>;
  stations: Station[];
  /** 0 = te trasladan a la Planta 3. */
  dignity: number;
  accidents: number;
  /** Euros que quedan en la cartilla. */
  inheritance: number;
  /** Lo que está haciendo sentado; `null` si está libre. */
  activity: Station | null;
  /** Lo ya descontado de la dignidad. */
  counted: { falls: number; scoldings: number; accidents: number };
}

export function createDay(plan: DayPlan, t: Tuning): Day {
  return {
    tasks: { teeth: 'todo', breakfast: 'todo', toilet: 'todo' },
    stations: plan.stations,
    dignity: t.dignityStart,
    accidents: 0,
    inheritance: t.inheritanceStart,
    activity: null,
    counted: { falls: 0, scoldings: 0, accidents: 0 },
  };
}

export const tasksDone = (d: Day): number => TASKS.filter((id) => d.tasks[id] === 'done').length;

/** `ready` = se puede usar ya; si no, conviene explicar por qué. */
export function nearestStation(s: GameState, at: Vec2, t: Tuning): { station: Station; ready: boolean } | null {
  const d = s.day;
  if (!d || s.phase !== 'playing' || s.motion !== 'upright') return null;
  const near = d.stations.find((p) => Math.hypot(p.x - at.x, p.z - at.z) < t.reachStation);
  if (!near || (near.id === 'breakfast' && d.tasks.breakfast === 'done')) return null;
  const ready = near.id === 'toilet' || (near.id === 'breakfast' ? d.tasks.breakfast === 'todo' : tasksDone(d) >= TASKS_NEEDED);
  return { station: near, ready };
}

export function useStation(s: GameState, at: Vec2, t: Tuning): GameEvent[] {
  const near = nearestStation(s, at, t);
  if (!s.day || !near?.ready) return [];
  s.day.activity = near.station;
  s.motion = 'busy';
  s.motionTime = 0;
  s.vel = { x: 0, z: 0 };
  breakStreak(s.rhythm);
  return [{ type: 'sit', station: near.station.id }];
}

/** Con dientes ajenos (o sin ellos) el desayuno se alarga. */
export function activitySeconds(s: GameState, id: StationId, t: Tuning): number {
  if (id === 'toilet') return t.toiletSeconds;
  if (id === 'bed') return t.bedSeconds;
  return t.breakfastSeconds * (s.denture === 'own' ? 1 : t.badTeethChew);
}

/** Tareas, dignidad y horarios. Va después de `step`. */
export function stepDay(s: GameState, t: Tuning): GameEvent[] {
  const d = s.day;
  if (!d || s.phase !== 'playing') return [];
  const events: GameEvent[] = [];
  const finish = (task: TaskId): void => {
    if (d.tasks[task] !== 'todo') return;
    d.tasks[task] = 'done';
    d.dignity = Math.min(1, d.dignity + t.dignityTask);
    events.push({ type: 'taskDone', task });
  };

  if (s.denture === 'own') finish('teeth');

  if (s.motion === 'busy' && d.activity && s.motionTime >= activitySeconds(s, d.activity.id, t)) {
    if (d.activity.id === 'bed') {
      if (s.denture === 'gold') d.inheritance += t.goldValue;
      s.phase = 'won';
      return [{ type: 'end', phase: 'won' }];
    }
    if (d.activity.id === 'toilet') {
      s.bladder = 0;
      s.bladderWarned = false;
      finish('toilet');
    } else {
      // El café con leche pasa factura.
      s.bladder = Math.min(0.99, s.bladder + t.breakfastBladder);
      finish('breakfast');
      digest(s, t);
    }
    events.push({ type: 'stand', station: d.activity.id });
    d.activity = null;
    s.motion = 'upright';
    s.motionTime = 0;
    s.balance = 1;
  }

  // Quien ya está sentado a la mesa acaba de desayunar.
  if (d.tasks.breakfast === 'todo' && s.time >= t.breakfastCloses && d.activity?.id !== 'breakfast') {
    d.tasks.breakfast = 'failed';
    events.push({ type: 'taskFailed', task: 'breakfast' });
  }

  const now = { falls: s.stats.falls, scoldings: s.stats.scoldings, accidents: d.accidents };
  const lost =
    (now.falls - d.counted.falls) * t.dignityFall +
    (now.scoldings - d.counted.scoldings) * t.dignityScolding +
    (now.accidents - d.counted.accidents) * t.dignityAccident;
  d.counted = now;
  d.dignity = Math.max(0, d.dignity - lost);
  if (d.dignity <= 0) {
    s.phase = 'planta3';
    breakStreak(s.rhythm);
    events.push({ type: 'end', phase: 'planta3' });
  }
  return events;
}
