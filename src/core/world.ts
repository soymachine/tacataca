import type { Tuning } from './tuning';
import type { GameState } from './player';
import { breakStreak } from './rhythm';
import type { GameEvent, ItemType, Vec2 } from './types';

/** Lo que hay en el pasillo además de muebles: objetos por coger y Remedios. */
export interface WorldPlan {
  items: { type: ItemType; x: number; z: number }[];
  nurse: NursePlan | null;
}

export interface NursePlan {
  x0: number;
  x1: number;
  z: number;
}

export interface Item extends Vec2 {
  type: ItemType;
}

export interface Nurse extends Vec2 {
  /** Hacia dónde mira y camina: 1 = hacia el baño. */
  facing: 1 | -1;
  plan: NursePlan;
  /** 0 tranquila, 1 te ha pillado. */
  suspicion: number;
  /** Segundos sin hacerte caso después de reñirte. */
  calm: number;
  holding: boolean;
}

export const EMPTY_WORLD: WorldPlan = { items: [], nurse: null };

export function createNurse(plan: NursePlan): Nurse {
  return { x: plan.x1, z: plan.z, facing: -1, plan, suspicion: 0, calm: 0, holding: false };
}

export function nearestItem(s: GameState, at: Vec2, t: Tuning): Item | null {
  if (s.phase !== 'playing' || s.motion !== 'upright') return null;
  let best: Item | null = null;
  let bestDistance = t.reachItem;
  for (const item of s.items) {
    // Con la muñeca rota el andador no se puede volver a coger, y solo cabe un pañal.
    if (item.type === 'walker' && s.bones.includes('wrist')) continue;
    if (item.type === 'diaper' && s.diaper !== 'none') continue;
    const d = Math.hypot(item.x - at.x, item.z - at.z);
    if (d < bestDistance) [best, bestDistance] = [item, d];
  }
  return best;
}

/** Coge lo que haya a mano. Bastón y andador se cambian uno por otro. */
export function grab(s: GameState, at: Vec2, t: Tuning): GameEvent[] {
  const item = nearestItem(s, at, t);
  if (!item) return [];
  s.items.splice(s.items.indexOf(item), 1);
  if (item.type === 'diaper') {
    s.diaper = 'clean';
  } else {
    const left = s.support;
    // Un andador con la muñeca rota ya está tirado por ahí: no se deja otro.
    if (left === 'cane' || (left === 'walker' && !s.bones.includes('wrist'))) s.items.push({ type: left, x: item.x, z: item.z });
    s.support = item.type;
    breakStreak(s.rhythm);
  }
  return [{ type: 'grab', item: item.type }];
}

/** ¿Lo tiene delante y a la vista? */
export function nurseSees(n: Nurse, at: Vec2, t: Tuning): boolean {
  const ahead = (at.x - n.x) * n.facing;
  const distance = Math.hypot(at.x - n.x, at.z - n.z);
  return ahead > 0 && distance < t.nurseSight && ahead / distance > Math.cos((t.nurseAngle * Math.PI) / 180);
}

export function stepNurse(s: GameState, at: Vec2, t: Tuning, dt: number): GameEvent[] {
  const n = s.nurse;
  if (!n || s.phase !== 'playing') return [];
  n.calm = Math.max(0, n.calm - dt);

  if (n.holding) {
    if (s.motion === 'held') return [];
    n.holding = false;
    n.calm = t.nurseCalmSeconds;
    return [{ type: 'released' }];
  }

  const distance = Math.hypot(at.x - n.x, at.z - n.z);
  const speed = Math.hypot(s.vel.x, s.vel.z);
  const caught = n.calm === 0 && s.motion === 'upright' && speed > t.nurseSpeedLimit && nurseSees(n, at, t);
  n.suspicion = Math.min(1, Math.max(0, n.suspicion + (caught ? dt : -dt) / t.nurseReact));
  if (n.suspicion >= 1) {
    n.suspicion = 0;
    n.holding = true;
    s.motion = 'held';
    s.motionTime = 0;
    s.stats.scoldings++;
    breakStreak(s.rhythm);
    return [{ type: 'caught' }];
  }

  // Se para si sospecha o si lo tiene pegado, para no llevárselo por delante.
  if (n.suspicion === 0 && distance > 1.1) {
    n.x += n.facing * t.nurseSpeed * dt;
    if (n.x <= n.plan.x0) [n.x, n.facing] = [n.plan.x0, 1];
    if (n.x >= n.plan.x1) [n.x, n.facing] = [n.plan.x1, -1];
  }
  return [];
}
