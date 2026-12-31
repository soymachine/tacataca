import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import type { Nurse } from '../core/world';
import type { Vec2 } from '../core/types';
import { backWalls, type Level, type PropType } from '../data/level';

const PLAYER_RADIUS = 0.42;
const PLAYER_HALF = 0.4;
const PLAYER_Y = PLAYER_RADIUS + PLAYER_HALF + 0.02;
const WALL_HARDNESS = 0.8;
const NURSE_HARDNESS = 0.4;

// Grupos de colisión: 16 bits de pertenencia y 16 de filtro.
const WORLD = 0x0001;
const PLAYER = 0x0002;
const RAGDOLL = 0x0004;
const groups = (member: number, filter: number): number => (member << 16) | filter;

export interface RagdollPart {
  name: string;
  view: Object3D;
  shape: { halfHeight: number; radius: number; offset: [number, number, number] };
  mass: number;
  /** Articulación con el torso, en coordenadas locales de ambos. */
  joint?: { parent: string; at: [number, number, number] };
}

export interface MoveResult {
  velocity: Vec2;
  /** Dureza del objeto más duro que se ha tocado; 0 si no hay contacto. */
  hardness: number;
}

export async function initPhysics(): Promise<void> {
  await RAPIER.init();
}

/** Un mundo por partida: reiniciar es crear otro y soltar este. */
export class Physics {
  private readonly world = new RAPIER.World({ x: 0, y: -14, z: 0 });
  private readonly player: RAPIER.RigidBody;
  private readonly playerCollider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly hardness = new Map<number, number>();
  readonly props: { body: RAPIER.RigidBody; type: PropType }[] = [];
  private readonly nurse: RAPIER.RigidBody | null = null;
  private ragdoll = new Map<string, RAPIER.RigidBody>();
  walker: RAPIER.RigidBody | null = null;

  constructor(level: Level, dt: number) {
    this.world.timestep = dt;
    const { length: L, halfWidth: W, bathroom } = level;
    const fixed = (hx: number, hy: number, hz: number, x: number, y: number, z: number): void => {
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(groups(WORLD, 0xffff)));
    };
    fixed(L, 0.5, W + 8, L / 2, -0.5, 0);
    for (const w of backWalls(level)) fixed((w.x1 - w.x0) / 2, 2, (w.z1 - w.z0) / 2, (w.x0 + w.x1) / 2, 2, (w.z0 + w.z1) / 2);
    for (const f of level.furniture) {
      const [sx, sy, sz] = level.furnitureSizes[f.type];
      fixed(sx / 2, sy / 2, sz / 2, f.x, sy / 2, f.z);
    }
    fixed(L, 2, 0.5, L / 2, 2, W + 0.5);
    fixed(0.5, 2, W + 8, -0.5, 2, 0);
    const jamb = (W - bathroom.halfWidth) / 2;
    fixed(0.5, 2, jamb, L + 0.5, 2, bathroom.halfWidth + jamb);
    fixed(0.5, 2, jamb, L + 0.5, 2, -bathroom.halfWidth - jamb);
    fixed(0.5, 2, W, L + 3, 2, 0);

    for (const p of level.props) {
      const spec = level.propTypes[p.type];
      const [sx, sy, sz] = spec.size;
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p.x, sy / 2 + 0.01, p.z)
          .setRotation({ x: 0, y: Math.sin(p.rot / 2), z: 0, w: Math.cos(p.rot / 2) })
          .setLinearDamping(0.6)
          .setAngularDamping(0.8),
      );
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setMass(spec.mass).setFriction(0.5).setRestitution(0.2).setCollisionGroups(groups(WORLD, 0xffff)),
        body,
      );
      this.hardness.set(collider.handle, spec.hardness);
      this.props.push({ body, type: p.type });
    }

    if (level.nurse) {
      this.nurse = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(level.nurse.x1, 0.8, level.nurse.z));
      const body = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3).setCollisionGroups(groups(WORLD, 0xffff)), this.nurse);
      this.hardness.set(body.handle, NURSE_HARDNESS);
    }

    this.player = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(level.start.x, PLAYER_Y, level.start.z));
    this.playerCollider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(PLAYER_HALF, PLAYER_RADIUS).setCollisionGroups(groups(PLAYER, WORLD)),
      this.player,
    );
    this.controller = this.world.createCharacterController(0.02);
    this.controller.setSlideEnabled(true);
    this.world.step();
  }

  get position(): Vec2 {
    const p = this.player.translation();
    return { x: p.x, z: p.z };
  }

  /** Intenta mover a Eusebio y cuenta lo que ha podido avanzar y contra qué. */
  move(want: Vec2, dt: number): MoveResult {
    this.controller.computeColliderMovement(
      this.playerCollider,
      { x: want.x * dt, y: 0, z: want.z * dt },
      undefined,
      groups(PLAYER, WORLD),
    );
    const moved = this.controller.computedMovement();
    const velocity = { x: moved.x / dt, z: moved.z / dt };
    const lost = Math.hypot(want.x - velocity.x, want.z - velocity.z);
    let hardness = 0;
    for (let i = 0; i < this.controller.numComputedCollisions(); i++) {
      const hit = this.controller.computedCollision(i);
      if (!hit?.collider || Math.abs(hit.normal1.y) > 0.7) continue;
      hardness = Math.max(hardness, this.hardness.get(hit.collider.handle) ?? WALL_HARDNESS);
      const body = hit.collider.parent();
      if (body?.isDynamic() && lost > 0.02) {
        // Lo ligero sale volando; el carro apenas se mueve.
        const kick = Math.min(body.mass(), 16) * lost;
        const at = body.translation();
        body.applyImpulseAtPoint(
          { x: want.x * kick * 0.45, y: lost > 1.2 ? kick * 0.8 : 0, z: want.z * kick * 0.45 },
          { x: at.x, y: at.y + 0.12, z: at.z },
          true,
        );
      }
    }
    const p = this.player.translation();
    this.player.setNextKinematicTranslation({ x: p.x + moved.x, y: PLAYER_Y, z: p.z + moved.z });
    return { velocity, hardness };
  }

  teleport(to: Vec2): void {
    const at = { x: to.x, y: PLAYER_Y, z: to.z };
    this.player.setTranslation(at, true);
    this.player.setNextKinematicTranslation(at);
  }

  moveNurse(at: Nurse | null): void {
    if (at) this.nurse?.setNextKinematicTranslation({ x: at.x, y: 0.8, z: at.z });
  }

  step(): void {
    this.world.step();
  }

  startRagdoll(parts: RagdollPart[], velocity: Vec2, dir: Vec2): void {
    this.endRagdoll();
    for (const part of parts) {
      const { position: p, quaternion: q } = part.view;
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p.x, Math.max(p.y, 0.1), p.z)
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setLinvel(velocity.x + dir.x * 1.8, 2.6, velocity.z + dir.z * 1.8)
          .setAngvel({ x: dir.z * 5, y: 1.5, z: -dir.x * 5 })
          .setAngularDamping(1.6)
          .setLinearDamping(0.3)
          .setCcdEnabled(true),
      );
      const { halfHeight, radius, offset } = part.shape;
      const desc = halfHeight > 0 ? RAPIER.ColliderDesc.capsule(halfHeight, radius) : RAPIER.ColliderDesc.ball(radius);
      this.world.createCollider(
        desc.setTranslation(...offset).setMass(part.mass).setFriction(0.8).setRestitution(0.35).setCollisionGroups(groups(RAGDOLL, WORLD)),
        body,
      );
      this.ragdoll.set(part.name, body);
      const parent = part.joint && this.ragdoll.get(part.joint.parent);
      if (part.joint && parent) {
        const [x, y, z] = part.joint.at;
        this.world.createImpulseJoint(RAPIER.JointData.spherical({ x, y, z }, { x: 0, y: 0, z: 0 }), parent, body, true);
      }
    }
  }

  ragdollBody(name: string): RAPIER.RigidBody | undefined {
    return this.ragdoll.get(name);
  }

  endRagdoll(): void {
    for (const body of this.ragdoll.values()) this.world.removeRigidBody(body);
    this.ragdoll.clear();
  }

  /** El andador sale despedido como un objeto más. */
  throwWalker(view: Object3D, velocity: Vec2, dir: Vec2): void {
    this.dropWalker();
    const { position: p, quaternion: q } = view;
    this.walker = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y + 0.05, p.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setLinvel(velocity.x * 1.2 + dir.x * 1.5, 4.2, velocity.z * 1.2 + dir.z * 1.5)
        .setAngvel({ x: dir.z * 6, y: 4, z: -dir.x * 6 })
        .setAngularDamping(1),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.2, 0.42, 0.3).setTranslation(0, 0.43, 0).setMass(3).setRestitution(0.35).setCollisionGroups(groups(RAGDOLL, WORLD)),
      this.walker,
    );
  }

  dropWalker(): void {
    if (this.walker) this.world.removeRigidBody(this.walker);
    this.walker = null;
  }

  dispose(): void {
    this.world.free();
  }
}
