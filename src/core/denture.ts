import { Rng } from './rng';
import { isRushing, isTurbo, type GameState } from './player';
import type { Tuning } from './tuning';
import type { Denture, GameEvent, PlayerInput, Vec2 } from './types';

/** Recinto en el que se queda lo que sale volando. */
export interface Area {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Las que te pueden tocar al despertar en vez de la tuya. */
export const WRONG_DENTURES = ['huge', 'tiny', 'horse'] as const satisfies readonly Denture[];

/** Reparte con un azar propio, para no alterar el del resto de la partida. */
export function dealDenture(seed: number, spots: readonly Vec2[]): { worn: Denture; own: Vec2 | null } {
  if (spots.length === 0) return { worn: 'own', own: null };
  const rng = new Rng(seed ^ 0x3c6ef372);
  return { worn: rng.pick(WRONG_DENTURES), own: { ...rng.pick(spots) } };
}

/** La enorme sale disparada si corres mucho rato seguido. */
export function stepDenture(s: GameState, input: PlayerInput, at: Vec2, area: Area, t: Tuning, dt: number): GameEvent[] {
  if (s.phase !== 'playing' || s.denture !== 'huge') return [];
  const fast = s.motion === 'upright' && (isRushing(s, input) || isTurbo(s));
  s.dentureLoose = Math.max(0, s.dentureLoose + (fast ? dt : -dt) / t.hugeHoldSeconds);
  if (s.dentureLoose < 1) return [];
  s.dentureLoose = 0;
  s.denture = 'none';
  const inside = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
  s.items.push({
    type: 'denture',
    denture: 'huge',
    loose: true,
    x: inside(at.x + Math.cos(s.heading) * t.hugeFlight, area.x0 + 0.6, area.x1 - 0.6),
    z: inside(at.z + Math.sin(s.heading) * t.hugeFlight, area.z0 + 0.5, area.z1 - 0.5),
  });
  return [{ type: 'dentureLost' }];
}
