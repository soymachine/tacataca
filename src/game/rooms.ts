import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { StationId } from '../core/day';
import { backWalls, type FurnitureType, type Level, type Room } from '../data/level';
import { t } from '../ui/i18n';
import { ball, box, clay, limb, mesh, signPlane } from './shapes';

const WALL_HEIGHT = 2.7;
const LOW_HEIGHT = 0.55;
const LOOK: Record<Room['id'], { wall: number; floor: number }> = {
  bedroom: { wall: 0xe6d3b8, floor: 0xb98a5e },
  tv: { wall: 0xd9b9a0, floor: 0xa9784f },
  dining: { wall: 0xf0dfae, floor: 0xd9c7a0 },
};

export interface Rooms {
  group: THREE.Group;
  /** Rótulos: se quitan mientras estás dentro, que tapan. */
  signs: Map<Room['id'], THREE.Object3D>;
  /** Aros donde sentarse. */
  marks: Map<StationId, THREE.Object3D>;
}

/** Tabiques, suelos, rótulos y muebles de las habitaciones del fondo. */
export function buildRooms(level: Level): Rooms {
  const group = new THREE.Group();
  const signs = new Map<Room['id'], THREE.Object3D>();
  const marks = new Map<StationId, THREE.Object3D>();
  const W = level.halfWidth;
  const plain = clay(0xf4e9cd);
  const cap = clay(0x5f927a);
  for (const w of backWalls(level)) {
    const height = w.low ? LOW_HEIGHT : WALL_HEIGHT;
    const [sx, sz] = [w.x1 - w.x0, w.z1 - w.z0];
    const room = level.rooms.find((r) => w.x0 >= r.x0 - 0.3 && w.x1 <= r.x1 + 0.3 && w.z0 < -W - 0.5);
    const wall = box(sx, height, sz, room ? clay(LOOK[room.id].wall) : plain);
    wall.position.set((w.x0 + w.x1) / 2, height / 2, (w.z0 + w.z1) / 2);
    group.add(wall);
    if (w.low) {
      const top = box(sx + 0.04, 0.07, sz + 0.06, cap);
      top.position.set(wall.position.x, height + 0.03, wall.position.z);
      group.add(top);
    }
  }
  for (const r of level.rooms) {
    const depth = -W - r.z0;
    const floor = mesh(new THREE.PlaneGeometry(r.x1 - r.x0, depth), new THREE.MeshStandardMaterial({ color: LOOK[r.id].floor, roughness: 0.75 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((r.x0 + r.x1) / 2, 0.002, r.z0 + depth / 2);
    floor.castShadow = false;
    const { frame, sign } = doorway(r, -W - 0.1);
    signs.set(r.id, sign);
    group.add(floor, frame);
  }
  for (const f of level.furniture) {
    if (f.type === 'toilet') continue; // Lo pone el baño.
    const view = buildFurniture(f.type, level.furnitureSizes[f.type]);
    view.position.set(f.x, 0, f.z);
    group.add(view);
  }
  for (const p of level.day?.stations ?? []) {
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(p.x, 0.045, p.z);
    marks.set(p.id, mark);
    group.add(mark);
    if (p.id === 'breakfast') {
      const stool = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 24), clay(0x4f9e8f));
      stool.position.set(p.seat.x, 0.45, p.seat.z);
      const leg = mesh(new THREE.CylinderGeometry(0.05, 0.2, 0.42, 16), clay(0x8f5f38));
      leg.position.set(p.seat.x, 0.21, p.seat.z);
      group.add(stool, leg);
    }
  }
  return { group, signs, marks };
}

/** Marco abierto con el nombre de la habitación. */
function doorway(r: Room, z: number): { frame: THREE.Object3D; sign: THREE.Object3D } {
  const g = new THREE.Group();
  const top = new THREE.Group();
  const green = clay(0x2f6b57);
  const [a, b] = r.door;
  for (const x of [a, b]) {
    const post = box(0.12, 2.3, 0.24, green);
    post.position.set(x, 1.15, z);
    g.add(post);
  }
  const lintel = box(b - a + 0.3, 0.42, 0.2, green);
  lintel.position.set((a + b) / 2, 2.45, z);
  const sign = signPlane(t(`zone.${r.id}`), b - a, 0.34, '#2f6b57', '#ffe9a8');
  sign.position.set((a + b) / 2, 2.45, z + 0.11);
  top.add(lintel, sign);
  g.add(top);
  return { frame: g, sign: top };
}

/** Con el origen en el suelo, en el centro de su caja de colisión. */
function buildFurniture(type: Exclude<FurnitureType, 'toilet'>, [sx, sy, sz]: [number, number, number]): THREE.Object3D {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const soft = (w: number, h: number, d: number, color: number, r = 0.08): THREE.Mesh => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), clay(color));
  const wood = 0x8f5f38;
  switch (type) {
    case 'bed':
      add(soft(sx, 0.3, sz, wood), 0, 0.2, 0);
      add(soft(sx - 0.1, 0.24, sz - 0.08, 0xfdf6e6, 0.1), 0, 0.42, 0);
      add(soft(sx * 0.62, 0.12, sz + 0.02, 0x3e7c9a, 0.05), sx * 0.17, 0.52, 0);
      add(soft(0.42, 0.18, sz * 0.66, 0xffffff, 0.09), -sx / 2 + 0.36, 0.6, 0);
      add(soft(0.1, 1.05, sz + 0.06, wood), -sx / 2, 0.55, 0);
      break;
    case 'nightstand': {
      add(soft(sx, sy, sz, wood, 0.04), 0, sy / 2, 0);
      add(mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.22, 14), clay(0xe6b655)), 0, sy + 0.11, 0);
      add(mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.24, 18), new THREE.MeshStandardMaterial({ color: 0xffe6a6, emissive: 0xffc861, emissiveIntensity: 0.6 })), 0, sy + 0.33, 0);
      break;
    }
    case 'wardrobe':
      add(soft(sx, sy, sz, 0x7a4d2c, 0.05), 0, sy / 2, 0);
      for (const s of [-1, 1]) {
        add(soft(sx / 2 - 0.09, sy - 0.2, 0.05, 0x9a6a41, 0.02), (s * sx) / 4, sy / 2, sz / 2);
        add(ball(0.04, clay(0xe6b655)), s * 0.09, sy / 2, sz / 2 + 0.05);
      }
      break;
    case 'tv': {
      add(soft(sx, 0.55, sz, wood, 0.05), 0, 0.275, 0);
      add(soft(1.3, 0.9, sz - 0.05, 0x3b3230, 0.1), 0, 1.0, 0);
      add(mesh(new RoundedBoxGeometry(0.98, 0.7, 0.05, 3, 0.02), new THREE.MeshStandardMaterial({ color: 0x7fd0ea, emissive: 0x4fb2d8, emissiveIntensity: 0.7 })), -0.1, 1.02, sz / 2);
      for (const y of [1.18, 0.96]) add(ball(0.045, clay(0xe6b655)), 0.52, y, sz / 2);
      for (const s of [-1, 1]) add(limb(0.012, 0.5, clay(0xb9c6c9)), s * 0.16, 1.68, 0).rotation.z = -s * 0.5;
      break;
    }
    case 'sofa': {
      // De espaldas a la cámara: mira hacia la tele.
      const color = 0xb5533c;
      add(soft(sx, 0.42, sz, color, 0.12), 0, 0.25, 0);
      add(soft(sx, sy, 0.28, color, 0.12), 0, sy / 2, sz / 2 - 0.14);
      for (const s of [-1, 1]) add(soft(0.26, 0.62, sz, color, 0.12), s * (sx / 2 - 0.13), 0.31, 0);
      add(soft(sx * 0.5, 0.05, 0.34, 0xf4e9cd, 0.02), 0, sy + 0.01, sz / 2 - 0.14);
      break;
    }
    case 'sideboard':
      add(soft(sx, sy, sz, wood, 0.05), 0, sy / 2, 0);
      for (const s of [-1, 0, 1]) add(ball(0.035, clay(0xe6b655)), s * 0.6, sy * 0.6, sz / 2 + 0.02);
      add(mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.24, 14), clay(0x3e7cc0)), -0.5, sy + 0.12, 0);
      for (const [x, y] of [[-0.58, 0.36], [-0.5, 0.44], [-0.42, 0.36]] as const) add(ball(0.08, clay(0xd8442f)), x, sy + y, 0);
      break;
    case 'table': {
      add(mesh(new THREE.CylinderGeometry(0.07, 0.1, sy, 14), clay(wood)), 0, sy / 2, 0);
      add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 24), clay(wood)), 0, 0.03, 0);
      add(mesh(new THREE.CylinderGeometry(sx / 2, sx / 2 + 0.03, 0.09, 36), clay(0xfaf3e2)), 0, sy, 0);
      for (const [x, z, c] of [[-0.38, 0, 0xffffff], [0.36, 0.12, 0xffffff]] as const) {
        add(mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.03, 24), clay(c)), x, sy + 0.06, z);
        add(soft(0.17, 0.07, 0.13, 0xd9a050, 0.03), x, sy + 0.1, z);
        add(mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 14), clay(0x3e7cc0)), x * 0.7, sy + 0.1, z + 0.28);
      }
      break;
    }
    case 'counter': {
      add(soft(sx, sy, sz, 0x4f9e8f, 0.05), 0, sy / 2, 0);
      add(soft(sx + 0.1, 0.08, sz + 0.1, 0xf4e9cd, 0.03), 0, sy, 0);
      const flan = (x: number): void => {
        add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 20), clay(0xffffff)), x, sy + 0.06, 0.12);
        add(mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.13, 20), clay(0xf0c040)), x, sy + 0.13, 0.12);
        add(mesh(new THREE.CylinderGeometry(0.083, 0.085, 0.03, 20), clay(0x8a4a1c)), x, sy + 0.2, 0.12);
      };
      for (const x of [-1.8, -1.35, -0.9, -0.45]) flan(x);
      const pot = new THREE.MeshStandardMaterial({ color: 0xb9c6c9, metalness: 0.4, roughness: 0.35 });
      add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 24), pot), 0.7, sy + 0.23, 0);
      add(mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.5, 20), pot), 1.5, sy + 0.28, 0);
      break;
    }
  }
  return g;
}
