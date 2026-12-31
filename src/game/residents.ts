import * as THREE from 'three';
import type { GameState } from '../core/player';
import type { Tuning } from '../core/tuning';
import type { Item, Nurse } from '../core/world';
import { ball, box, clay, limb, mesh } from './shapes';
import { BorjaView, VirtudesView } from './family';
import { buildDentureItem } from './teeth';
import { buildCane, buildWalker, CANE_LENGTH } from './walker';

/** Objetos por el suelo y Remedios, con su campo de visión pintado. */
export class Residents {
  readonly group = new THREE.Group();
  private readonly items = new Map<Item, THREE.Object3D>();
  private readonly nurse = new NurseView();

  private readonly virtudes = new VirtudesView();
  private readonly borja = new BorjaView();

  constructor() {
    this.group.add(this.nurse.group, this.nurse.sight, this.virtudes.group, this.borja.group);
  }

  update(s: GameState, t: Tuning, time: number, at: { x: number; z: number }): void {
    for (const [item, view] of this.items) {
      if (s.items.includes(item)) continue;
      this.group.remove(view);
      this.items.delete(item);
    }
    for (const item of s.items) {
      let view = this.items.get(item);
      if (!view) {
        view = buildItem(item);
        view.position.set(item.x, 0, item.z);
        this.items.set(item, view);
        this.group.add(view);
      }
      const bobbing = view.children[0];
      if (bobbing && item.type !== 'walker') {
        bobbing.position.y = 0.08 + 0.05 * Math.sin(time * 3);
        bobbing.rotation.y = time * 1.2;
      }
    }
    this.nurse.update(s.nurse, s, t, time, at);
    this.virtudes.update(s.virtudes, time, at);
    this.borja.update(s.borja, time);
  }

  virtudesHead(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.virtudes.group.position).add(new THREE.Vector3(0, 1.85, 0));
  }

  borjaHead(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.borja.group.position).add(new THREE.Vector3(0, 2.3, 0));
  }

  nurseHead(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.nurse.group.position).add(new THREE.Vector3(0, 2.15, 0));
  }
}

function buildItem({ type, denture = 'own', loose = false }: Item): THREE.Object3D {
  const g = new THREE.Group();
  if (type === 'walker') {
    g.add(buildWalker());
    return g;
  }
  const floating = new THREE.Group();
  if (type === 'denture') {
    floating.add(buildDentureItem(denture, loose));
  } else if (type === 'cane') {
    const cane = buildCane();
    cane.position.y = CANE_LENGTH + 0.05;
    floating.add(cane);
  } else {
    const white = clay(0xffffff);
    const pack = box(0.42, 0.34, 0.26, clay(0x7cc4e8));
    pack.position.y = 0.45;
    const label = box(0.3, 0.16, 0.28, white);
    label.position.y = 0.45;
    const top = mesh(new THREE.CapsuleGeometry(0.08, 0.2, 6, 12), white);
    top.rotation.z = Math.PI / 2;
    top.position.y = 0.66;
    floating.add(pack, label, top);
  }
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  g.add(floating, halo);
  return g;
}

/** Remedios, de formas simples hasta que tenga su propio modelo. */
class NurseView {
  readonly group = new THREE.Group();
  readonly sight: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly body = new THREE.Group();
  private readonly legs: THREE.Object3D[] = [];
  private readonly arms: THREE.Object3D[] = [];
  private shape = '';
  private lastX = 0;
  private walked = 0;

  constructor() {
    const uniform = clay(0xf6fbfa);
    const trim = clay(0x2f9c8f);
    const skin = clay(0xd99a72);
    const hair = clay(0x5b2f1d);
    const dark = clay(0x2b2523);

    const skirt = mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.62, 22), uniform);
    skirt.position.y = 0.72;
    const chest = limb(0.25, 0.22, uniform);
    chest.position.y = 1.16;
    const belt = mesh(new THREE.CylinderGeometry(0.262, 0.268, 0.09, 22), trim);
    belt.position.y = 1.0;
    const watch = ball(0.04, clay(0xe9a82f));
    watch.position.set(0.24, 1.22, 0.1);
    this.body.add(skirt, chest, belt, watch);

    const head = new THREE.Group();
    head.position.y = 1.64;
    const skull = ball(0.25, skin);
    const mane = ball(0.27, hair);
    mane.position.set(-0.05, 0.05, 0);
    const bun = ball(0.13, hair);
    bun.position.set(-0.16, 0.27, 0);
    const cap = box(0.12, 0.13, 0.3, uniform);
    cap.position.set(0.09, 0.28, 0);
    cap.rotation.z = -0.25;
    const cross = box(0.02, 0.07, 0.07, clay(0xc8352b));
    cross.position.set(0.155, 0.27, 0);
    const nose = ball(0.045, clay(0xc9835c));
    nose.position.set(0.25, -0.02, 0);
    const mouth = box(0.03, 0.025, 0.13, clay(0xb03a3a));
    mouth.position.set(0.225, -0.12, 0);
    head.add(skull, mane, bun, cap, cross, nose, mouth);
    for (const side of [-1, 1]) {
      const eye = ball(0.045, clay(0xffffff));
      eye.position.set(0.205, 0.05, side * 0.09);
      const pupil = ball(0.02, dark);
      pupil.position.set(0.245, 0.05, side * 0.088);
      const brow = box(0.03, 0.025, 0.1, hair);
      brow.position.set(0.225, 0.125, side * 0.095);
      brow.rotation.x = side * 0.35;
      head.add(eye, pupil, brow);

      const arm = new THREE.Object3D();
      arm.position.set(0, 1.32, side * 0.27);
      const sleeve = limb(0.08, 0.16, uniform);
      sleeve.position.y = -0.1;
      const forearm = limb(0.06, 0.2, skin);
      forearm.position.y = -0.34;
      const hand = ball(0.09, skin);
      hand.position.y = -0.52;
      const finger = limb(0.026, 0.09, skin);
      finger.position.y = -0.64;
      arm.add(sleeve, forearm, hand, finger);
      this.arms.push(arm);

      const leg = new THREE.Object3D();
      leg.position.set(0, 0.5, side * 0.13);
      const shin = limb(0.065, 0.28, uniform);
      shin.position.y = -0.22;
      const shoe = ball(0.1, trim);
      shoe.scale.set(1.5, 0.7, 0.9);
      shoe.position.set(0.05, -0.43, 0);
      leg.add(shin, shoe);
      this.legs.push(leg);
      this.body.add(arm, leg);
    }
    this.body.add(head);
    this.group.add(this.body);

    this.sight = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.sight.rotation.x = -Math.PI / 2;
    this.sight.position.y = 0.045;
  }

  update(n: Nurse | null, s: GameState, t: Tuning, time: number, at: { x: number; z: number }): void {
    this.group.visible = n !== null;
    this.sight.visible = n !== null && n.calm === 0 && !n.holding && s.phase === 'playing';
    if (!n) return;
    const moved = Math.abs(n.x - this.lastX);
    this.lastX = n.x;
    if (moved < 0.5) this.walked += moved;
    const swing = Math.sin(this.walked * 8) * 0.45;
    this.group.position.set(n.x, Math.abs(swing) * 0.05, n.z);
    // Al reñir se encara con él; si no, mira por donde va.
    const wanted = n.holding ? -Math.atan2(at.z - n.z, at.x - n.x) : n.facing > 0 ? 0 : Math.PI;
    const turn = Math.atan2(Math.sin(wanted - this.body.rotation.y), Math.cos(wanted - this.body.rotation.y));
    this.body.rotation.y += turn * 0.18;

    const [armL, armR] = this.arms;
    const [legL, legR] = this.legs;
    if (legL && legR) [legL.rotation.z, legR.rotation.z] = [swing, -swing];
    if (armL && armR) {
      armL.rotation.set(0, 0, n.holding ? 0 : -swing * 0.8);
      armR.rotation.set(0, 0, n.holding ? 1.9 + 0.35 * Math.sin(time * 14) : swing * 0.8 + n.suspicion * 1.5);
    }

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
