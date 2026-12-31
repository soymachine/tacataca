import type { Surface, Vec2 } from '../core/types';
import type { WorldPlan } from '../core/world';
import raw from './level.json';

export type PropType = keyof typeof raw.propTypes;

export interface Level extends WorldPlan {
  length: number;
  halfWidth: number;
  start: Vec2;
  bathroom: { x: number; halfWidth: number };
  surfaces: { type: Exclude<Surface, 'floor'>; x0: number; x1: number; z0: number; z1: number }[];
  props: { type: PropType; x: number; z: number; rot: number }[];
  propTypes: Record<PropType, { size: [number, number, number]; mass: number; hardness: number }>;
}

export const level = raw as unknown as Level;

export function surfaceAt(l: Level, p: Vec2): Surface {
  for (const s of l.surfaces) if (p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1) return s.type;
  return 'floor';
}
