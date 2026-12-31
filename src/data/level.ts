import type { Area } from '../core/denture';
import type { Surface, Vec2 } from '../core/types';
import type { WorldPlan } from '../core/world';
import furnitureSizes from './furniture.json';
import lunes from './lunes.json';
import pasillo from './pasillo.json';
import propTypes from './props.json';

export type PropType = keyof typeof propTypes;
export type FurnitureType = keyof typeof furnitureSizes;
type Size = [number, number, number];

/** Habitación al fondo del pasillo; `door` = de dónde a dónde va el hueco. */
export interface Room {
  id: 'bedroom' | 'tv' | 'dining';
  x0: number;
  x1: number;
  z0: number;
  door: [number, number];
}

export interface Wall extends Area {
  /** Recortada para que la cámara vea lo que hay detrás. */
  low: boolean;
}

export interface Level extends WorldPlan {
  length: number;
  halfWidth: number;
  start: Vec2;
  bathroom: { x: number; halfWidth: number };
  rooms: Room[];
  furniture: { type: FurnitureType; x: number; z: number }[];
  surfaces: { type: Exclude<Surface, 'floor'>; x0: number; x1: number; z0: number; z1: number }[];
  props: { type: PropType; x: number; z: number; rot: number }[];
  propTypes: Record<PropType, { size: Size; mass: number; hardness: number }>;
  furnitureSizes: Record<FurnitureType, Size>;
}

const shared = { rooms: [], furniture: [], propTypes, furnitureSizes };
/** El prototipo de la fase 1: solo el pasillo y el baño. Se juega con ?pasillo. */
export const hallwayLevel = { ...shared, ...pasillo } as unknown as Level;
export const mondayLevel = { ...shared, ...lunes } as unknown as Level;

/** Extremo derecho del baño, contando desde su puerta. */
export const BATHROOM_DEPTH = 2.5;
const THICK = 0.2;
/** Trozo de pared que se recorta a la derecha de cada habitación: la cámara mira desde ahí. */
const CUT = 1.4;

/** Tabiques del lado del fondo: el del pasillo con sus huecos y los de cada habitación. */
export function backWalls(l: Level): Wall[] {
  const z1 = -l.halfWidth;
  const z0 = z1 - THICK;
  const walls: Wall[] = [];
  let x = 0;
  for (const r of l.rooms) {
    if (r.x0 > x) walls.push({ x0: x, x1: r.x0, z0, z1, low: false });
    walls.push({ x0: r.x0, x1: r.door[0], z0, z1, low: true }, { x0: r.door[1], x1: r.x1 + CUT, z0, z1, low: true });
    walls.push({ x0: r.x0 - THICK, x1: r.x1 + THICK, z0: r.z0 - THICK, z1: r.z0, low: false });
    walls.push({ x0: r.x0 - THICK, x1: r.x0, z0: r.z0, z1: z0, low: false }, { x0: r.x1, x1: r.x1 + THICK, z0: r.z0, z1: z0, low: true });
    x = r.x1 + CUT;
  }
  walls.push({ x0: x, x1: l.length + 3, z0, z1, low: false });
  return walls;
}

export function roomAt(l: Level, p: Vec2): Room | null {
  return p.z < -l.halfWidth ? (l.rooms.find((r) => p.x >= r.x0 && p.x <= r.x1) ?? null) : null;
}

export function zoneAt(l: Level, p: Vec2): Room['id'] | 'hallway' | 'bathroom' {
  return roomAt(l, p)?.id ?? (p.x > l.length ? 'bathroom' : 'hallway');
}

export function areaAt(l: Level, p: Vec2): Area {
  const room = roomAt(l, p);
  if (room) return { x0: room.x0, x1: room.x1, z0: room.z0, z1: -l.halfWidth };
  const side = { z0: -l.halfWidth, z1: l.halfWidth };
  return p.x > l.length ? { x0: l.length, x1: l.length + BATHROOM_DEPTH, ...side } : { x0: 0, x1: l.length, ...side };
}

export function surfaceAt(l: Level, p: Vec2): Surface {
  for (const s of l.surfaces) if (p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1) return s.type;
  return 'floor';
}

/** Siguiente parada de un sitio a otro pasando por las puertas; `to` si ya hay paso libre. */
export function wayThrough(l: Level): (from: Vec2, to: Vec2) => Vec2 {
  const z = -l.halfWidth - THICK / 2;
  return (from, to) => {
    const here = roomAt(l, from);
    const there = roomAt(l, to);
    const inBath = from.x > l.length;
    if (!here && inBath !== to.x > l.length) {
      const lined = Math.abs(from.z) < l.bathroom.halfWidth - 0.3;
      return { x: l.length + (lined === inBath ? -0.7 : 0.7), z: 0 };
    }
    if (here !== there) {
      const [a, b] = (here ?? there)!.door;
      const door = { x: (a + b) / 2, z: here ? z + 0.7 : z - 0.7 };
      // Primero se pone a la altura de la puerta; luego la cruza.
      const lined = from.x > a + 0.3 && from.x < b - 0.3;
      return lined ? door : { x: door.x, z: here ? z - 0.7 : z + 0.7 };
    }
    return to;
  };
}
