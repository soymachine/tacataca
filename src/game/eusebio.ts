import * as THREE from 'three';
import type { GameState } from '../core/player';
import { hasWalker, isTurbo } from '../core/player';
import type { RagdollPart } from './physics';
import { ball, clay, limb, mesh } from './shapes';

/**
 * Eusebio, hecho con formas simples. Un esqueleto invisible calcula la pose y
 * cada pieza visible la copia; en las caídas la pieza copia al muñeco de trapo.
 */
const HIP_Y = 0.6;
const NECK = new THREE.Vector3(0.04, 0.6, 0);
const SHOULDER = { x: 0.05, y: 0.46, z: 0.29 };
const HIP_JOINT = { y: 0.02, z: 0.13 };
const ARM = 0.52;
const GRIP = new THREE.Vector3(0.03, 0.84, 0.27);
const WALKER_AHEAD = 0.52;
const DOWN = new THREE.Vector3(0, -1, 0);

type PartName = 'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR';

export interface PoseInput {
  state: GameState;
  rushing: boolean;
  speed: number;
  /** Fase dentro del pulso musical, 0-1. */
  beat: number;
  /** Segundos desde el último golpe de andador. */
  sinceTap: number;
  sinceRecover: number;
  time: number;
  /** 0 de pie, 1 sentado en el trono. */
  seated: number;
}

export class Eusebio {
  readonly view = new THREE.Group();
  readonly walker = buildWalker();
  private readonly root = new THREE.Object3D();
  private readonly nodes = {} as Record<PartName, THREE.Object3D>;
  private readonly views = {} as Record<PartName, THREE.Group>;
  private readonly walkerNode = new THREE.Object3D();
  private readonly pupils: THREE.Mesh[] = [];
  private readonly mouth: THREE.Mesh;
  private readonly stars = new THREE.Group();

  readonly parts: RagdollPart[];

  constructor() {
    const node = (name: PartName, parent: THREE.Object3D, x: number, y: number, z: number): void => {
      const n = new THREE.Object3D();
      n.position.set(x, y, z);
      parent.add(n);
      this.nodes[name] = n;
      const v = new THREE.Group();
      this.views[name] = v;
      this.view.add(v);
    };
    node('torso', this.root, 0, HIP_Y, 0);
    node('head', this.nodes.torso, NECK.x, NECK.y, NECK.z);
    node('armL', this.nodes.torso, SHOULDER.x, SHOULDER.y, -SHOULDER.z);
    node('armR', this.nodes.torso, SHOULDER.x, SHOULDER.y, SHOULDER.z);
    node('legL', this.root, 0, HIP_Y + HIP_JOINT.y, -HIP_JOINT.z);
    node('legR', this.root, 0, HIP_Y + HIP_JOINT.y, HIP_JOINT.z);
    this.root.add(this.walkerNode);

    this.mouth = this.buildBody();
    this.view.add(this.walker, this.stars);

    const starGeometry = new THREE.OctahedronGeometry(0.07);
    for (let i = 0; i < 4; i++) {
      const star = new THREE.Mesh(starGeometry, new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      star.position.set(Math.cos((i * Math.PI) / 2) * 0.42, 0, Math.sin((i * Math.PI) / 2) * 0.42);
      this.stars.add(star);
    }

    const part = (name: PartName, halfHeight: number, radius: number, offset: [number, number, number], mass: number, at?: [number, number, number]): RagdollPart => ({
      name, view: this.views[name], mass, shape: { halfHeight, radius, offset },
      ...(at ? { joint: { parent: 'torso', at } } : {}),
    });
    this.parts = [
      part('torso', 0.1, 0.25, [0, 0.27, 0], 10),
      part('head', 0, 0.3, [0, 0.27, 0], 4, [NECK.x, NECK.y, 0]),
      part('armL', 0.18, 0.08, [0, -0.28, 0], 1.2, [SHOULDER.x, SHOULDER.y, -SHOULDER.z]),
      part('armR', 0.18, 0.08, [0, -0.28, 0], 1.2, [SHOULDER.x, SHOULDER.y, SHOULDER.z]),
      part('legL', 0.18, 0.1, [0, -0.3, 0], 2.5, [0, HIP_JOINT.y, -HIP_JOINT.z]),
      part('legR', 0.18, 0.1, [0, -0.3, 0], 2.5, [0, HIP_JOINT.y, HIP_JOINT.z]),
    ];
  }

  headPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.views.head.position).add(new THREE.Vector3(0, 0.75, 0));
  }

  /**
   * Coloca cada pieza. `ragdoll` da el transform físico de una pieza y `weight`
   * cuánto manda (1 = muñeco de trapo, 0 = pose animada).
   */
  update(x: number, z: number, p: PoseInput, weight: number, ragdoll: (name: string) => { p: THREE.Vector3; q: THREE.Quaternion } | null): void {
    const s = p.state;
    this.root.position.set(x, 0, z);
    this.root.rotation.set(0, -s.heading, 0);
    this.pose(p);
    this.root.updateMatrixWorld(true);

    for (const name of Object.keys(this.nodes) as PartName[]) this.place(this.views[name], this.nodes[name], weight, ragdoll(name));
    this.place(this.walker, this.walkerNode, ragdoll('walker') ? (hasWalker(s) ? weight : 1) : 0, ragdoll('walker'));
    this.walker.visible = hasWalker(s) || ragdoll('walker') !== null;

    this.stars.visible = weight === 1 && s.motionTime > 0.5;
    if (this.stars.visible) {
      this.headPosition(this.stars.position);
      this.stars.rotation.set(0.15, p.time * 4, 0);
    }
  }

  private place(view: THREE.Object3D, node: THREE.Object3D, weight: number, phys: { p: THREE.Vector3; q: THREE.Quaternion } | null): void {
    node.matrixWorld.decompose(view.position, view.quaternion, view.scale);
    if (!phys || weight <= 0) return;
    view.position.lerp(phys.p, weight);
    view.quaternion.slerp(phys.q, weight);
    view.scale.lerp(new THREE.Vector3(1, 1, 1), weight);
  }

  private pose({ state: s, rushing, speed, beat, sinceTap, sinceRecover, time, seated }: PoseInput): void {
    const { torso, head, armL, armR, legL, legR } = this.nodes;
    const turbo = isTurbo(s);
    const moving = Math.min(1, speed / 0.6);
    const cycle = s.gait * Math.PI * 2;
    const swing = Math.sin(cycle);
    const shaky = (1 - s.balance) ** 1.5;
    const urge = Math.max(0, (s.bladder - 0.7) / 0.3);
    const upright = s.motion === 'upright';

    // Tronco: chepa, vaivén de pato y temblor según el equilibrio.
    let pitch = turbo ? 0.62 : rushing ? 0.5 : 0.2 + 0.04 * moving;
    let roll = swing * moving * (rushing || turbo ? 0.13 : 0.1) + shaky * 0.4 * Math.sin(time * 6.3) * (upright ? 1 : 0);
    pitch += shaky * 0.16 * Math.sin(time * 4.7);
    const bob = Math.abs(Math.cos(cycle)) * moving * (rushing ? 0.05 : turbo ? 0.08 : 0.025);
    const wiggle = urge * 0.12 * Math.sin(time * 13);
    const settle = Math.exp(-sinceRecover * 5) * Math.sin(sinceRecover * 22) * 0.4;
    roll += settle;

    torso.position.y = HIP_Y + bob;
    torso.rotation.set(roll, wiggle, -pitch);
    head.rotation.set(-roll * 0.8, wiggle * -1.5, pitch * 0.85 + 0.05 * Math.sin(cycle * 2) * moving);

    // Piernas: pasitos cortos. Con urgencia, rodillas juntas.
    const reach = rushing ? 0.62 : turbo ? 0.85 : 0.34;
    const knock = urge * 0.22;
    for (const [leg, side, sign] of [[legL, -1, 1], [legR, 1, -1]] as const) {
      const a = sign * swing * reach * moving;
      leg.position.y = HIP_Y + HIP_JOINT.y + Math.max(0, sign * Math.cos(cycle)) * moving * (rushing || turbo ? 0.12 : 0.045);
      leg.rotation.set(side * knock, 0, a);
    }

    // Andador: sube antes del pulso y cae justo en él si hay racha.
    const inStreak = s.rhythm.streak > 0;
    const slam = Math.exp(-sinceTap * 14);
    const lift = inStreak ? Math.sin(Math.PI * beat) * (turbo ? 0.26 : 0.17) : Math.max(0, Math.sin(cycle)) * moving * (rushing ? 0.09 : 0.05);
    this.walkerNode.position.set(WALKER_AHEAD + (rushing ? 0.06 : 0) + slam * 0.08, lift * (1 - slam), 0);
    this.walkerNode.rotation.set(0, 0, inStreak ? -0.1 * Math.sin(Math.PI * beat) : 0);
    this.walkerNode.scale.set(1 + slam * 0.1, 1 - slam * 0.14, 1 + slam * 0.1);

    if (s.motion === 'stumble') this.poseStumble(s, time);
    if (s.phase === 'accident') this.poseAccident(time);
    if (seated > 0) this.poseSeated(seated, time);

    this.root.updateMatrixWorld(true);
    const windmill = s.motion === 'stumble';
    for (const [arm, side] of [[armL, -1], [armR, 1]] as const) {
      arm.scale.set(1, 1, 1);
      if (windmill) {
        arm.rotation.set(side * -1.2, 0, side * time * 19);
      } else if (s.phase === 'accident') {
        arm.rotation.set(side * 0.35, 0, 0.55);
      } else if (!hasWalker(s)) {
        arm.rotation.set(side * -0.25, 0, -side * swing * moving * (rushing ? 1.2 : 0.5) + 0.3);
      } else {
        this.reachGrip(arm, side);
      }
    }

    const wide = windmill || s.motion === 'fallen' ? 1 : seated * 0.7;
    this.mouth.scale.set(1, 0.35 + wide * 1.3 + (rushing || turbo ? 0.45 : 0) + urge * 0.3 * Math.abs(Math.sin(time * 9)), 1 + wide * 0.1);
    for (const pupil of this.pupils) pupil.position.y = 0.33 + (windmill ? 0.02 * Math.sin(time * 40) : 0);
  }

  private poseStumble(s: GameState, time: number): void {
    const { torso, head, legL, legR } = this.nodes;
    // Inclinación hacia la caída, pasada al sistema local de Eusebio.
    const c = Math.cos(s.heading);
    const n = Math.sin(s.heading);
    const forward = s.fallDir.x * c + s.fallDir.z * n;
    const side = -s.fallDir.x * n + s.fallDir.z * c;
    const lean = Math.min(0.95, 0.25 + s.motionTime * 0.85);
    torso.rotation.set(side * lean, 0, -forward * lean - 0.05);
    head.rotation.set(-side * lean * 0.5, 0, forward * lean * 0.4);
    const raised = side >= 0 ? legL : legR;
    const planted = side >= 0 ? legR : legL;
    raised.rotation.set(side * 1.1 + 0.15 * Math.sin(time * 25), 0, 0.3);
    planted.rotation.set(0, 0, 0.12 * Math.sin(time * 30));
    this.walkerNode.rotation.x = side * lean * 0.45;
    this.walkerNode.position.y = 0.08;
  }

  private poseAccident(time: number): void {
    const { torso, head, legL, legR } = this.nodes;
    torso.rotation.set(0.02 * Math.sin(time * 30), 0, -0.3);
    head.rotation.set(0, 0, -0.35);
    legL.rotation.set(-0.3, 0, 0);
    legR.rotation.set(0.3, 0, 0);
  }

  private poseSeated(amount: number, time: number): void {
    const { torso, head, legL, legR } = this.nodes;
    const sigh = Math.sin(time * 1.6);
    torso.position.y = HIP_Y - 0.02 * amount;
    torso.rotation.set(0.04 * sigh, 0, 0.05 * amount);
    head.rotation.set(0.08 * sigh, 0, 0.22 * amount);
    // Las piernas no le llegan al suelo.
    legL.rotation.set(-0.12, 0, amount * (1.15 + 0.12 * Math.sin(time * 5)));
    legR.rotation.set(0.12, 0, amount * (1.15 - 0.12 * Math.sin(time * 5)));
    this.walkerNode.position.x = WALKER_AHEAD + 0.18 * amount;
  }

  private reachGrip(arm: THREE.Object3D, side: number): void {
    const grip = new THREE.Vector3(GRIP.x, GRIP.y, GRIP.z * side);
    this.walkerNode.localToWorld(grip);
    this.nodes.torso.worldToLocal(grip).sub(arm.position);
    const distance = grip.length();
    arm.quaternion.setFromUnitVectors(DOWN, grip.divideScalar(distance));
    arm.scale.y = THREE.MathUtils.clamp(distance / ARM, 0.75, 1.35);
  }

  /** Construye las piezas visibles y devuelve la boca, que se anima aparte. */
  private buildBody(): THREE.Mesh {
    const skin = clay(0xf0b48c);
    const cardigan = clay(0xb8433a);
    const shirt = clay(0xf3ead2);
    const trousers = clay(0x6d5a48);
    const white = clay(0xfbf8f0);
    const dark = clay(0x2b2523);
    const slipper = clay(0x2f5f8f);

    const { torso, head, armL, armR, legL, legR } = this.views;
    const belly = limb(0.25, 0.2, cardigan);
    belly.position.y = 0.3;
    belly.scale.set(1.02, 1, 1.08);
    const waist = mesh(new THREE.CylinderGeometry(0.262, 0.23, 0.2, 20), trousers);
    waist.position.y = 0.09;
    const front = ball(0.17, shirt);
    front.scale.set(0.5, 1.15, 0.62);
    front.position.set(0.185, 0.36, 0);
    torso.add(belly, waist, front);
    for (const y of [0.24, 0.34]) {
      const button = ball(0.022, dark);
      button.position.set(0.265, y, 0.1);
      torso.add(button);
    }

    const skull = ball(0.31, skin);
    skull.position.y = 0.27;
    skull.scale.set(0.95, 1.06, 0.96);
    const nose = ball(0.105, clay(0xe5916f));
    nose.position.set(0.34, 0.23, 0);
    nose.scale.set(1.15, 0.9, 0.9);
    const mouth = mesh(new THREE.SphereGeometry(0.075, 16, 12), dark);
    mouth.position.set(0.265, 0.08, 0);
    const moustache = ball(0.1, white);
    moustache.scale.set(0.55, 0.42, 1.55);
    moustache.position.set(0.3, 0.145, 0);
    head.add(skull, nose, mouth, moustache);
    for (const side of [-1, 1]) {
      const eye = ball(0.07, white);
      eye.position.set(0.262, 0.33, side * 0.105);
      const pupil = ball(0.03, dark);
      pupil.position.set(0.325, 0.33, side * 0.1);
      this.pupils.push(pupil);
      const rim = mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 24), dark);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(0.305, 0.33, side * 0.105);
      const brow = ball(0.06, white);
      brow.scale.set(0.7, 0.45, 1.4);
      brow.position.set(0.295, 0.455, side * 0.11);
      brow.rotation.x = side * -0.25;
      const ear = ball(0.085, skin);
      ear.scale.set(0.7, 1.15, 0.5);
      ear.position.set(-0.01, 0.27, side * 0.31);
      const tuft = ball(0.13, white);
      tuft.scale.set(1.1, 0.95, 0.65);
      tuft.position.set(-0.1, 0.36, side * 0.255);
      head.add(eye, pupil, rim, brow, ear, tuft);
    }
    const nape = ball(0.2, white);
    nape.scale.set(0.6, 0.8, 1.15);
    nape.position.set(-0.22, 0.26, 0);
    head.add(nape);

    for (const arm of [armL, armR]) {
      const sleeve = limb(0.085, 0.3, cardigan);
      sleeve.position.y = -0.2;
      const hand = ball(0.115, skin);
      hand.position.y = -ARM + 0.02;
      arm.add(sleeve, hand);
    }
    for (const leg of [legL, legR]) {
      const trouser = limb(0.105, 0.3, trousers);
      trouser.position.y = -0.27;
      const foot = ball(0.12, slipper);
      foot.scale.set(1.55, 0.7, 1);
      foot.position.set(0.07, -0.54, 0);
      const pompom = ball(0.045, white);
      pompom.position.set(0.17, -0.46, 0);
      leg.add(trouser, foot, pompom);
    }
    return mouth;
  }
}

function buildWalker(): THREE.Group {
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
