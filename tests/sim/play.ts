import { applyCollision, createGame, reachBathroom, step, tapWalker, type GameState } from '../../src/core/player';
import { stepDenture } from '../../src/core/denture';
import { stepNurse } from '../../src/core/world';
import { Rng } from '../../src/core/rng';
import type { Tuning } from '../../src/core/tuning';
import { areaAt, hallwayLevel as level, surfaceAt } from '../../src/data/level';
import { Physics } from '../../src/game/physics';
import { decide, type Style } from '../decide';

const DT = 1 / 60;

/** Partida completa con las reglas, el nivel y la física de verdad, sin gráficos. */
export function play(seed: number, style: Style, t: Tuning, tapError = 0.03): { state: GameState; x: number } {
  const s = createGame(seed, t, level);
  const physics = new Physics(level, DT);
  const memory = { resting: false, lane: 0 };
  const noise = new Rng(seed + 1000);
  let tapAt = 1;
  while (s.phase === 'playing') {
    const at = physics.position;
    const beat = (s.time * t.bpm) / 60;
    if (style === 'rhythm' && beat >= tapAt) {
      tapWalker(s, beat, t);
      // Pulso siguiente, con la imprecisión de una mano humana (± segundos).
      tapAt = Math.round(beat) + 1 + ((noise.next() * 2 - 1) * tapError * t.bpm) / 60;
    }
    const props = physics.props.map(({ body, type }) => ({ type, ...body.translation() }));
    const input = decide({ state: s, position: at, props, length: level.length }, memory, style);
    stepDenture(s, input, at, areaAt(level, at), t, DT);
    step(s, input, surfaceAt(level, at), beat, t, DT);
    const { velocity, hardness } = physics.move(s.vel, DT);
    stepNurse(s, at, t, DT);
    physics.moveNurse(s.nurse);
    applyCollision(s, velocity, hardness, t);
    if (at.x >= level.bathroom.x - 0.1 && Math.abs(at.z) < level.bathroom.halfWidth) reachBathroom(s);
    physics.step();
  }
  const x = physics.position.x;
  physics.dispose();
  return { state: s, x };
}
