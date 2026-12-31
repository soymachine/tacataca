import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Denture } from '../core/types';
import { ball, clay, limb, mesh } from './shapes';

/** Medidas de cada dentadura en metros del modelo; origen en el centro de la boca, z hacia fuera. */
interface Row {
  count: number;
  width: number;
  height: number;
  y: number;
  z: number;
}
interface Shape {
  upper: Row;
  lower: Row;
  gum: number;
  color: number;
}

const SHAPES: Record<Exclude<Denture, 'none'>, Shape> = {
  own: { upper: { count: 6, width: 0.026, height: 0.032, y: 0.014, z: 0.03 }, lower: { count: 6, width: 0.024, height: 0.024, y: -0.02, z: 0.024 }, gum: 0.014, color: 0xfdf8e6 },
  huge: { upper: { count: 6, width: 0.044, height: 0.062, y: -0.022, z: 0.066 }, lower: { count: 6, width: 0.04, height: 0.042, y: -0.078, z: 0.056 }, gum: 0.015, color: 0xffffff },
  tiny: { upper: { count: 4, width: 0.013, height: 0.015, y: 0.009, z: 0.046 }, lower: { count: 4, width: 0.012, height: 0.012, y: -0.012, z: 0.044 }, gum: 0.006, color: 0xffffff },
  gold: { upper: { count: 6, width: 0.032, height: 0.04, y: 0.004, z: 0.052 }, lower: { count: 6, width: 0.029, height: 0.03, y: -0.036, z: 0.046 }, gum: 0.01, color: 0xffc02e },
  horse: { upper: { count: 4, width: 0.044, height: 0.098, y: -0.042, z: 0.088 }, lower: { count: 4, width: 0.036, height: 0.042, y: -0.115, z: 0.07 }, gum: 0.015, color: 0xf0dfa4 },
};
/** Cuánto se retrasan los dientes hacia las comisuras. */
const ARC = 3.4;

export interface Teeth {
  group: THREE.Group;
  /** Fila de abajo, que baja al abrir la boca. */
  lower: THREE.Group;
}

export function buildTeeth(type: Exclude<Denture, 'none'>): Teeth {
  const { upper, lower, gum, color } = SHAPES[type];
  const group = new THREE.Group();
  const enamel = type === 'gold' ? new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.35, emissive: 0x8a5200, emissiveIntensity: 0.5 }) : new THREE.MeshStandardMaterial({ color, roughness: 0.25 });
  const pink = clay(0xd9727a);
  const row = (r: Row, gumSide: number): THREE.Group => {
    const g = new THREE.Group();
    for (let i = 0; i < r.count; i++) {
      const x = (i - (r.count - 1) / 2) * r.width;
      const z = r.z - ARC * x * x;
      const yaw = Math.atan(2 * ARC * x);
      const tooth = mesh(new RoundedBoxGeometry(r.width * 0.93, r.height, r.width * 0.6, 3, r.width * 0.2), enamel);
      tooth.position.set(x, r.y, z);
      tooth.rotation.y = yaw;
      const root = ball(r.width * 0.56, pink);
      root.scale.set(1.05, gum / (r.width * 0.56), 0.75);
      root.position.set(x, r.y + gumSide * r.height * 0.5, z - r.width * 0.08);
      root.rotation.y = yaw;
      g.add(tooth, root);
    }
    return g;
  };
  const jaw = row(lower, -1);
  group.add(row(upper, 1), jaw);
  return { group, lower: jaw };
}

/** Boca pintada encima de la del modelo, con su dentadura. */
export interface Mouth extends Teeth {
  cavity: THREE.Object3D;
}

/** La propia ya viene en el modelo, así que no lleva nada encima. */
export function buildMouth(type: Exclude<Denture, 'own'>): Mouth {
  const group = new THREE.Group();
  const skin = clay(0xdfa28d);
  const lip = clay(0xb5686a);
  const dark = clay(0x3a1518);
  const cavity = new THREE.Group();
  const oval = (m: THREE.Material, x: number, y: number, z: number, depth: number): THREE.Mesh => {
    const o = ball(1, m);
    o.scale.set(x, y, z);
    o.position.z = depth;
    o.castShadow = false;
    return o;
  };
  const cover = oval(skin, 0.118, 0.056, 0.05, -0.012);
  cover.position.y = -0.002;
  let teeth: Teeth = { group: new THREE.Group(), lower: new THREE.Group() };
  switch (type) {
    case 'huge':
      cavity.add(oval(lip, 0.148, 0.078, 0.05, -0.006), oval(dark, 0.134, 0.066, 0.05, 0.004));
      for (const o of cavity.children) o.position.y = -0.045;
      break;
    case 'gold':
      cavity.add(oval(lip, 0.112, 0.056, 0.05, -0.004), oval(dark, 0.1, 0.046, 0.05, 0.006));
      for (const o of cavity.children) o.position.y = -0.016;
      break;
    case 'horse':
      cavity.add(oval(lip, 0.116, 0.092, 0.06, 0), oval(dark, 0.102, 0.08, 0.06, 0.01));
      for (const o of cavity.children) o.position.y = -0.06;
      break;
    case 'tiny':
      group.add(cover);
      cavity.add(oval(lip, 0.046, 0.04, 0.03, 0.02), oval(dark, 0.034, 0.028, 0.03, 0.028));
      break;
    case 'none': {
      // Labios hacia dentro y barbilla arriba.
      group.add(cover);
      const slit = limb(0.009, 0.1, dark);
      slit.rotation.z = Math.PI / 2;
      slit.position.set(0, 0.004, 0.036);
      slit.scale.z = 0.8;
      cavity.add(slit);
      for (const [x, tilt] of [[-0.05, 0.5], [-0.018, 0.15], [0.018, -0.15], [0.05, -0.5]] as const) {
        const fold = limb(0.005, 0.022, clay(0xc4836f));
        fold.position.set(x, 0.026, 0.034 - Math.abs(x) * 0.12);
        fold.rotation.z = tilt;
        cavity.add(fold);
      }
      break;
    }
  }
  if (type !== 'none') teeth = buildTeeth(type);
  group.add(cavity, teeth.group);
  return { group, lower: teeth.lower, cavity };
}

/** Vaso con agua y la dentadura sonriendo dentro; `loose` = tirada, sin vaso. */
export function buildDentureItem(type: Exclude<Denture, 'none'>, loose: boolean): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(1.3);
  const { group } = buildTeeth(type);
  group.scale.setScalar(type === 'tiny' ? 3.4 : 1.9);
  group.position.y = loose ? 0.2 : 0.42;
  g.add(group);
  if (loose) return g;
  const glass = new THREE.MeshStandardMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.58, 24, 1, true), glass);
  cup.position.y = 0.42;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.44, 24), new THREE.MeshStandardMaterial({ color: 0x7fd0ea, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  water.position.y = 0.36;
  const rim = mesh(new THREE.TorusGeometry(0.27, 0.012, 8, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.71;
  g.add(water, cup, rim);
  return g;
}
