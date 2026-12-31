import { beforeAll, expect, it } from 'vitest';
import { applyCollision, createGame, step } from '../../src/core/player';
import { stepNurse } from '../../src/core/world';
import { hallwayLevel as level, surfaceAt } from '../../src/data/level';
import { defaultTuning } from '../../src/data/tuning';
import { initPhysics, Physics } from '../../src/game/physics';

const DT = 1 / 60;
beforeAll(initPhysics);

/** Anda por el carril de Remedios; `dodge` = se aparta un segundo al toparse con ella. */
function walkInto(dodge: boolean): number {
  const t = { ...defaultTuning(), bladderSeconds: 1000 };
  const s = createGame(1, t, level);
  const physics = new Physics(level, DT);
  physics.teleport({ x: 35.5, z: -1.75 });
  for (let i = 0; i < 25 * 60; i++) {
    const at = physics.position;
    const near = s.nurse !== null && s.nurse.x > at.x && s.nurse.x - at.x < 1.1 && at.z < -0.7;
    step(s, { move: dodge && near ? { x: 0, z: 1 } : { x: 1, z: 0 }, rush: false }, surfaceAt(level, at), 0, t, DT);
    const { velocity, hardness } = physics.move(s.vel, DT);
    stepNurse(s, at, t, DT);
    physics.moveNurse(s.nurse);
    applyCollision(s, velocity, hardness, t);
    physics.step();
  }
  const { x } = physics.position;
  physics.dispose();
  return x;
}

it('Remedios no se atraviesa, pero se la puede rodear', () => {
  expect(walkInto(false)).toBeLessThan(39);
  expect(walkInto(true)).toBeGreaterThan(41);
});
