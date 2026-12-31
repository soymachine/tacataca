import * as THREE from 'three';
import { clay, mesh } from './shapes';

/** Centro del puño en coordenadas del andador; z positiva = derecha. */
export const GRIP = new THREE.Vector3(0.04, 0.85, 0.28);

export function buildWalker(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d3d6, metalness: 0.55, roughness: 0.35 });
  const rubber = clay(0x3a3a3a);
  const grip = clay(0xe9a82f);
  const tube = (a: [number, number, number], b: [number, number, number], r = 0.022, m: THREE.Material = metal): void => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const t = mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 10), m);
    t.position.copy(from).add(to).multiplyScalar(0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    g.add(t);
  };
  for (const s of [-1, 1]) {
    const z = s * 0.28;
    tube([-0.17, 0.04, z * 1.08], [-0.1, 0.84, z]);
    tube([0.22, 0.04, z * 1.08], [0.13, 0.84, z]);
    tube([-0.1, 0.84, z], [0.13, 0.84, z]);
    tube([-0.09, 0.85, z], [0.12, 0.85, z], 0.036, grip);
    tube([-0.14, 0.4, z * 1.04], [0.18, 0.4, z * 1.04], 0.016);
    for (const x of [-0.17, 0.22]) {
      const tip = mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 10), rubber);
      tip.position.set(x, 0.04, z * 1.08);
      g.add(tip);
    }
  }
  tube([0.155, 0.62, -0.285], [0.155, 0.62, 0.285]);
  tube([0.18, 0.4, -0.29], [0.18, 0.4, 0.29], 0.016);
  return g;
}

/** Bastón con el puño en el origen, colgando hacia abajo. */
export const CANE_LENGTH = 0.82;

export function buildCane(): THREE.Group {
  const g = new THREE.Group();
  const wood = clay(0x8a4f24);
  const stick = mesh(new THREE.CylinderGeometry(0.024, 0.02, CANE_LENGTH, 10), wood);
  stick.position.y = -CANE_LENGTH / 2;
  const handle = mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 16, Math.PI), clay(0xe9a82f));
  handle.position.set(0.075, 0, 0);
  const tip = mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.06, 10), clay(0x3a3a3a));
  tip.position.y = -CANE_LENGTH + 0.03;
  g.add(stick, handle, tip);
  return g;
}
