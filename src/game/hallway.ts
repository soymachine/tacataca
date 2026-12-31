import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Level, PropType } from '../data/level';
import { t } from '../ui/i18n';
import { ball, box, canvasTexture, clay, limb, mesh } from './shapes';

const WALL_HEIGHT = 2.7;
const GREEN = 0x8fbfa4;
const CREAM = 0xf4e9cd;

export interface Hallway {
  group: THREE.Group;
  /** Hojas batientes del baño, estilo saloon; rotation.y = 0 cerradas. */
  doors: THREE.Object3D[];
  toilet: { x: number; z: number };
  props: THREE.Object3D[];
}

export function buildHallway(level: Level): Hallway {
  const group = new THREE.Group();
  const { length: L, halfWidth: W } = level;

  const tiles = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#efe5cb';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#d5dfc9';
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    c.strokeStyle = 'rgba(90,100,80,.25)';
    c.lineWidth = 2;
    c.strokeRect(0, 0, 64, 64);
    c.strokeRect(64, 64, 64, 64);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set((L + 3) / 1.2, (W * 2) / 1.2);
  const floor = mesh(new THREE.PlaneGeometry(L + 3, W * 2), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((L + 3) / 2, 0, 0);
  floor.castShadow = false;
  group.add(floor);

  // Pared del fondo: zócalo verde, pasamanos y cuadros. La de delante se recorta.
  const backWall = box(L + 3, WALL_HEIGHT, 0.2, clay(CREAM));
  backWall.position.set((L + 3) / 2, WALL_HEIGHT / 2, -W - 0.1);
  const dado = box(L, 1.05, 0.06, clay(GREEN));
  dado.position.set(L / 2, 0.525, -W + 0.0);
  const rail = limb(0.045, L - 0.6, clay(0xa8703f));
  rail.rotation.z = Math.PI / 2;
  rail.position.set(L / 2, 1.08, -W + 0.12);
  const curb = box(L + 3, 0.14, 0.2, clay(0x5f927a));
  curb.position.set((L + 3) / 2, 0.07, W + 0.1);
  const startWall = box(0.2, WALL_HEIGHT, W * 2 + 0.4, clay(CREAM));
  startWall.position.set(-0.1, WALL_HEIGHT / 2, 0);
  group.add(backWall, dado, rail, curb, startWall);
  for (let x = 4, i = 0; x < L - 2; x += 5.5, i++) group.add(i % 2 ? picture(x, -W + 0.03, i) : roomDoor(x, -W + 0.03, i + 1));

  for (const s of level.surfaces) group.add(s.type === 'carpet' ? carpet(s) : puddle(s));

  const toilet = { x: L + 1.75, z: -W + 0.95 };
  const doors = buildBathroom(group, level, toilet);
  const props = level.props.map((p) => {
    const o = buildProp(p.type, level.propTypes[p.type].size);
    group.add(o);
    return o;
  });
  return { group, doors, toilet, props };
}

function carpet(s: { x0: number; x1: number; z0: number; z1: number }): THREE.Object3D {
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  const map = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#8e2f36';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#e6b655';
    c.lineWidth = 10;
    c.strokeRect(22, 22, 468, 212);
    c.lineWidth = 4;
    c.strokeRect(40, 40, 432, 176);
    c.fillStyle = '#e6b655';
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(96 + i * 80, 128);
      c.rotate(Math.PI / 4);
      c.fillRect(-24, -24, 48, 48);
      c.fillStyle = '#2f5f6b';
      c.fillRect(-13, -13, 26, 26);
      c.fillStyle = '#e6b655';
      c.restore();
    }
  });
  const g = new THREE.Group();
  const rug = mesh(new THREE.BoxGeometry(w, 0.03, d), new THREE.MeshStandardMaterial({ map, roughness: 1 }));
  rug.position.set((s.x0 + s.x1) / 2, 0.015, (s.z0 + s.z1) / 2);
  g.add(rug);
  // El borde levantado avisa de dónde se tropieza.
  for (const x of [s.x0, s.x1]) {
    const lip = limb(0.035, d - 0.07, clay(0xe6b655));
    lip.rotation.x = Math.PI / 2;
    lip.position.set(x, 0.035, (s.z0 + s.z1) / 2);
    g.add(lip);
  }
  return g;
}

function puddle(s: { x0: number; x1: number; z0: number; z1: number }): THREE.Object3D {
  const w = (s.x1 - s.x0) / 2;
  const d = (s.z1 - s.z0) / 2;
  const shape = new THREE.Shape();
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    // Superelipse ondulada: se ajusta bien al rectángulo que usa la regla.
    const round = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.45;
    const wave = 1 - 0.035 * (1 + Math.sin(a * 7));
    const px = round(Math.cos(a)) * w * wave;
    const py = round(Math.sin(a)) * d * wave;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  const water = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: 0x4fa9d6, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0.1 }),
  );
  water.receiveShadow = true;
  water.rotation.x = -Math.PI / 2;
  water.position.set((s.x0 + s.x1) / 2, 0.012, (s.z0 + s.z1) / 2);
  const g = new THREE.Group();
  g.add(water);
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 6; i++) {
    const streak = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.35 + (i % 3) * 0.2, 4, 8), shine);
    streak.scale.z = 0.05;
    streak.rotation.set(-Math.PI / 2, 0, 0.9);
    streak.position.set(s.x0 + w * 2 * ((i + 0.6) / 6.2), 0.016, (s.z0 + s.z1) / 2 + d * 0.6 * Math.sin(i * 2.3));
    g.add(streak);
  }
  return g;
}

function roomDoor(x: number, z: number, number: number): THREE.Object3D {
  const g = new THREE.Group();
  const frame = box(1.25, 2.2, 0.08, clay(0x5f927a));
  frame.position.y = 1.1;
  const leaf = box(1.05, 2.08, 0.1, clay(0xc58f5c));
  leaf.position.set(0, 1.04, 0.02);
  const knob = ball(0.06, clay(0xe6b655));
  knob.position.set(0.38, 1, 0.12);
  const plate = signPlane(String(100 + number), 0.4, 0.22, '#f4e9cd', '#2f6b57');
  plate.position.set(0, 1.65, 0.08);
  g.add(frame, leaf, knob, plate);
  g.position.set(x, 0, z);
  return g;
}

function picture(x: number, z: number, i: number): THREE.Object3D {
  const g = new THREE.Group();
  const frame = box(0.95, 0.75, 0.06, clay(0x8a5a33));
  const sky = ['#9fd0dd', '#f0b36a', '#b7c9e8'][i % 3] ?? '#9fd0dd';
  const map = canvasTexture(128, 96, (c) => {
    c.fillStyle = sky;
    c.fillRect(0, 0, 128, 96);
    c.fillStyle = '#fff3c4';
    c.beginPath();
    c.arc(92, 28, 12, 0, 7);
    c.fill();
    c.fillStyle = '#2f7f94';
    c.fillRect(0, 56, 128, 16);
    c.fillStyle = '#e8cf94';
    c.fillRect(0, 70, 128, 26);
    c.fillStyle = '#d8442f';
    c.beginPath();
    c.arc(36, 66, 18, Math.PI, 0);
    c.fill();
    c.fillRect(34, 66, 4, 22);
  });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map }));
  art.position.z = 0.035;
  g.add(frame, art);
  g.position.set(x, 1.75, z);
  g.rotation.z = Math.sin(i * 5) * 0.05;
  return g;
}

function signPlane(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const map = canvasTexture(Math.round(w * 320), Math.round(h * 320), (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${c.canvas.height * 0.62}px "Bowlby One", sans-serif`;
    c.fillText(text, c.canvas.width / 2, c.canvas.height * 0.54, c.canvas.width * 0.92);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
}

/** El baño, tratado como lo que es: el paraíso. Devuelve las bisagras. */
function buildBathroom(group: THREE.Group, level: Level, toilet: { x: number; z: number }): THREE.Object3D[] {
  const L = level.length;
  const W = level.halfWidth;
  const D = level.bathroom.halfWidth;
  const wall = clay(CREAM);
  const jamb = W - D;
  for (const s of [-1, 1]) {
    // La cámara mira desde el baño hacia el pasillo: esta pared se recorta entera.
    const h = 0.5;
    const side = box(0.2, h, jamb, wall);
    side.position.set(L + 0.1, h / 2, s * (D + jamb / 2));
    const post = box(0.26, 2.3, 0.14, clay(0x2f6b57));
    post.position.set(L + 0.1, 1.15, s * (D + 0.06));
    group.add(side, post);
  }
  const lintel = box(0.2, 0.5, D * 2 + 0.24, clay(0x2f6b57));
  lintel.position.set(L + 0.1, 2.45, 0);
  const sign = signPlane(t('bathroomSign'), 1.7, 0.42, '#2f6b57', '#ffe9a8');
  sign.rotation.y = Math.PI / 2;
  sign.position.set(L + 0.21, 2.45, 0);
  group.add(lintel, sign);

  const back = box(0.2, 0.14, W * 2 + 0.4, clay(0x5f927a));
  back.position.set(L + 3.1, 0.07, 0);
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(2.9, W * 2), new THREE.MeshStandardMaterial({ color: 0xcfeaf0, roughness: 0.4 }));
  inside.rotation.x = -Math.PI / 2;
  inside.position.set(L + 1.55, 0.01, 0);
  group.add(back, inside);

  const porcelain = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const bowl = mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.45, 24), porcelain);
  bowl.position.set(toilet.x, 0.23, toilet.z);
  const seat = mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 28), porcelain);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(toilet.x, 0.47, toilet.z);
  const tank = mesh(new RoundedBoxGeometry(0.75, 0.6, 0.28, 3, 0.06), porcelain);
  tank.position.set(toilet.x, 0.8, toilet.z - 0.5);
  const glow = new THREE.PointLight(0xffe08a, 14, 7, 1.6);
  glow.position.set(L + 1.2, 2, 0);
  group.add(bowl, seat, tank, glow);

  return [-1, 1].map((side) => {
    const hinge = new THREE.Object3D();
    hinge.position.set(L + 0.1, 0, side * D);
    const wood = clay(0xe9a82f);
    const leaf = mesh(new RoundedBoxGeometry(0.08, 0.85, D - 0.04, 2, 0.03), wood);
    leaf.position.set(0, 0.95, (-side * D) / 2);
    hinge.add(leaf);
    for (const y of [0.72, 0.88, 1.04, 1.2]) {
      const slat = box(0.11, 0.05, D * 0.72, clay(0xc98718));
      slat.position.set(0, y, (-side * D) / 2);
      hinge.add(slat);
    }
    group.add(hinge);
    return hinge;
  });
}

/** Cada objeto se construye centrado en su caja de colisión. */
function buildProp(type: PropType, [sx, sy, sz]: [number, number, number]): THREE.Object3D {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
    m.position.set(x, y - sy / 2, z);
    g.add(m);
    return m;
  };
  switch (type) {
    case 'chair': {
      const wood = clay(0xa8703f);
      const pad = clay(0x4f9e8f);
      for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.06, 0.45, 0.06, wood), x * (sx / 2 - 0.05), 0.225, z * (sz / 2 - 0.05));
      add(mesh(new RoundedBoxGeometry(sx, 0.12, sz, 3, 0.05), pad), 0, 0.5, 0);
      add(mesh(new RoundedBoxGeometry(0.1, 0.48, sz, 3, 0.05), pad), -sx / 2 + 0.05, 0.78, 0);
      break;
    }
    case 'cart': {
      const metal = new THREE.MeshStandardMaterial({ color: 0xb9c6c9, metalness: 0.4, roughness: 0.4 });
      for (const y of [0.25, 0.62, 0.98]) add(mesh(new RoundedBoxGeometry(sx, 0.07, sz, 2, 0.03), metal), 0, y, 0);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        add(box(0.05, 0.95, 0.05, metal), x * (sx / 2 - 0.05), 0.55, z * (sz / 2 - 0.05));
        add(ball(0.07, clay(0x3a3a3a)), x * (sx / 2 - 0.05), 0.07, z * (sz / 2 - 0.05));
      }
      const colors = [0xd8442f, 0xffffff, 0xe9a82f, 0x4f9e8f, 0xf0a0b0];
      for (let i = 0; i < 5; i++) add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.17, 12), clay(colors[i] ?? 0xffffff)), -sx / 2 + 0.2 + i * 0.22, 1.09, i % 2 ? 0.14 : -0.1);
      add(box(0.5, 0.24, 0.42, clay(0xfbf8f0)), -0.2, 0.78, 0);
      break;
    }
    case 'plant': {
      add(mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.4, 18), clay(0xc4683f)), 0, 0.2, 0);
      const leaf = clay(0x3f8a4d);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        const l = add(ball(0.13, leaf), Math.cos(a) * 0.16, 0.75 + (i % 3) * 0.18, Math.sin(a) * 0.16);
        l.scale.set(0.6, 2.5, 0.9);
        l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      }
      break;
    }
    case 'boxes': {
      add(mesh(new RoundedBoxGeometry(sx, sy, sz, 2, 0.02), clay(0xcfa066)), 0, sy / 2, 0);
      add(box(0.12, sy + 0.01, sz + 0.01, clay(0xe9d8a6)), 0, sy / 2, 0);
      break;
    }
    case 'sign': {
      const yellow = clay(0xf5c62c);
      for (const s of [-1, 1]) add(box(0.04, 0.82, sz, yellow), s * 0.11, 0.4, 0).rotation.z = s * 0.24;
      for (const s of [-1, 1]) {
        const mark = add(signPlane('!', 0.26, 0.4, '#f5c62c', '#2b2523'), s * 0.14, 0.42, 0);
        mark.rotation.set(0, (s * Math.PI) / 2, 0);
        mark.rotateX(-0.24);
      }
      break;
    }
    case 'bucket': {
      add(mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 20), clay(0x3e7cc0)), 0, 0.2, 0);
      add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), clay(0xbfe6f5)), 0, 0.4, 0);
      const stick = add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.2, 8), clay(0xc58f5c)), 0.12, 0.85, 0);
      stick.rotation.z = -0.25;
      break;
    }
  }
  return g;
}
