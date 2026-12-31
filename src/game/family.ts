import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Borja } from '../core/borja';
import type { GameState } from '../core/player';
import type { Tuning } from '../core/tuning';
import type { Virtudes } from '../core/virtudes';
import type { Nurse } from '../core/world';
import type { Puppet } from './cast';
import { SIDES } from './rig';
import { box, clay, limb, mesh } from './shapes';
import { buildTeeth } from './teeth';

/** Giro que falta para mirar a un ángulo, por el lado corto. */
const toward = (now: number, wanted: number): number => Math.atan2(Math.sin(wanted - now), Math.cos(wanted - now));

/** Doña Virtudes, en su sillón, haciendo punto y esperando víctima. */
export class VirtudesView {
  readonly group = new THREE.Group();
  private readonly knitting = new THREE.Group();
  private look = 0;

  constructor(private readonly puppet: Puppet) {
    const velvet = clay(0x4f7f8f);
    const soft = (x: number, y: number, z: number, px: number, py: number, pz: number): void => {
      const m = mesh(new RoundedBoxGeometry(x, y, z, 3, 0.09), velvet);
      m.position.set(px, py, pz);
      this.group.add(m);
    };
    // Asiento corto: las piernas le cuelgan por delante.
    soft(0.56, 0.42, 0.95, -0.12, 0.24, 0);
    soft(0.24, 1.3, 1.02, -0.42, 0.7, 0);
    for (const s of [-1, 1]) soft(0.6, 0.3, 0.18, -0.1, 0.58, s * 0.53);

    const wool = clay(0xe0607a);
    const piece = box(0.04, 0.24, 0.26, wool);
    piece.position.y = -0.12;
    this.knitting.add(piece);
    for (const s of [-1, 1]) {
      const needle = limb(0.012, 0.36, clay(0xe6b655));
      needle.rotation.x = s * 1.1;
      this.knitting.add(needle);
    }
    this.group.add(puppet.view, this.knitting);
  }

  say(text: string, now: number, seconds: number): void {
    this.puppet.voice.say(text, now, seconds);
  }

  head(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.group.position).add(new THREE.Vector3(0, 1.72, 0));
  }

  update(v: Virtudes | null, time: number, eusebio: { x: number; z: number }): void {
    this.group.visible = v !== null;
    if (!v) return;
    this.group.position.set(v.x, 0, v.z);
    // El sillón mira al pasillo; la cabeza sigue a la presa.
    this.group.rotation.y = -Math.PI / 2;
    const angry = v.duel !== null;
    const aim = THREE.MathUtils.clamp(toward(this.group.rotation.y, -Math.atan2(eusebio.z - v.z, eusebio.x - v.x)), -1.2, 1.2);
    this.look += (aim - this.look) * 0.12;

    const { rig } = this.puppet;
    rig.reset();
    this.puppet.sit(0.62);
    this.puppet.torso({
      pitch: angry ? 0.16 : 0.02,
      yaw: angry ? this.look * 0.4 : 0,
      headYaw: this.look,
      headPitch: angry ? 0.05 * Math.sin(time * 11) : 0.12,
      headRoll: angry ? 0.07 * Math.sin(time * 8) : 0.04 * Math.sin(time * 1.4),
    });
    // Si le contestan bien, se le van las cejas arriba.
    const beaten = v.duel?.answer === 'good';
    this.puppet.face.show({ open: this.puppet.voice.open(time), angry: angry && !beaten ? 1 : 0, up: beaten ? 1 : 0 });
    for (const [side, sign] of SIDES) {
      const accusing = angry && (sign > 0 ? this.look <= 0 : this.look > 0);
      if (accusing) {
        const c = Math.cos(this.look);
        const n = -Math.sin(this.look) * sign;
        this.puppet.point(side, sign, [0.36 * c, 0.02 + 0.05 * Math.sin(time * 12), 0.36 * n], [c, 0.08, n]);
      } else {
        const stitch = 0.02 * Math.sin(time * 8 + sign);
        this.puppet.arm(side, sign, [0.28, -0.2 + (angry ? 0 : stitch), -0.06], [0.75, 0.1, -0.65], [0, -1, 0], 0.7);
      }
    }
    const free = rig.position('LeftHandMiddle1').add(rig.position('RightHandMiddle1')).multiplyScalar(0.5);
    this.knitting.visible = !angry;
    this.knitting.position.copy(free).add(new THREE.Vector3(0.03, 0.02, 0));
    rig.apply();
  }
}

/** Borja: gomina, jersey a los hombros y la mano muy larga. */
export class BorjaView {
  readonly group = new THREE.Group();
  private readonly loot = new THREE.Group();
  private readonly gold = buildTeeth('gold').group;
  private readonly last = new THREE.Vector2();
  private walked = 0;

  constructor(private readonly puppet: Puppet) {
    // Lo que se lleva: billetes asomando por el bolsillo y, si cae, la de oro en la mano.
    for (let i = 0; i < 4; i++) {
      const note = box(0.02, 0.18, 0.11, clay(0x6fae6a));
      note.position.set(0, (i % 2) * 0.03, i * 0.02);
      note.rotation.set(0.2 * i, 0.3 * i, 0.3 - 0.2 * i);
      this.loot.add(note);
    }
    this.group.add(puppet.view);
    puppet.attach('Hips', this.loot, [-0.05, 0.05, 0.27]);
    this.gold.scale.setScalar(2);
    this.group.add(this.gold);
  }

  say(text: string, now: number, seconds: number): void {
    this.puppet.voice.say(text, now, seconds);
  }

  head(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.group.position).add(new THREE.Vector3(0, 2.5, 0));
  }

  update(b: Borja | null, time: number): void {
    this.group.visible = b !== null && b.mode !== 'away';
    if (!b) return;
    const moved = Math.hypot(b.x - this.last.x, b.z - this.last.y);
    this.last.set(b.x, b.z);
    if (moved < 0.5) this.walked += moved;
    this.group.position.set(b.x, 0, b.z);
    this.group.rotation.y += toward(this.group.rotation.y, -b.heading) * 0.2;
    this.loot.visible = b.loot > 200;
    this.gold.visible = b.gold;

    const { puppet } = this;
    puppet.rig.reset();
    const searching = b.mode === 'searching';
    const chasing = b.mode === 'chasing';
    const cycle = this.walked / 1.15;
    const swing = Math.sin(cycle * Math.PI * 2);
    puppet.torso({
      pitch: searching ? 0.3 : b.mode === 'leaving' ? 0.28 : chasing ? 0.2 : 0,
      roll: searching ? 0 : swing * 0.05,
      yaw: searching ? 0.15 * Math.sin(time * 3) : swing * 0.12,
      // De vez en cuando mira por encima del hombro.
      headYaw: searching ? 1.1 * Math.max(0, Math.sin(time * 1.1)) ** 6 : 0,
      headPitch: searching ? 0.25 : -0.05,
    });
    puppet.walk(cycle, searching ? 0 : 0.26, 0.12);
    const scared = b.mode === 'leaving' && !b.gold;
    puppet.face.show({ open: puppet.voice.open(time), angry: chasing ? 1 : b.gold ? 0.6 : 0, up: scared ? 1 : searching ? Math.max(0, Math.sin(time * 1.1)) ** 6 : 0 });
    for (const [side, sign] of SIDES) {
      if (searching) puppet.arm(side, sign, [0.36 + 0.07 * Math.sin(time * 13 + sign * 1.5), -0.12 + 0.12 * Math.sin(time * 13 + sign * 1.5), -0.02], [1, -0.2, 0], [0, -1, 0], 0.4);
      else if (chasing) puppet.arm(side, sign, [0.42, 0.02 + 0.05 * Math.sin(time * 9 + sign), 0], [1, 0.15, 0], [0, -1, 0], 0.35 + 0.3 * Math.sin(time * 9));
      else if (b.gold && sign > 0) puppet.arm(side, sign, [0.12, 0.42, 0.1], [0.2, 1, 0], [1, 0, 0], 0.8);
      else puppet.swing(side, sign, -sign * swing * 0.22);
    }
    this.gold.position.copy(puppet.rig.position('RightHandMiddle1')).add(new THREE.Vector3(0.02, 0.1, 0));
    puppet.rig.apply();
  }
}

/** Remedios, con su campo de visión pintado en el suelo. */
export class NurseView {
  readonly group = new THREE.Group();
  readonly sight: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shape = '';
  private lastX = 0;
  private walked = 0;

  constructor(private readonly puppet: Puppet) {
    this.group.add(puppet.view);
    this.sight = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.sight.rotation.x = -Math.PI / 2;
    this.sight.position.y = 0.045;
  }

  say(text: string, now: number, seconds: number): void {
    this.puppet.voice.say(text, now, seconds);
  }

  head(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.group.position).add(new THREE.Vector3(0, 2.3, 0));
  }

  update(n: Nurse | null, s: GameState, t: Tuning, time: number, at: { x: number; z: number }): void {
    this.group.visible = n !== null;
    this.sight.visible = n !== null && n.calm === 0 && !n.holding && s.phase === 'playing';
    if (!n) return;
    const moved = Math.abs(n.x - this.lastX);
    this.lastX = n.x;
    if (moved < 0.5) this.walked += moved;
    this.group.position.set(n.x, 0, n.z);
    // Al reñir se encara con él; si no, mira por donde va.
    const wanted = n.holding ? -Math.atan2(at.z - n.z, at.x - n.x) : n.facing > 0 ? 0 : Math.PI;
    this.group.rotation.y += toward(this.group.rotation.y, wanted) * 0.18;

    const { puppet } = this;
    puppet.rig.reset();
    const cycle = this.walked / 0.9;
    const swing = Math.sin(cycle * Math.PI * 2);
    puppet.torso({
      pitch: n.holding ? 0.18 : 0.02 + 0.1 * n.suspicion,
      roll: n.holding ? 0 : swing * 0.06,
      yaw: n.holding ? 0 : swing * 0.1,
      headPitch: n.holding ? 0.12 + 0.05 * Math.sin(time * 9) : 0,
      headRoll: n.holding ? 0.06 * Math.sin(time * 7) : 0,
    });
    puppet.face.show({ open: puppet.voice.open(time), angry: n.holding ? 1 : n.suspicion, up: n.calm > 0 && !n.holding ? 0.6 : 0 });
    puppet.walk(n.holding ? 0 : cycle, n.holding ? 0 : 0.2, 0.08);
    for (const [side, sign] of SIDES) {
      if (n.holding && sign > 0) puppet.point(side, sign, [0.32, 0.12 + 0.07 * Math.sin(time * 14), -0.02], [0.9, 0.5, 0]);
      else if (n.holding) puppet.arm(side, sign, [-0.02, -0.36, 0.14], [0.6, -0.5, -0.6], [0, -0.3, -1], 0.4); // En jarras.
      else puppet.swing(side, sign, -sign * swing * 0.16);
    }
    puppet.rig.apply();

    const shape = `${t.nurseSight}/${t.nurseAngle}`;
    if (shape !== this.shape) {
      this.shape = shape;
      const half = (t.nurseAngle * Math.PI) / 180;
      this.sight.geometry.dispose();
      this.sight.geometry = new THREE.CircleGeometry(t.nurseSight, 32, -half, half * 2);
    }
    this.sight.position.x = n.x;
    this.sight.position.z = n.z;
    this.sight.rotation.z = n.facing > 0 ? 0 : Math.PI;
    this.sight.material.color.setHex(0xffc24a).lerp(new THREE.Color(0xe0402f), n.suspicion);
    this.sight.material.opacity = 0.28 + 0.3 * n.suspicion;
  }
}
