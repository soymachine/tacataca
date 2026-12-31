import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GameState } from '../core/player';
import { hasWalker, isTurbo } from '../core/player';
import type { Denture } from '../core/types';
import type { RagdollPart } from './physics';
import { Rig } from './rig';
import { buildMouth, type Mouth } from './teeth';
import { buildCane, buildWalker, CANE_LENGTH, GRIP } from './walker';

/**
 * Eusebio: modelo con esqueleto. La pose se calcula en cada fotograma: el tronco
 * con giros y brazos y piernas buscando su objetivo (puño, suelo). En las caídas
 * mandan los cuerpos del muñeco de trapo.
 */
const SCALE = 1.25;
const WALKER_AHEAD = 0.43;
/** Lo que baja la cadera al andar, para que las rodillas trabajen. */
const CROUCH = 0.035;
/** Recorrido del pie a cada lado del cuerpo: coincide con la zancada de las reglas. */
const FOOT_SWING = { walk: 0.19, rush: 0.18, turbo: 0.235 };
const DOWN = new THREE.Vector3(0, -1, 0);
const SPINE = ['Hips', 'Spine', 'Spine1', 'Spine2'] as const;
const FINGERS = ['Index', 'Middle', 'Ring'] as const;
const SIDES = [['Left', -1], ['Right', 1]] as const;

type Side = (typeof SIDES)[number][0];

/** Pieza del muñeco de trapo: el hueso que la define y los que arrastra. */
interface Piece {
  name: string;
  bone: string;
  /** Hacia dónde apunta; null = tronco o cabeza, que van derechos. */
  toward: string | null;
  moves: string[];
  parent?: string;
  halfHeight: number;
  radius: number;
  mass: number;
}

const PIECES: Piece[] = [
  { name: 'torso', bone: 'Hips', toward: null, moves: [...SPINE], halfHeight: 0.1, radius: 0.24, mass: 10 },
  { name: 'head', bone: 'Neck', toward: null, moves: ['Neck', 'Head'], parent: 'torso', halfHeight: 0, radius: 0.3, mass: 4 },
  ...SIDES.flatMap(([side]): Piece[] => [
    { name: `arm${side}`, bone: `${side}Arm`, toward: `${side}ForeArm`, moves: [`${side}Arm`], parent: 'torso', halfHeight: 0.04, radius: 0.075, mass: 0.8 },
    { name: `fore${side}`, bone: `${side}ForeArm`, toward: `${side}Hand`, moves: [`${side}ForeArm`, `${side}Hand`], parent: `arm${side}`, halfHeight: 0.12, radius: 0.075, mass: 0.7 },
    { name: `leg${side}`, bone: `${side}UpLeg`, toward: `${side}Leg`, moves: [`${side}UpLeg`], parent: 'torso', halfHeight: 0.05, radius: 0.1, mass: 1.6 },
    { name: `shin${side}`, bone: `${side}Leg`, toward: `${side}Foot`, moves: [`${side}Leg`, `${side}Foot`], parent: `leg${side}`, halfHeight: 0.1, radius: 0.1, mass: 1.2 },
  ]),
];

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
  /** Primer plano: enseña los dientes. */
  showing: boolean;
}

export async function loadEusebio(): Promise<Eusebio> {
  const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/eusebio.glb`);
  return new Eusebio(scene);
}

export class Eusebio {
  readonly view = new THREE.Group();
  readonly walker = buildWalker();
  private readonly cane = buildCane();
  readonly parts: RagdollPart[];
  /** Sistema del personaje: x adelante. */
  private readonly root = new THREE.Group();
  private readonly walkerNode = new THREE.Object3D();
  private readonly rig: Rig;
  private readonly face: (shape: FaceShape) => void;
  private readonly mouths = new Map<Denture, Mouth>();
  private readonly stars = new THREE.Group();
  /** Giro que lleva «abajo» a la dirección de cada pieza en reposo. */
  private readonly aligned = new Map<string, THREE.Quaternion>();
  private readonly views = new Map<string, THREE.Object3D>();

  constructor(model: THREE.Object3D) {
    model.rotation.y = Math.PI / 2;
    model.scale.setScalar(SCALE);
    this.root.add(model, this.walkerNode, this.cane);
    this.view.add(this.root, this.walker, this.stars);
    this.rig = new Rig(this.root, model);
    this.face = prepareMesh(model);
    this.addMouths(model);

    const starGeometry = new THREE.OctahedronGeometry(0.07);
    for (let i = 0; i < 4; i++) {
      const star = new THREE.Mesh(starGeometry, new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      star.position.set(Math.cos((i * Math.PI) / 2) * 0.42, 0, Math.sin((i * Math.PI) / 2) * 0.42);
      this.stars.add(star);
    }

    for (const p of PIECES) {
      const q = new THREE.Quaternion();
      if (p.toward) q.setFromUnitVectors(DOWN, this.rig.span(p.bone, p.toward).normalize());
      this.aligned.set(p.name, q);
      this.views.set(p.name, new THREE.Object3D());
    }
    this.parts = PIECES.map((p) => this.ragdollPart(p));
  }

  headPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.viewOf('head').position).add(new THREE.Vector3(0, 0.75, 0));
  }

  /**
   * Coloca el esqueleto. `ragdoll` da el transform físico de una pieza y `weight`
   * cuánto manda (1 = muñeco de trapo, 0 = pose animada).
   */
  update(x: number, z: number, p: PoseInput, weight: number, ragdoll: (name: string) => { p: THREE.Vector3; q: THREE.Quaternion } | null): void {
    const s = p.state;
    this.root.position.set(x, 0, z);
    this.root.rotation.set(0, -s.heading, 0);
    this.pose(p);
    this.root.updateMatrixWorld(true);

    if (weight > 0) this.followRagdoll(weight, ragdoll);
    this.rig.apply();
    for (const piece of PIECES) this.placeView(piece);

    const thrown = ragdoll('walker');
    this.walkerNode.matrixWorld.decompose(this.walker.position, this.walker.quaternion, this.walker.scale);
    if (thrown) {
      const w = hasWalker(s) ? weight : 1;
      this.walker.position.lerp(thrown.p, w);
      this.walker.quaternion.slerp(thrown.q, w);
      this.walker.scale.lerp(new THREE.Vector3(1, 1, 1), w);
    }
    this.walker.visible = hasWalker(s) || thrown !== null;

    this.cane.visible = s.support === 'cane';
    if (weight > 0.5) {
      // Al caer, el bastón queda tumbado a su lado.
      this.cane.position.set(-0.2, 0.05, 0.6);
      this.cane.rotation.set(0, 0.4, Math.PI / 2);
    }

    this.stars.visible = weight === 1 && s.motionTime > 0.5;
    if (this.stars.visible) {
      this.headPosition(this.stars.position);
      this.stars.rotation.set(0.15, p.time * 4, 0);
    }
  }

  private pose({ state: s, rushing, speed, beat, sinceTap, sinceRecover, time, seated, showing }: PoseInput): void {
    const { rig } = this;
    rig.reset();
    const turbo = isTurbo(s);
    const fast = rushing || turbo;
    const moving = Math.min(1, speed / 0.6);
    const cycle = s.gait * Math.PI * 2;
    const swing = Math.sin(cycle);
    const shaky = (1 - s.balance) ** 1.5;
    const urge = Math.max(0, (s.bladder - 0.7) / 0.3);
    const windmill = s.motion === 'stumble';

    // Tronco: chepa, vaivén de pato y temblor según el equilibrio.
    let pitch = turbo ? 0.55 : rushing ? 0.44 : 0.2 + 0.04 * moving;
    let roll = swing * moving * (fast ? 0.11 : 0.08) + shaky * 0.36 * Math.sin(time * 6.3) * (s.motion === 'upright' ? 1 : 0);
    pitch += shaky * 0.14 * Math.sin(time * 4.7);
    roll += Math.exp(-sinceRecover * 5) * Math.sin(sinceRecover * 22) * 0.4;
    let yaw = urge * 0.12 * Math.sin(time * 13) + swing * moving * 0.1;
    let headPitch = pitch * 0.15 - 0.16 + 0.05 * Math.sin(cycle * 2) * moving;
    let headRoll = roll * 0.2;
    const bob = Math.abs(Math.cos(cycle)) * moving * (turbo ? 0.045 : rushing ? 0.03 : 0.015);
    rig.hips.y += bob - CROUCH - urge * 0.02;

    if (windmill) {
      // Inclinación hacia la caída, pasada a los ejes de Eusebio.
      const { forward, side } = localFall(s);
      const lean = Math.min(0.95, 0.25 + s.motionTime * 0.85);
      pitch = forward * lean + 0.05;
      roll = side * lean;
      yaw = 0;
      headPitch = pitch * 0.4;
      headRoll = roll * 0.4;
      rig.hips.z += side * lean * 0.12;
    } else if (s.motion === 'held') {
      // Aguanta la bronca mirando al suelo.
      headPitch = 0.3;
      headRoll = 0.12 * Math.sin(time * 2.5);
    } else if (s.phase === 'accident') {
      pitch = 0.3;
      roll = 0.02 * Math.sin(time * 30);
      headPitch = 0.55;
    }
    if (seated > 0) {
      const sigh = Math.sin(time * 1.6);
      pitch = THREE.MathUtils.lerp(pitch, -0.05, seated);
      roll = 0.04 * sigh * seated;
      yaw = 0;
      headPitch = -0.2 * seated;
      headRoll = 0.08 * sigh * seated;
    }

    // La curva se reparte por la columna: poca en la cadera, casi toda arriba.
    SPINE.forEach((bone, i) => rig.turn(bone, lean([0.25, 0.5, 0.8, 1.05][i] ?? 1, pitch, roll, yaw * (i / 3))));
    rig.turn('Neck', lean(1, (headPitch + pitch) / 2, (headRoll + roll) / 2, 0));
    rig.turn('Head', lean(1, headPitch, headRoll, -yaw * 1.2));

    // Andador: sube antes del pulso y cae justo en él si hay racha.
    const inStreak = s.rhythm.streak > 0;
    const slam = Math.exp(-sinceTap * 14);
    const lift = inStreak ? Math.sin(Math.PI * beat) * (turbo ? 0.2 : 0.14) : Math.max(0, swing) * moving * (rushing ? 0.08 : 0.04);
    this.walkerNode.position.set(WALKER_AHEAD + (fast ? 0.06 : 0) + slam * 0.05 + 0.12 * seated, lift * (1 - slam), 0);
    this.walkerNode.rotation.set(0, 0, inStreak ? -0.1 * Math.sin(Math.PI * beat) : 0);
    this.walkerNode.scale.set(1 + slam * 0.1, 1 - slam * 0.14, 1 + slam * 0.1);
    if (windmill) {
      this.walkerNode.rotation.x = roll * 0.45;
      this.walkerNode.position.y = 0.08;
    }
    this.walkerNode.updateMatrix();

    for (const [side, sign] of SIDES) {
      this.poseLeg(side, sign, s, { moving, fast, turbo, rushing, urge, time, seated });
      this.poseArm(side, sign, s, { swing, moving, fast, time, seated });
    }

    const scream = windmill || s.motion === 'fallen' ? 1 : 0;
    const chew = showing ? 0.35 + 0.35 * Math.sin(time * 11) : 0;
    // La enorme castañetea antes de salir volando.
    const rattle = s.dentureLoose > 0.4 ? s.dentureLoose * (0.5 + 0.5 * Math.sin(time * 45)) : 0;
    const open = Math.min(1, scream + chew + rattle + seated * 0.35 + (fast ? 0.35 : 0) + urge * 0.35 * Math.abs(Math.sin(time * 9)));
    this.showMouth(s.denture, open, Math.max(scream, seated, urge * 0.6, showing ? 0.8 : 0));
  }

  /** Las bocas cuelgan de la cabeza; solo se ve la de la dentadura puesta. */
  private addMouths(model: THREE.Object3D): void {
    const head = findBone(model, 'Head');
    if (!head) throw new Error('Falta la cabeza');
    for (const type of ['huge', 'tiny', 'horse', 'gold', 'none'] as const) {
      const mouth = buildMouth(type);
      mouth.group.position.set(0, FACE.mouthY - 0.02, 0.135);
      model.add(mouth.group);
      model.updateMatrixWorld(true);
      head.attach(mouth.group);
      this.mouths.set(type, mouth);
    }
  }

  private showMouth(denture: Denture, open: number, brows: number): void {
    for (const [type, mouth] of this.mouths) {
      mouth.group.visible = type === denture;
      mouth.lower.position.y = -0.04 * open;
      mouth.cavity.scale.y = 1 + 0.3 * open;
      mouth.cavity.position.y = -0.018 * open;
    }
    const own = denture === 'own';
    this.face({ open: own ? open : 0, brows, long: denture === 'horse' ? 1 : denture === 'huge' ? 0.7 : 0, sunk: denture === 'none' ? 1 : denture === 'tiny' ? 0.5 : 0 });
  }

  private poseLeg(side: Side, sign: number, s: GameState, m: { moving: number; fast: boolean; turbo: boolean; rushing: boolean; urge: number; time: number; seated: number }): void {
    const { rig } = this;
    const foot = rig.rest(`${side}Foot`).clone();
    let toes = 0;
    if (m.seated > 0) {
      // Las piernas no le llegan al suelo.
      const dangle = sign * Math.sin(m.time * 5) * 0.05;
      const hip = rig.position(`${side}UpLeg`);
      foot.lerp(new THREE.Vector3(hip.x + 0.34 + dangle, hip.y - 0.27, hip.z), m.seated);
    } else if (s.motion === 'stumble') {
      const fall = localFall(s).side;
      // La pierna de fuera se levanta; la otra aguanta temblando.
      if (sign === (fall >= 0 ? -1 : 1)) foot.add(new THREE.Vector3(0.08, 0.2 + 0.03 * Math.sin(m.time * 25), sign * 0.18));
      else foot.x += 0.03 * Math.sin(m.time * 30);
      toes = 0.2;
    } else {
      // Media vuelta apoyado, yendo hacia atrás a la par que el suelo; media en el aire.
      const phase = THREE.MathUtils.euclideanModulo(s.gait + (sign > 0 ? 0.5 : 0), 1);
      const range = (m.turbo ? FOOT_SWING.turbo : m.rushing ? FOOT_SWING.rush : FOOT_SWING.walk) * m.moving;
      const air = Math.max(0, (phase - 0.5) * 2);
      foot.x += phase < 0.5 ? range * (1 - 4 * phase) : -range * Math.cos(Math.PI * air);
      foot.y += Math.sin(Math.PI * air) * (m.fast ? 0.12 : 0.05) * m.moving;
      toes = Math.sin(Math.PI * air) * (0.5 - air) * (m.fast ? 1.4 : 0.7) * m.moving;
      foot.z -= sign * m.urge * 0.035;
    }
    const knees = s.phase === 'accident' ? 1 : m.urge;
    const pole = new THREE.Vector3(1, 0, sign * (0.12 - knees * 0.75)).normalize();
    rig.reach(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, pole);
    rig.turn(`${side}Foot`, lean(1, toes - m.seated * 0.35, 0, 0));
  }

  private poseArm(side: Side, sign: number, s: GameState, m: { swing: number; moving: number; fast: boolean; time: number; seated: number }): void {
    const { rig } = this;
    const shoulder = rig.position(`${side}Arm`);
    const elbowOut = new THREE.Vector3(-0.55, -0.35, sign * 0.75);
    const hold = (wrist: THREE.Vector3, fingers: THREE.Vector3, palm: THREE.Vector3, curl: number): void => {
      rig.reach(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, wrist, elbowOut);
      this.poseHand(side, sign, fingers, palm, curl);
    };
    if (side === 'Right') this.holdCane(s, m);
    if (s.motion === 'stumble') {
      const a = -sign * m.time * 19;
      const out = new THREE.Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.3 + 0.05, sign * 0.26);
      hold(shoulder.clone().add(out), out.clone().normalize(), new THREE.Vector3(0, -1, 0), -0.15);
    } else if (s.phase === 'accident') {
      const belt = rig.position('Hips').add(new THREE.Vector3(0.27, 0.0, sign * 0.1));
      hold(belt, new THREE.Vector3(0.1, -0.9, -sign * 0.4), new THREE.Vector3(-1, 0, 0), 0.3);
    } else if (s.support === 'cane' && side === 'Right') {
      const across = new THREE.Vector3(1, -0.3, 0).normalize();
      hold(this.cane.position.clone().addScaledVector(across, -0.09).add(new THREE.Vector3(0, 0.06, 0)), across, new THREE.Vector3(0, -1, 0), 0.8);
    } else if (m.seated > 0.5) {
      const knee = rig.position(`${side}UpLeg`).add(new THREE.Vector3(0.2, 0.13, sign * 0.03));
      hold(knee, new THREE.Vector3(1, -0.25, 0), new THREE.Vector3(0, -1, 0), 0.25);
    } else if (!hasWalker(s)) {
      const reach = -sign * m.swing * m.moving * (m.fast ? 0.24 : 0.12);
      hold(shoulder.clone().add(new THREE.Vector3(reach + 0.06, -0.36 + Math.abs(reach) * 0.3, sign * 0.1)), new THREE.Vector3(0.25, -1, 0), new THREE.Vector3(0, 0, -sign), 0.35);
    } else {
      // Mano por encima del puño: palma abajo y dedos cerrados por fuera.
      const across = new THREE.Vector3(0.45, -0.25, sign * 0.85).normalize();
      const grip = new THREE.Vector3(GRIP.x, GRIP.y, GRIP.z * sign).applyMatrix4(this.walkerNode.matrix);
      const wrist = grip.addScaledVector(across, -0.13);
      wrist.y += 0.075;
      hold(wrist, across, new THREE.Vector3(0, -1, 0), 0.75);
    }
  }

  /** La contera avanza con el paso y se queda plantada mientras el cuerpo pasa. */
  private holdCane(s: GameState, m: { moving: number; fast: boolean }): void {
    const phase = THREE.MathUtils.euclideanModulo(s.gait, 1);
    const range = (m.fast ? 0.18 : 0.13) * m.moving;
    const air = Math.max(0, (phase - 0.5) * 2);
    const tip = phase < 0.5 ? range * (1 - 4 * phase) : -range * Math.cos(Math.PI * air);
    const lift = Math.sin(Math.PI * air) * 0.07 * m.moving;
    this.cane.position.set(0.36 + tip * 0.4, CANE_LENGTH + lift, 0.36);
    this.cane.rotation.set(0, 0, Math.atan2(tip * 0.6, CANE_LENGTH));
  }

  /** Orienta la mano y cierra los dedos `curl` radianes por falange. */
  private poseHand(side: Side, sign: number, fingers: THREE.Vector3, palm: THREE.Vector3, curl: number): void {
    const { rig } = this;
    const restFingers = rig.span(`${side}Hand`, `${side}HandMiddle1`);
    // En reposo las palmas miran a los muslos.
    const from = basis(restFingers, new THREE.Vector3(0, 0, -sign));
    const hand = basis(fingers, palm).multiply(from.invert());
    rig.turn(`${side}Hand`, hand);
    const axis = fingers.clone().cross(palm).normalize();
    const bend = (amount: number): THREE.Quaternion => new THREE.Quaternion().setFromAxisAngle(axis, amount).multiply(hand);
    for (const finger of FINGERS) for (let i = 1; i <= 3; i++) rig.turn(`${side}Hand${finger}${i}`, bend(curl * i));
    for (let i = 1; i <= 3; i++) rig.turn(`${side}HandThumb${i}`, bend(curl * 0.4 * i));
  }

  private followRagdoll(weight: number, ragdoll: (name: string) => { p: THREE.Vector3; q: THREE.Quaternion } | null): void {
    const inverse = this.root.quaternion.clone().invert();
    const turns: [string, THREE.Quaternion][] = [];
    for (const piece of PIECES) {
      const body = ragdoll(piece.name);
      if (!body) continue;
      if (piece.name === 'torso') this.rig.hips.lerp(this.root.worldToLocal(body.p.clone()), weight);
      const turn = inverse.clone().multiply(body.q).multiply(this.alignOf(piece).clone().invert());
      for (const bone of piece.moves) turns.push([bone, this.rig.turnOf(bone).clone().slerp(turn, weight)]);
      // Los dedos dejan de agarrar y siguen a la mano.
      if (piece.name.startsWith('fore') && weight > 0.5) {
        const side = piece.name.slice(4);
        for (const finger of [...FINGERS, 'Thumb']) for (let i = 1; i <= 3; i++) turns.push([`${side}Hand${finger}${i}`, turn]);
      }
    }
    for (const [bone, q] of turns) this.rig.turn(bone, q);
  }

  private placeView(piece: Piece): void {
    const view = this.viewOf(piece.name);
    view.position.copy(this.root.localToWorld(this.rig.position(piece.bone)));
    view.quaternion.copy(this.root.quaternion).multiply(this.rig.turnOf(piece.bone)).multiply(this.alignOf(piece));
  }

  private ragdollPart(piece: Piece): RagdollPart {
    const { name, halfHeight, radius, mass } = piece;
    const middle = name === 'torso' ? 0.24 : name === 'head' ? 0.3 : -this.rig.span(piece.bone, piece.toward ?? piece.bone).length() / 2 - (name.startsWith('fore') ? 0.07 : 0);
    const parent = PIECES.find((p) => p.name === piece.parent);
    const part: RagdollPart = { name, view: this.viewOf(name), mass, shape: { halfHeight, radius, offset: [0, middle, 0] } };
    if (parent) {
      const at = this.rig.span(parent.bone, piece.bone).applyQuaternion(this.alignOf(parent).clone().invert());
      part.joint = { parent: parent.name, at: [at.x, at.y, at.z] };
    }
    return part;
  }

  private viewOf(name: string): THREE.Object3D {
    const view = this.views.get(name);
    if (!view) throw new Error(`Falta la pieza ${name}`);
    return view;
  }

  private alignOf(piece: Piece): THREE.Quaternion {
    return this.aligned.get(piece.name) ?? new THREE.Quaternion();
  }
}

/** Giro del tronco: cabeceo hacia delante, balanceo hacia su derecha y guiñada. */
function lean(amount: number, pitch: number, roll: number, yaw: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(roll * amount, yaw, -pitch * amount, 'YXZ'));
}

function localFall(s: GameState): { forward: number; side: number } {
  const c = Math.cos(s.heading);
  const n = Math.sin(s.heading);
  return { forward: s.fallDir.x * c + s.fallDir.z * n, side: -s.fallDir.x * n + s.fallDir.z * c };
}

function basis(along: THREE.Vector3, facing: THREE.Vector3): THREE.Quaternion {
  const x = along.clone().normalize();
  const y = facing.clone().addScaledVector(x, -facing.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

interface FaceShape {
  open: number;
  brows: number;
  long: number;
  sunk: number;
}

function findBone(model: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  model.traverse((o) => {
    if (o instanceof THREE.Bone && o.name.endsWith(name)) found = o;
  });
  return found;
}

/** Zona de la boca y las cejas en el modelo original (y arriba, z hacia la nariz). */
const FACE = { mouthY: 1.1, jaw: 0.062, width: 0.1, browY: 1.34, front: 0.08 };

/**
 * El modelo no trae gestos: se añaden deformaciones por código, dos de gesto
 * (boca abierta, cejas) y dos de dentadura (mandíbula larga, boca hundida).
 * Devuelve la función que las mueve.
 */
function prepareMesh(model: THREE.Object3D): (shape: FaceShape) => void {
  const meshes: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) meshes.push(o);
  });
  for (const m of meshes) {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    // Los trozos de textura van pegados: con mipmaps se mezclan y salen grietas.
    const { map } = m.material as THREE.MeshStandardMaterial;
    if (map) {
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      map.needsUpdate = true;
    }
    const at = m.geometry.getAttribute('position');
    const open = new Float32Array(at.count * 3);
    const brows = new Float32Array(at.count * 3);
    const long = new Float32Array(at.count * 3);
    const sunk = new Float32Array(at.count * 3);
    const bump = (d: number, size: number): number => Math.exp(-((d / size) ** 2));
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      if (z < FACE.front || y < 0.98) continue;
      // Mandíbula: baja y avanza cuanto más cerca de la barbilla.
      const chin = THREE.MathUtils.smoothstep(FACE.mouthY + 0.03 - y, 0, 0.12) * THREE.MathUtils.smoothstep(z, FACE.front, FACE.front + 0.05);
      long[i * 3 + 1] = -0.035 * chin;
      long[i * 3 + 2] = 0.05 * chin;
      sunk[i * 3 + 1] = 0.03 * chin;
      sunk[i * 3 + 2] = -0.045 * bump(y - FACE.mouthY + 0.02, 0.035) * bump(x, 0.1) + 0.03 * chin * THREE.MathUtils.smoothstep(FACE.mouthY - 0.06 - y, 0, 0.04);
      const below = THREE.MathUtils.smoothstep(FACE.mouthY - y, 0, 0.03) * bump(Math.max(0, FACE.mouthY - 0.05 - y), 0.05);
      open[i * 3 + 1] = -FACE.jaw * below * bump(x, FACE.width);
      brows[i * 3 + 1] = 0.045 * bump(y - FACE.browY, 0.03) * THREE.MathUtils.smoothstep(z, 0.1, 0.13);
    }
    m.geometry.morphTargetsRelative = true;
    m.geometry.morphAttributes.position = [new THREE.BufferAttribute(open, 3), new THREE.BufferAttribute(brows, 3), new THREE.BufferAttribute(long, 3), new THREE.BufferAttribute(sunk, 3)];
    m.updateMorphTargets();
  }
  return ({ open, brows, long, sunk }) => {
    for (const m of meshes) {
      if (!m.morphTargetInfluences) continue;
      m.morphTargetInfluences.splice(0, 4, open, brows, long, sunk);
    }
  };
}
