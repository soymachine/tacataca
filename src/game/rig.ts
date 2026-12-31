import * as THREE from 'three';

type V3 = THREE.Vector3;
type Quat = THREE.Quaternion;

const PREFIX = 'mixamorig';
export const SPINE = ['Hips', 'Spine', 'Spine1', 'Spine2'] as const;
export const FINGERS = ['Index', 'Middle', 'Ring'] as const;
/** Cada lado con su signo en z. */
export const SIDES = [['Left', -1], ['Right', 1]] as const;
export type Side = (typeof SIDES)[number][0];
const IDENTITY = new THREE.Quaternion();

interface Joint {
  bone: THREE.Bone;
  parent: string | null;
  restP: V3;
  restQ: Quat;
}

/**
 * Esqueleto con la pose expresada como giros respecto a la postura original, en
 * los ejes del personaje: x adelante, y arriba, z a su derecha. Así una pose se
 * escribe sin saber cómo orientó cada hueso el programa que hizo el modelo.
 */
export class Rig {
  private readonly joints = new Map<string, Joint>();
  private readonly turns = new Map<string, Quat>();
  private readonly armatureQ = new THREE.Quaternion();
  private readonly toBones = new THREE.Matrix4();
  readonly hips = new THREE.Vector3();

  /** `space` es el sistema del personaje; `model` cuelga de él ya girado y a escala. */
  constructor(space: THREE.Object3D, model: THREE.Object3D) {
    space.updateMatrixWorld(true);
    const inverse = space.matrixWorld.clone().invert();
    model.traverse((o) => {
      if (!(o instanceof THREE.Bone)) return;
      const restP = new THREE.Vector3();
      const restQ = new THREE.Quaternion();
      inverse.clone().multiply(o.matrixWorld).decompose(restP, restQ, new THREE.Vector3());
      this.joints.set(short(o), { bone: o, parent: o.parent instanceof THREE.Bone ? short(o.parent) : null, restP, restQ });
    });
    const armature = this.joint('Hips').bone.parent;
    if (!armature) throw new Error('Esqueleto sin raíz');
    const local = inverse.multiply(armature.matrixWorld);
    local.decompose(new THREE.Vector3(), this.armatureQ, new THREE.Vector3());
    this.toBones.copy(local).invert();
    this.reset();
  }

  reset(): void {
    this.turns.clear();
    this.hips.copy(this.rest('Hips'));
  }

  rest(name: string): V3 {
    return this.joint(name).restP;
  }

  /** Vector en reposo de un hueso a otro. */
  span(from: string, to: string): V3 {
    return this.rest(to).clone().sub(this.rest(from));
  }

  turn(name: string, q: Quat): void {
    this.turns.set(name, q.clone());
  }

  /** Giro actual; un hueso sin pose propia va rígido con su padre. */
  turnOf(name: string): Quat {
    for (let at: string | null = name; at; at = this.joint(at).parent) {
      const q = this.turns.get(at);
      if (q) return q;
    }
    return IDENTITY;
  }

  position(name: string): V3 {
    const { parent } = this.joint(name);
    if (!parent) return this.hips.clone();
    return this.span(parent, name).applyQuaternion(this.turnOf(parent)).add(this.position(parent));
  }

  /** Dobla dos huesos para que `end` llegue a `target`; `pole` dice hacia dónde sale el codo o la rodilla. */
  reach(upper: string, lower: string, end: string, target: V3, pole: V3): void {
    const from = this.position(upper);
    const a = this.span(upper, lower).length();
    const b = this.span(lower, end).length();
    const to = target.clone().sub(from);
    const distance = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 0.02, (a + b) * 0.998);
    to.normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    const out = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
    const elbow = to.clone().multiplyScalar(along).addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
    const hand = to.multiplyScalar(distance);
    this.point(upper, lower, elbow);
    this.point(lower, end, hand.sub(elbow));
  }

  /** Orienta la mano y cierra los dedos `curl` radianes por falange. */
  hand(side: Side, sign: number, fingers: V3, palm: V3, curl: number): void {
    // En reposo las palmas miran a los muslos.
    const from = basis(this.span(`${side}Hand`, `${side}HandMiddle1`), new THREE.Vector3(0, 0, -sign));
    const hand = basis(fingers, palm).multiply(from.invert());
    this.turn(`${side}Hand`, hand);
    const axis = fingers.clone().cross(palm).normalize();
    const bend = (amount: number): Quat => new THREE.Quaternion().setFromAxisAngle(axis, amount).multiply(hand);
    for (const finger of FINGERS) for (let i = 1; i <= 3; i++) this.turn(`${side}Hand${finger}${i}`, bend(curl * i));
    for (let i = 1; i <= 3; i++) this.turn(`${side}HandThumb${i}`, bend(curl * 0.4 * i));
  }

  /** Vuelca la pose a los huesos de verdad. */
  apply(): void {
    this.joint('Hips').bone.position.copy(this.hips).applyMatrix4(this.toBones);
    for (const [name, { bone, parent, restQ }] of this.joints) {
      const above = parent ? this.turnOf(parent).clone().multiply(this.joint(parent).restQ) : this.armatureQ.clone();
      bone.quaternion.copy(above.invert().multiply(this.turnOf(name)).multiply(restQ));
    }
  }

  private point(name: string, next: string, direction: V3): void {
    const parent = this.joint(name).parent;
    const from = parent ? this.turnOf(parent) : IDENTITY;
    const now = this.span(name, next).applyQuaternion(from).normalize();
    this.turn(name, new THREE.Quaternion().setFromUnitVectors(now, direction.clone().normalize()).multiply(from));
  }

  private joint(name: string): Joint {
    const found = this.joints.get(name);
    if (!found) throw new Error(`Falta el hueso ${name}`);
    return found;
  }
}

function short(o: THREE.Object3D): string {
  return o.name.replace(PREFIX, '').replace(':', '');
}

/** Giro del tronco: cabeceo hacia delante, balanceo hacia su derecha y guiñada. */
export function lean(amount: number, pitch: number, roll: number, yaw: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(roll * amount, yaw, -pitch * amount, 'YXZ'));
}

function basis(along: THREE.Vector3, facing: THREE.Vector3): THREE.Quaternion {
  const x = along.clone().normalize();
  const y = facing.clone().addScaledVector(x, -facing.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

/** Los trozos de textura van pegados: con mipmaps se mezclan y salen grietas. */
export function plainTexture(m: THREE.Mesh): void {
  const { map } = m.material as THREE.MeshStandardMaterial;
  if (!map) return;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
}
