import type { GameState } from './player';
import type { Tuning } from './tuning';
import type { GameEvent, Vec2 } from './types';

export interface BorjaPlan {
  /** Por dónde entra y sale de la residencia. */
  door: Vec2;
  /** Los cajones que registra. */
  drawers: Vec2;
}

export interface Borja extends Vec2 {
  mode: 'away' | 'coming' | 'searching' | 'chasing' | 'leaving';
  plan: BorjaPlan;
  /** Hacia dónde mira, en radianes. */
  heading: number;
  /** Segundos hasta la próxima visita. */
  wait: number;
  /** Euros que lleva encima. */
  loot: number;
  /** Lleva tu dentadura de oro. */
  gold: boolean;
  /** Recién robada, unos segundos en los que no hay quien lo pille. */
  slippery: number;
}

/** Siguiente punto al que ir para llegar de un sitio a otro sin cruzar tabiques. */
export type Way = (from: Vec2, to: Vec2) => Vec2;

export function createBorja(plan: BorjaPlan, t: Tuning): Borja {
  return { ...plan.door, mode: 'away', plan, heading: 0, wait: t.borjaArrives, loot: 0, gold: false, slippery: 0 };
}

export function stepBorja(s: GameState, at: Vec2, way: Way, t: Tuning, dt: number): GameEvent[] {
  const b = s.borja;
  const { day } = s;
  if (!b || !day || s.phase !== 'playing') return [];
  b.slippery = Math.max(0, b.slippery - dt);
  const events: GameEvent[] = [];

  if (b.mode === 'away') {
    // El oro lo huele desde la calle.
    b.wait = Math.min(b.wait - dt, s.denture === 'gold' ? t.borjaSmellsGold : Infinity);
    if (b.wait > 0) return [];
    Object.assign(b, { ...b.plan.door, mode: 'coming' });
    events.push({ type: 'borjaComes' });
  }

  if (s.denture === 'gold' && b.mode !== 'leaving') {
    if (b.mode !== 'chasing') events.push({ type: 'borjaChases' });
    b.mode = 'chasing';
  } else if (b.mode === 'chasing') {
    b.mode = 'coming';
  }

  const near = Math.hypot(at.x - b.x, at.z - b.z);
  // Con un tabique por medio, ni se ven ni se tocan.
  const clear = way(b, at) === at;

  if (b.mode === 'chasing') {
    walk(b, way(b, at), t.borjaChaseSpeed, dt);
    if (clear && near < t.borjaGrab && s.motion !== 'busy') {
      s.denture = 'none';
      b.gold = true;
      b.slippery = t.borjaHeadStart;
      b.mode = 'leaving';
      events.push({ type: 'goldStolen' });
    }
    return events;
  }

  const scared = s.denture === 'horse' && near < t.borjaScare;
  const guilty = b.mode === 'coming' || b.mode === 'searching' || b.loot > 0 || b.gold;
  const canCatch = s.motion === 'upright' || s.motion === 'stumble';
  if (guilty && clear && b.slippery === 0 && canCatch && (near < t.borjaCatch || scared)) {
    day.inheritance += b.loot;
    if (b.gold) s.items.push({ type: 'denture', denture: 'gold', loose: true, x: b.x, z: b.z });
    s.stats.borjaCaught++;
    day.dignity = Math.min(1, day.dignity + t.dignityBorja);
    events.push({ type: 'borjaCaught', loot: Math.round(b.loot), scared: near >= t.borjaCatch });
    Object.assign(b, { loot: 0, gold: false, mode: 'leaving' });
  }

  if (b.mode === 'coming') {
    if (walk(b, way(b, b.plan.drawers), t.borjaSpeed, dt) && way(b, b.plan.drawers) === b.plan.drawers) {
      b.mode = 'searching';
      b.heading = -Math.PI / 2;
      events.push({ type: 'borjaSearches' });
    }
  } else if (b.mode === 'searching') {
    const taken = Math.min(day.inheritance, t.borjaSteals * dt);
    day.inheritance -= taken;
    b.loot += taken;
    if (b.loot >= t.borjaPockets || day.inheritance <= 0) {
      b.mode = 'leaving';
      events.push({ type: 'borjaLeaves' });
    }
  } else if (b.mode === 'leaving') {
    const { door } = b.plan;
    const next = way(b, door);
    if (walk(b, next, t.borjaFleeSpeed, dt) && next === door) {
      Object.assign(b, { mode: 'away', wait: t.borjaReturns, loot: 0, gold: false });
      events.push({ type: 'borjaGone' });
    } else if (near < 0.8 && near > 0.01) {
      // Se escurre por un lado en vez de atravesarte.
      b.x += ((b.x - at.x) / near) * t.borjaFleeSpeed * 0.7 * dt;
      b.z += ((b.z - at.z) / near) * t.borjaFleeSpeed * 0.7 * dt;
    }
  }
  return events;
}

/** Avanza hacia un punto; devuelve si ya ha llegado. */
function walk(b: Borja, to: Vec2, speed: number, dt: number): boolean {
  const [dx, dz] = [to.x - b.x, to.z - b.z];
  const d = Math.hypot(dx, dz);
  const step = Math.min(d, speed * dt);
  if (d > 0.001) {
    b.x += (dx / d) * step;
    b.z += (dz / d) * step;
    b.heading = Math.atan2(dz, dx);
  }
  return d - step < 0.05;
}
