import * as THREE from 'three';
import type { GameState } from '../core/player';
import type { Tuning } from '../core/tuning';
import type { Item } from '../core/world';
import { box, clay, mesh } from './shapes';
import type { Speaker } from '../ui/hud';
import type { Cast } from './cast';
import { BorjaView, NurseView, VirtudesView } from './family';
import { buildDentureItem } from './teeth';
import { buildCane, buildWalker, CANE_LENGTH } from './walker';

/** Objetos por el suelo y Remedios, con su campo de visión pintado. */
export class Residents {
  readonly group = new THREE.Group();
  private readonly items = new Map<Item, THREE.Object3D>();
  private readonly nurse: NurseView;
  private readonly virtudes: VirtudesView;
  private readonly borja: BorjaView;

  constructor(cast: Cast) {
    this.nurse = new NurseView(cast.remedios);
    this.virtudes = new VirtudesView(cast.virtudes);
    this.borja = new BorjaView(cast.borja);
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

  /** Mueve la boca lo que dure la frase. */
  say(who: Speaker, text: string, now: number, seconds: number): void {
    this[who].say(text, now, seconds);
  }

  /** Encima de la cabeza de quien habla, para su bocadillo. */
  head(who: Speaker, target: THREE.Vector3): THREE.Vector3 {
    return this[who].head(target);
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
