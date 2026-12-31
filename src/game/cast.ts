import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Face, FACES, Voice } from './face';
import { lean, plainTexture, Rig, SIDES, SPINE, type Side } from './rig';

/** La misma escala que Eusebio, para que las alturas cuadren. */
const SCALE = 1.25;
const NAMES = ['virtudes', 'borja', 'remedios'] as const;

export type Cast = Record<(typeof NAMES)[number], Puppet>;

export async function loadCast(): Promise<Cast> {
  const loader = new GLTFLoader();
  const puppets = await Promise.all(NAMES.map(async (name) => new Puppet((await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)).scene, name)));
  return Object.fromEntries(NAMES.map((name, i) => [name, puppets[i]])) as Cast;
}

export interface Torso {
  pitch?: number;
  roll?: number;
  yaw?: number;
  headPitch?: number;
  headYaw?: number;
  headRoll?: number;
}

/** Vecino con esqueleto. Mira hacia +x; `view` se coloca y se gira desde fuera. */
export class Puppet {
  readonly view = new THREE.Group();
  readonly rig: Rig;
  readonly face: Face;
  readonly voice = new Voice();
  private readonly model: THREE.Object3D;

  constructor(model: THREE.Object3D, name: keyof typeof FACES) {
    this.model = model;
    model.rotation.y = Math.PI / 2;
    model.scale.setScalar(SCALE);
    this.view.add(model);
    model.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      plainTexture(o);
    });
    this.rig = new Rig(this.view, model);
    this.face = new Face(model, this.bone('Head'), FACES[name]);
  }

  torso({ pitch = 0, roll = 0, yaw = 0, headPitch = 0, headYaw = 0, headRoll = 0 }: Torso): void {
    SPINE.forEach((bone, i) => this.rig.turn(bone, lean([0.25, 0.5, 0.8, 1][i] ?? 1, pitch, roll, yaw * (i / 3))));
    this.rig.turn('Neck', lean(1, (pitch + headPitch) / 2, (roll + headRoll) / 2, (yaw + headYaw) / 2));
    this.rig.turn('Head', lean(1, headPitch, headRoll, headYaw));
  }

  /** `cycle` = pasos dobles dados; `stride` = recorrido del pie; `lift` = lo que lo levanta. */
  walk(cycle: number, stride: number, lift: number): void {
    const { rig } = this;
    rig.hips.y += Math.abs(Math.cos(cycle * Math.PI * 2)) * stride * 0.12 - 0.03;
    for (const [side, sign] of SIDES) {
      const phase = THREE.MathUtils.euclideanModulo(cycle + (sign > 0 ? 0.5 : 0), 1);
      const air = Math.max(0, (phase - 0.5) * 2);
      const foot = rig.rest(`${side}Foot`).clone();
      foot.x += phase < 0.5 ? stride * (1 - 4 * phase) : -stride * Math.cos(Math.PI * air);
      foot.y += Math.sin(Math.PI * air) * lift;
      this.leg(side, sign, foot, Math.sin(Math.PI * air) * (0.5 - air) * 1.2);
    }
  }

  /** Sentado con la cadera a esa altura; los pies caen delante. */
  sit(hipY: number): void {
    this.rig.hips.set(0, hipY, 0);
    for (const [side, sign] of SIDES) {
      const hip = this.rig.position(`${side}UpLeg`);
      const thigh = this.rig.span(`${side}UpLeg`, `${side}Leg`).length();
      const shin = this.rig.span(`${side}Leg`, `${side}Foot`).length();
      this.leg(side, sign, new THREE.Vector3(hip.x + thigh * 0.95 + 0.04, Math.max(0.08, hip.y - shin * 0.9), hip.z), 0);
    }
  }

  private leg(side: Side, sign: number, foot: THREE.Vector3, toes: number): void {
    this.rig.reach(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, new THREE.Vector3(1, 0, sign * 0.1).normalize());
    this.rig.turn(`${side}Foot`, lean(1, toes, 0, 0));
  }

  /** Lleva la muñeca a un punto relativo al hombro (z hacia fuera del cuerpo). */
  arm(side: Side, sign: number, offset: [number, number, number], fingers: [number, number, number], palm: [number, number, number], curl: number): void {
    const out = ([x, y, z]: [number, number, number]): THREE.Vector3 => new THREE.Vector3(x, y, z * sign);
    const wrist = this.rig.position(`${side}Arm`).add(out(offset));
    this.rig.reach(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, wrist, out([-0.5, -0.5, 0.6]).normalize());
    this.rig.hand(side, sign, out(fingers).normalize(), out(palm).normalize(), curl);
  }

  /** Brazo suelto que se balancea; `swing` en metros. */
  swing(side: Side, sign: number, swing: number): void {
    this.arm(side, sign, [swing + 0.05, -this.armLength * 0.92 + Math.abs(swing) * 0.25, 0.12], [0.2 + swing, -1, 0], [0, 0, -1], 0.3);
  }

  get armLength(): number {
    return this.rig.span('LeftArm', 'LeftForeArm').length() + this.rig.span('LeftForeArm', 'LeftHand').length();
  }

  /** Estira solo el índice: para señalar. */
  point(side: Side, sign: number, offset: [number, number, number], direction: [number, number, number]): void {
    this.arm(side, sign, offset, direction, [0, -1, 0], 1.1);
    const hand = this.rig.turnOf(`${side}Hand`).clone();
    for (let i = 1; i <= 3; i++) this.rig.turn(`${side}HandIndex${i}`, hand);
  }

  /** Cuelga algo de un hueso, colocado en metros respecto a él. */
  attach(bone: string, object: THREE.Object3D, offset: [number, number, number]): void {
    object.position.copy(this.rig.rest(bone)).add(new THREE.Vector3(...offset));
    this.view.add(object);
    this.view.updateMatrixWorld(true);
    this.bone(bone).attach(object);
  }

  private bone(name: string): THREE.Object3D {
    const found = findBone(this.model, name);
    if (!found) throw new Error(`Falta el hueso ${name}`);
    return found;
  }
}

function findBone(model: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  model.traverse((o) => {
    if (o instanceof THREE.Bone && o.name.endsWith(name)) found = o;
  });
  return found;
}
