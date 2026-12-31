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

/** Siguiente parada de un sitio a otro, por las puertas y rodeando los muebles; `to` si ya hay paso libre. */
export function wayThrough(l: Level): (from: Vec2, to: Vec2) => Vec2 {
  const doors = wayByDoors(l);
  const blocks = l.furniture.map((f): Area => {
    const [sx, , sz] = l.furnitureSizes[f.type];
    return { x0: f.x - sx / 2 - BODY, x1: f.x + sx / 2 + BODY, z0: f.z - sz / 2 - BODY, z1: f.z + sz / 2 + BODY };
  });
  const free = (a: Vec2, b: Vec2): boolean => !blocks.some((r) => crosses(a, b, r));
  return (from, to) => {
    const next = doors(from, to);
    if (free(from, next)) return next;
    // Camino más corto de esquina en esquina, desde la meta hacia aquí.
    const area = areaAt(l, from);
    const corners = blocks
      .flatMap((r) => [r.x0 - CORNER, r.x1 + CORNER].flatMap((x) => [r.z0 - CORNER, r.z1 + CORNER].map((z) => ({ x, z }))))
      .filter((p) => p.x > area.x0 + 0.2 && p.x < area.x1 - 0.2 && p.z > area.z0 + 0.2 && p.z < area.z1 - 0.2)
      .filter((p) => !blocks.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1));
    const nodes = corners.map((at) => ({ at, cost: free(at, next) ? gap(at, next) : Infinity }));
    for (let changed = true; changed; ) {
      changed = false;
      for (const n of nodes) for (const m of nodes) {
        const cost = m.cost + gap(n.at, m.at);
        if (cost < n.cost - 1e-6 && free(n.at, m.at)) [n.cost, changed] = [cost, true];
      }
    }
    let best = { at: next, cost: Infinity };
    for (const n of nodes) {
      const cost = n.cost + gap(from, n.at);
      if (cost < best.cost && gap(from, n.at) > 0.01 && free(from, n.at)) best = { at: n.at, cost };
    }
    return best.at;
  };
}

/** Holgura para doblar las esquinas sin rozarlas. */
const CORNER = 0.05;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Medio cuerpo de quien pasa junto a un mueble. */
const BODY = 0.3;

/** ¿Pasa el segmento por dentro del rectángulo? */
function crosses(a: Vec2, b: Vec2, r: Area): boolean {
  let [enter, leave] = [0, 1];
  for (const [p, d, min, max] of [[a.x, b.x - a.x, r.x0, r.x1], [a.z, b.z - a.z, r.z0, r.z1]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p <= min || p >= max) return false;
      continue;
    }
    const [t0, t1] = [(min - p) / d, (max - p) / d];
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return leave - enter > 1e-6;
}

function wayByDoors(l: Level): (from: Vec2, to: Vec2) => Vec2 {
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
