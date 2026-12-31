import * as THREE from 'three';
import { ball, clay } from './shapes';

/** Dónde tiene la cara cada modelo, en metros del modelo: x a los lados, y arriba, z hacia la nariz. */
interface FacePlan {
  /** Línea entre los labios y media anchura de lo que se abre. */
  mouth: { y: number; half: number };
  /** Lo que baja la barbilla con la boca abierta del todo. */
  jaw: number;
  /** Borde inferior de las cejas, en su extremo de dentro y en el de fuera. */
  brows: { inner: [number, number]; outer: [number, number]; height: number };
  /** Desde qué z es cara y no pelo ni cuello. */
  front: number;
}

export const FACES = {
  virtudes: { mouth: { y: 1.033, half: 0.034 }, jaw: 0.036, brows: { inner: [0.03, 1.195], outer: [0.12, 1.212], height: 0.04 }, front: 0.1 },
  borja: { mouth: { y: 1.281, half: 0.075 }, jaw: 0.04, brows: { inner: [0.02, 1.452], outer: [0.135, 1.468], height: 0.05 }, front: 0.1 },
  remedios: { mouth: { y: 1.134, half: 0.03 }, jaw: 0.034, brows: { inner: [0.02, 1.292], outer: [0.12, 1.312], height: 0.04 }, front: 0.09 },
} satisfies Record<string, FacePlan>;

export interface Expression {
  /** Boca, de cerrada a abierta. */
  open?: number;
  /** Cejas de enfado: bajan por dentro y suben por fuera. */
  angry?: number;
  /** Cejas de sorpresa. */
  up?: number;
}

/**
 * Los modelos vienen con la cara fija y la boca de una pieza. Las cejas y la
 * barbilla se deforman, y entre los labios asoma un hueco con lengua, como las
 * bocas de recambio de la animación con plastilina.
 */
export class Face {
  private readonly meshes: THREE.SkinnedMesh[] = [];
  private readonly mouth = new THREE.Group();
  private readonly rest: THREE.Vector3;
  private readonly down: THREE.Vector3;
  private readonly size: THREE.Vector3;

  constructor(model: THREE.Object3D, head: THREE.Object3D, private readonly plan: FacePlan) {
    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) this.meshes.push(o);
    });
    for (const m of this.meshes) addMorphs(m, plan);

    const { y, half } = plan.mouth;
    const hollow = ball(1, clay(0x4a1420));
    hollow.scale.set(half, plan.jaw * 0.62, 0.014);
    const tongue = ball(1, clay(0xd9727a));
    tongue.scale.set(half * 0.6, plan.jaw * 0.3, 0.012);
    tongue.position.set(0, -plan.jaw * 0.3, 0.006);
    for (const part of [hollow, tongue]) part.castShadow = false;
    this.mouth.add(hollow, tongue);
    this.mouth.position.set(0, y, this.surface(y));
    model.add(this.mouth);
    model.updateMatrixWorld(true);
    head.attach(this.mouth);
    this.rest = this.mouth.position.clone();
    // «Abajo» del modelo, visto desde el hueso de la cabeza.
    const origin = head.worldToLocal(model.localToWorld(new THREE.Vector3()));
    this.down = head.worldToLocal(model.localToWorld(new THREE.Vector3(0, -1, 0))).sub(origin);
    this.size = this.mouth.scale.clone();
    this.show({});
  }

  show({ open = 0, angry = 0, up = 0 }: Expression): void {
    for (const { morphTargetInfluences } of this.meshes) morphTargetInfluences?.splice(0, 3, open, angry, up);
    this.mouth.visible = open > 0.06;
    this.mouth.position.copy(this.rest).addScaledVector(this.down, this.plan.jaw * 0.5 * open);
    this.mouth.scale.copy(this.size).multiply(new THREE.Vector3(0.75 + 0.25 * open, Math.max(0.01, open), 1));
  }

  /** z de la piel en el centro de la cara, a esa altura. */
  private surface(y: number): number {
    let z = 0;
    for (const m of this.meshes) {
      const at = m.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) if (Math.abs(at.getX(i)) < 0.03 && Math.abs(at.getY(i) - y) < 0.012) z = Math.max(z, at.getZ(i));
    }
    return z;
  }
}

function addMorphs(m: THREE.SkinnedMesh, { mouth, jaw, brows, front }: FacePlan): void {
  const step = THREE.MathUtils.smoothstep;
  const at = m.geometry.getAttribute('position');
  const [open, angry, up] = [0, 1, 2].map(() => new Float32Array(at.count * 3)) as [Float32Array, Float32Array, Float32Array];
  const [[x0, y0], [x1, y1]] = [brows.inner, brows.outer];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [Math.abs(at.getX(i)), at.getY(i), at.getZ(i)];
    if (z < front) continue;
    const skin = step(z, front, front + 0.05);
    if (y < mouth.y) {
      // El labio de abajo y la barbilla bajan juntos; el cuello se queda.
      open[i * 3 + 1] = -jaw * step(mouth.y - y, 0, 0.012) * (1 - step(x, mouth.half * 0.9, mouth.half * 2.4)) * (1 - step(mouth.y - y, 0.06, 0.12)) * skin;
    } else {
      open[i * 3 + 1] = jaw * 0.12 * (1 - step(y - mouth.y, 0.01, 0.035)) * (1 - step(x, mouth.half * 0.6, mouth.half * 1.6)) * skin;
    }
    const along = (x - x0) / (x1 - x0);
    const over = y - (y0 + (y1 - y0) * THREE.MathUtils.clamp(along, -0.2, 1.2));
    const brow = step(over, -0.006, 0.006) * (1 - step(over, brows.height, brows.height + 0.035)) * step(along, -0.35, 0) * (1 - step(along, 1.05, 1.35)) * skin;
    angry[i * 3 + 1] = (0.014 * step(along, 0.3, 1) - 0.022 * (1 - step(along, 0, 0.75))) * brow;
    up[i * 3 + 1] = (0.024 + 0.012 * (1 - step(along, 0, 0.8))) * brow;
  }
  m.geometry.morphTargetsRelative = true;
  m.geometry.morphAttributes.position = [open, angry, up].map((a) => new THREE.BufferAttribute(a, 3));
  m.updateMorphTargets();
}

/** Letras por segundo: la boca para cuando acabaría la frase, aunque el bocadillo siga. */
const LETTERS = 15;

/** Mueve la boca mientras se habla. */
export class Voice {
  private from = 0;
  private until = -1;

  say(text: string, now: number, seconds: number): void {
    this.from = now;
    this.until = now + Math.min(seconds, 0.4 + text.length / LETTERS);
  }

  /** Lo abierta que va la boca, de 0 a 1. */
  open(now: number): number {
    if (now >= this.until) return 0;
    const t = now - this.from;
    const syllable = Math.abs(Math.sin(t * 13));
    return syllable * (0.65 + 0.35 * Math.sin(t * 5.3 + 1)) * Math.min(1, (this.until - now) * 8);
  }
}
