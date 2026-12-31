import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Borja } from '../core/borja';
import type { Virtudes } from '../core/virtudes';
import { ball, box, clay, limb, mesh } from './shapes';
import { buildTeeth } from './teeth';

// De formas simples, como Remedios, hasta que tengan su propio modelo. Miran hacia +x.
type Vec = [number, number, number];
const at = <T extends THREE.Object3D>(o: T, [x, y, z]: Vec): T => {
  o.position.set(x, y, z);
  return o;
};

function eyes(head: THREE.Group, front: number, y: number, lid: number, brow: number): void {
  for (const side of [-1, 1]) {
    head.add(at(ball(0.05, clay(0xffffff)), [front, y, side * 0.09]), at(ball(0.022, clay(0x2b2523)), [front + 0.044, y, side * 0.085]));
    const b = at(box(0.03, 0.028, 0.11, clay(brow)), [front + 0.025, y + 0.08, side * 0.095]);
    b.rotation.x = side * lid;
    head.add(b);
  }
}

/** Doña Virtudes, en su sillón, haciendo punto y esperando víctima. */
export class VirtudesView {
  readonly group = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly mouth: THREE.Mesh;
  private readonly hands: THREE.Object3D[] = [];
  private readonly arm = new THREE.Group();

  constructor() {
    const velvet = clay(0x4f7f8f);
    const dress = clay(0x7a4a96);
    const skin = clay(0xe8b696);
    const hair = clay(0xd9cfe8);
    const wool = clay(0xe0607a);
    const soft = (x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => mesh(new RoundedBoxGeometry(x, y, z, 3, 0.09), m);
    this.group.add(at(soft(0.85, 0.4, 0.9, velvet), [0, 0.25, 0]), at(soft(0.24, 1.25, 0.95, velvet), [-0.38, 0.68, 0]));
    for (const s of [-1, 1]) this.group.add(at(soft(0.8, 0.28, 0.2, velvet), [0.02, 0.6, s * 0.46]));

    const chest = at(ball(0.3, dress), [-0.08, 0.86, 0]);
    chest.scale.set(0.95, 1.15, 1.05);
    const lap = at(limb(0.21, 0.24, dress), [0.18, 0.55, 0]);
    lap.rotation.x = Math.PI / 2;
    this.group.add(chest, lap);
    for (const s of [-1, 1]) {
      const shin = at(limb(0.075, 0.26, skin), [0.42, 0.28, s * 0.13]);
      const slipper = at(ball(0.1, wool), [0.5, 0.08, s * 0.13]);
      slipper.scale.set(1.5, 0.7, 0.9);
      const hand = at(ball(0.075, skin), [0.32, 0.86, s * 0.1]);
      const needle = at(limb(0.012, 0.34, clay(0xe6b655)), [0.02, 0.1, -s * 0.03]);
      needle.rotation.x = s * 0.7;
      hand.add(needle);
      this.hands.push(hand);
      const sleeve = at(limb(0.08, 0.24, dress), [0.12, 0.88, s * 0.24]);
      sleeve.rotation.set(-s * 0.5, 0, 1.2);
      this.group.add(shin, slipper, hand, sleeve);
    }
    this.group.add(at(box(0.05, 0.26, 0.24, wool), [0.36, 0.72, 0]));
    // Collar de perlas: ella no se sienta a insultar de cualquier manera.
    for (let i = -3; i <= 3; i++) this.group.add(at(ball(0.032, clay(0xffffff)), [0.2 - Math.abs(i) * 0.02, 1.08 + Math.abs(i) * 0.014, i * 0.055]));

    this.head.position.set(-0.02, 1.36, 0);
    const skull = ball(0.25, skin);
    const mane = at(ball(0.285, hair), [-0.07, 0.07, 0]);
    this.head.add(skull, mane, at(ball(0.16, hair), [-0.1, 0.34, 0]));
    for (const s of [-1, 0, 1]) this.head.add(at(ball(0.1, hair), [0.1, 0.23, s * 0.12]));
    const nose = at(ball(0.055, clay(0xd99a80)), [0.26, -0.03, 0]);
    this.mouth = at(ball(0.06, clay(0xc22f55)), [0.215, -0.135, 0]);
    this.mouth.scale.set(0.5, 0.35, 1);
    this.head.add(nose, this.mouth);
    eyes(this.head, 0.2, 0.045, 0.4, 0x8d7fa0);
    const rims = clay(0xc22f55);
    for (const s of [-1, 1]) {
      const rim = at(mesh(new THREE.TorusGeometry(0.078, 0.013, 8, 24), rims), [0.262, 0.04, s * 0.09]);
      rim.rotation.y = Math.PI / 2;
      this.head.add(rim, at(ball(0.035, clay(0xffd23f)), [0, -0.08, s * 0.26]));
    }
    this.group.add(this.head);

    // El dedo acusador, que solo sale al discutir.
    const forearm = at(limb(0.065, 0.26, skin), [0.16, 0, 0]);
    forearm.rotation.z = Math.PI / 2;
    const finger = at(limb(0.024, 0.12, skin), [0.46, 0, 0]);
    finger.rotation.z = Math.PI / 2;
    this.arm.add(forearm, at(ball(0.08, skin), [0.35, 0, 0]), finger);
    this.arm.position.set(0.08, 1.02, 0.28);
    this.group.add(this.arm);
  }

  update(v: Virtudes | null, time: number, eusebio: { x: number; z: number }): void {
    this.group.visible = v !== null;
    if (!v) return;
    this.group.position.set(v.x, 0, v.z);
    const angry = v.duel !== null;
    // El sillón mira al pasillo; la cabeza sigue a la presa.
    this.group.rotation.y = -Math.PI / 2;
    const aim = -Math.atan2(eusebio.z - v.z, eusebio.x - v.x) + Math.PI / 2;
    const turn = THREE.MathUtils.clamp(Math.atan2(Math.sin(aim), Math.cos(aim)), -1.3, 1.3);
    this.head.rotation.y += (turn - this.head.rotation.y) * 0.12;
    this.head.rotation.z = angry ? 0.06 * Math.sin(time * 9) : 0.05 * Math.sin(time * 1.4) - 0.08;
    this.mouth.scale.y = angry ? 0.5 + 0.7 * Math.abs(Math.sin(time * 10)) : 0.35;
    this.arm.visible = angry;
    this.arm.rotation.set(0, turn, 0.25 + 0.2 * Math.sin(time * 12));
    this.hands.forEach((h, i) => (h.position.y = 0.86 + (angry ? 0 : 0.025 * Math.sin(time * 8 + i * Math.PI))));
  }
}

/** Borja: gomina, jersey a los hombros y la mano muy larga. */
export class BorjaView {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly legs: THREE.Object3D[] = [];
  private readonly arms: THREE.Object3D[] = [];
  private readonly loot = new THREE.Group();
  private readonly gold = buildTeeth('gold').group;
  private last = new THREE.Vector2();
  private walked = 0;

  constructor() {
    const polo = clay(0xf29bb0);
    const jumper = clay(0x2c5a8c);
    const chino = clay(0xd8c49a);
    const skin = clay(0xe8a878);
    const hair = new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.25 });
    const chest = at(limb(0.23, 0.36, polo), [0, 1.14, 0]);
    const hips = at(limb(0.21, 0.08, chino), [0, 0.86, 0]);
    this.body.add(chest, hips);
    // El jersey, anudado: imprescindible.
    const collar = at(mesh(new THREE.TorusGeometry(0.21, 0.075, 10, 24), jumper), [0, 1.45, 0]);
    collar.rotation.x = Math.PI / 2;
    this.body.add(collar);
    for (const s of [-1, 1]) {
      const sleeve = at(limb(0.055, 0.2, jumper), [0.23, 1.28, s * 0.05]);
      sleeve.rotation.x = s * 0.25;
      this.body.add(sleeve);
    }

    const head = at(new THREE.Group(), [0, 1.8, 0]);
    const skull = ball(0.23, skin);
    skull.scale.set(1, 1.1, 0.95);
    const slick = at(ball(0.25, hair), [-0.07, 0.09, 0]);
    slick.scale.set(1.05, 0.95, 1);
    const quiff = at(ball(0.13, hair), [0.11, 0.24, 0]);
    quiff.scale.set(1.1, 0.7, 1.4);
    const smile = at(box(0.03, 0.05, 0.17, clay(0xffffff)), [0.2, -0.115, 0]);
    head.add(skull, slick, quiff, at(ball(0.05, clay(0xd88f62)), [0.24, -0.02, 0]), smile);
    eyes(head, 0.185, 0.05, -0.25, 0x3a2416);
    this.body.add(head);

    for (const s of [-1, 1]) {
      const arm = at(new THREE.Object3D(), [0, 1.36, s * 0.26]);
      arm.add(at(limb(0.075, 0.12, polo), [0, -0.08, 0]), at(limb(0.055, 0.28, skin), [0, -0.32, 0]), at(ball(0.08, skin), [0, -0.54, 0]));
      this.arms.push(arm);
      const leg = at(new THREE.Object3D(), [0, 0.82, s * 0.12]);
      const loafer = at(ball(0.1, clay(0x6b3a1e)), [0.06, -0.74, 0]);
      loafer.scale.set(1.6, 0.7, 0.9);
      leg.add(at(limb(0.085, 0.52, chino), [0, -0.36, 0]), loafer);
      this.legs.push(leg);
      this.body.add(arm, leg);
    }

    // Lo que se lleva: billetes asomando y, si cae, la de oro en la mano.
    for (let i = 0; i < 4; i++) {
      const note = at(box(0.02, 0.16, 0.1, clay(0x6fae6a)), [-0.12, 0.98 + (i % 2) * 0.03, 0.2 + i * 0.015]);
      note.rotation.set(0.2 * i, 0.3 * i, 0.3 - 0.2 * i);
      this.loot.add(note);
    }
    this.gold.scale.setScalar(2);
    this.gold.position.set(0, -0.68, 0);
    this.arms[1]?.add(this.gold);
    this.body.add(this.loot);
    this.group.add(this.body);
  }

  update(b: Borja | null, time: number): void {
    this.group.visible = b !== null && b.mode !== 'away';
    if (!b) return;
    const moved = Math.hypot(b.x - this.last.x, b.z - this.last.y);
    this.last.set(b.x, b.z);
    if (moved < 0.5) this.walked += moved;
    const swing = b.mode === 'searching' ? 0 : Math.sin(this.walked * 5.5) * 0.6;
    this.group.position.set(b.x, Math.abs(swing) * 0.06, b.z);
    const turn = Math.atan2(Math.sin(-b.heading - this.body.rotation.y), Math.cos(-b.heading - this.body.rotation.y));
    this.body.rotation.y += turn * 0.2;
    this.body.rotation.z = b.mode === 'searching' ? -0.22 : b.mode === 'leaving' ? -0.16 : 0;
    this.loot.visible = b.loot > 200;
    this.gold.visible = b.gold;
    const [armL, armR] = this.arms;
    const [legL, legR] = this.legs;
    if (legL && legR) [legL.rotation.z, legR.rotation.z] = [swing, -swing];
    if (!armL || !armR) return;
    const reaching = b.mode === 'chasing';
    // Registrar cajones es un trabajo a dos manos.
    armL.rotation.z = b.mode === 'searching' ? 1.3 + 0.5 * Math.sin(time * 13) : reaching ? 1.5 + 0.15 * Math.sin(time * 9) : -swing;
    armR.rotation.z = b.mode === 'searching' ? 1.3 - 0.5 * Math.sin(time * 13) : reaching ? 1.5 - 0.15 * Math.sin(time * 9) : b.gold ? 2.4 : swing;
  }
}
