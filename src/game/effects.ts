import * as THREE from 'three';

const RING = 0.8;
const TARGET_COLOR = 0x1d5c4a;
const DUST = 0xf7efd9;
const GAS = 0xa3c23c;

interface Puff {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  life: number;
  /** Vidas por segundo que pierde, y tamaño respecto al polvo. */
  fade: number;
  size: number;
  vx: number;
  vz: number;
}

/** Polvo, aro de ritmo en el suelo y charco. Solo adornos: nada de esto es regla. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private nextPuff = 0;
  private readonly target = ring(TARGET_COLOR, 0.7);
  private readonly incoming = ring(TARGET_COLOR, 0.8);
  private readonly puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 32),
    new THREE.MeshStandardMaterial({ color: 0xf2d84e, transparent: true, opacity: 0.8, roughness: 0.1 }),
  );
  private puddleSize = -1;
  private flash = 0;
  private flashColor = new THREE.Color();

  constructor() {
    this.puddle.rotation.x = -Math.PI / 2;
    this.group.add(this.target, this.incoming, this.puddle);
    const geometry = new THREE.SphereGeometry(0.1, 8, 6);
    for (let i = 0; i < 40; i++) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: DUST, transparent: true, depthWrite: false }));
      mesh.visible = false;
      this.group.add(mesh);
      this.puffs.push({ mesh, life: 0, fade: 2.2, size: 1, vx: 0, vz: 0 });
    }
    this.reset();
  }

  reset(): void {
    this.puddleSize = -1;
    this.flash = 0;
    for (const p of this.puffs) {
      p.life = 0;
      p.mesh.visible = false;
    }
  }

  dust(x: number, z: number, count: number, spread = 0.18): void {
    for (let i = 0; i < count; i++) {
      const p = this.puffs[this.nextPuff];
      this.nextPuff = (this.nextPuff + 1) % this.puffs.length;
      if (!p) continue;
      const a = (i / count) * Math.PI * 2 + this.nextPuff;
      p.life = 1;
      p.vx = Math.cos(a) * 1.3;
      p.vz = Math.sin(a) * 1.3;
      p.mesh.position.set(x + Math.cos(a) * spread, 0.08, z + Math.sin(a) * spread);
      p.size = 1;
      p.fade = 2.2;
      p.mesh.material.color.set(DUST);
      p.mesh.visible = true;
    }
  }

  /** Nubecilla verde a la altura del pantalón, que se queda flotando. */
  gas(x: number, z: number): void {
    for (let i = 0; i < 7; i++) {
      const p = this.puffs[this.nextPuff];
      this.nextPuff = (this.nextPuff + 1) % this.puffs.length;
      if (!p) continue;
      const a = i * 2.4;
      p.life = 1;
      p.fade = 0.55;
      p.size = 1.5;
      p.vx = Math.cos(a) * 0.22;
      p.vz = Math.sin(a) * 0.22;
      p.mesh.position.set(x + Math.cos(a) * 0.14, 0.45 + (i % 3) * 0.1, z + Math.sin(a) * 0.14);
      p.mesh.material.color.set(GAS);
      p.mesh.visible = true;
    }
  }

  pulse(kind: 'hit' | 'miss'): void {
    this.flash = 1;
    this.flashColor.set(kind === 'hit' ? 0x6fe06a : 0xff3b28);
  }

  accident(x: number, z: number): void {
    this.puddleSize = 0;
    this.puddle.position.set(x, 0.04, z);
  }

  update(dt: number, x: number, z: number, beat: number, showRing: boolean, turbo: boolean): void {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt * p.fade;
      p.mesh.visible = p.life > 0;
      p.mesh.position.x += p.vx * dt * p.life;
      p.mesh.position.z += p.vz * dt * p.life;
      p.mesh.position.y += dt * 0.45;
      p.mesh.scale.setScalar((0.6 + (1 - p.life) * 1.5) * p.size);
      p.mesh.material.opacity = Math.max(0, p.life) * 0.75;
    }

    // El aro que se cierra toca el fijo justo en el pulso.
    this.flash = Math.max(0, this.flash - dt * 4);
    this.target.visible = this.incoming.visible = showRing;
    const phase = beat - Math.floor(beat);
    this.target.position.set(x, 0.045, z);
    this.incoming.position.set(x, 0.05, z);
    this.incoming.scale.setScalar(1 + (1 - phase) * 0.95);
    this.incoming.material.opacity = 0.15 + phase * 0.75;
    this.target.scale.setScalar(1 + this.flash * 0.12);
    this.target.material.color.set(turbo ? 0xf08a00 : TARGET_COLOR).lerp(this.flashColor, this.flash);
    this.target.material.opacity = 0.6 + this.flash * 0.4;

    this.puddle.visible = this.puddleSize >= 0;
    if (this.puddle.visible) {
      this.puddleSize = Math.min(1, this.puddleSize + dt * 0.7);
      this.puddle.scale.setScalar(0.05 + this.puddleSize);
    }
  }
}

function ring(color: number, opacity: number): THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(RING - 0.035, RING + 0.035, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}
