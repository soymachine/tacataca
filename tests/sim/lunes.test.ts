import { beforeAll, describe, expect, it } from 'vitest';
import { stepDay, useStation, type StationId } from '../../src/core/day';
import { stepDenture } from '../../src/core/denture';
import { applyCollision, createGame, step, type GameState } from '../../src/core/player';
import { reply, REPLIES, stepVirtudes } from '../../src/core/virtudes';
import { stepBorja } from '../../src/core/borja';
import { stepQuirks } from '../../src/core/quirks';
import { grab, stepNurse } from '../../src/core/world';
import { areaAt, mondayLevel as level, surfaceAt, wayThrough } from '../../src/data/level';
import { defaultTuning } from '../../src/data/tuning';
import { initPhysics, Physics } from '../../src/game/physics';
import { route } from '../route';

const DT = 1 / 60;
const way = wayThrough(level);
type Goal = StationId | 'teeth';

/** El lunes entero con física: va de recado en recado esquivando lo que pilla. */
function playDay(seed: number, goals: Goal[], hurry: boolean): GameState {
  const t = defaultTuning();
  const s = createGame(seed, t, level);
  const physics = new Physics(level, DT);
  let goal = 0;
  let resting = false;
  let heading = { x: 0, z: 0 };
  let tick = 0;
  let peak = 0;
  while (s.phase === 'playing' && s.time < 400) {
    const at = physics.position;
    const id = goals[goal];
    if (!id) break;
    const to = id === 'teeth' ? s.items.find((i) => i.denture === 'own') : level.day?.stations.find((p) => p.id === id);
    if (!to || s.day?.tasks[id as 'teeth'] === 'done' || s.day?.tasks[id as 'teeth'] === 'failed') {
      goal++;
      continue;
    }
    let move = { x: 0, z: 0 };
    if (Math.hypot(to.x - at.x, to.z - at.z) < 0.75) {
      if (s.motion === 'upright') id === 'teeth' ? grab(s, at, t) : useStation(s, at, t);
    } else {
      // Se replantea el camino seis veces por segundo, como mucho.
      if (tick++ % 10 === 0) {
        const obstacles = physics.props.map(({ body, type }) => ({ type, ...body.translation() }));
        if (s.nurse) obstacles.push({ type: 'plant', x: s.nurse.x, y: 0, z: s.nurse.z });
        heading = route(level, at, to, obstacles);
      }
      move = heading;
    }
    if (s.motion === 'stumble') move = s.motionTime > 0.35 ? { x: -s.fallDir.x, z: -s.fallDir.z } : { x: 0, z: 0 };
    if (s.balance < 0.35) resting = true;
    if (s.balance > 0.9) resting = false;
    const nearNurse = s.nurse !== null && Math.abs(s.nurse.x - at.x) < 6.5;
    const input = { move, rush: hurry && !resting && !nearNurse && surfaceAt(level, at) === 'floor' };
    stepDenture(s, input, at, areaAt(level, at), t, DT);
    step(s, input, surfaceAt(level, at), 0, t, DT);
    peak = Math.max(peak, s.bladder);
    stepDay(s, t);
    const { velocity, hardness } = physics.move(s.vel, DT);
    stepQuirks(s, input, at, t, DT);
    stepNurse(s, at, t, DT);
    stepVirtudes(s, at, t, DT);
    stepBorja(s, at, way, t, DT);
    // Tarda tres segundos en leer y contesta bien.
    const duel = s.virtudes?.duel;
    if (duel && duel.answer === null && s.motionTime > 3) reply(s, duel.order.indexOf(REPLIES.indexOf('good')), t);
    physics.moveNurse(s.nurse);
    applyCollision(s, velocity, hardness, t);
    physics.step();
  }
  if (process.env.VER) console.log(seed, hurry, s.phase, s.time.toFixed(0), JSON.stringify(s.day?.tasks), 'dig', s.day?.dignity.toFixed(2), 'acc', s.day?.accidents, 'caídas', s.stats.falls, 'broncas', s.stats.scoldings, 'vej', s.bladder.toFixed(2), 'pico', peak.toFixed(2), 'herencia', Math.round(s.day?.inheritance ?? 0), 'pillado', s.stats.borjaCaught, 'duelos', s.stats.duels);
  physics.dispose();
  return s;
}

const SEEDS = [1, 2, 3, 4, 5, 6];
const all: Goal[] = ['teeth', 'breakfast', 'toilet', 'bed'];

describe('el lunes completo con los valores de fábrica', () => {
  beforeAll(initPhysics);

  it('combinando prisa y descanso salen las tres tareas', () => {
    let clean = 0;
    for (const seed of SEEDS) {
      const s = playDay(seed, all, true);
      expect(s.phase).toBe('won');
      expect(Object.values(s.day?.tasks ?? {})).toEqual(['done', 'done', 'done']);
      if (s.day?.accidents === 0) clean++;
    }
    // Este bot no cambia el orden de los recados ni usa el pañal: se le perdona uno.
    expect(clean).toBeGreaterThanOrEqual(5);
  }, 60_000);

  it('andando sin prisa ninguna se puede pasar el día, pero no redondo', () => {
    for (const seed of SEEDS) {
      const s = playDay(seed, all, false);
      expect(s.phase).toBe('won');
      const clean = s.day?.accidents === 0 && Object.values(s.day.tasks).every((v) => v === 'done');
      expect(clean).toBe(false);
    }
  }, 60_000);
});
