import { describe, expect, it } from 'vitest';
import { createGame, step, tapWalker, type GameState } from '../../src/core/player';
import type { PlayerInput } from '../../src/core/types';
import { hallwayLevel as level, surfaceAt } from '../../src/data/level';
import { defaultTuning } from '../../src/data/tuning';

/**
 * Partidas enteras sin gráficos ni obstáculos, en línea recta por el centro.
 * Comprueban la promesa del diseño: despacio no llegas, corriendo te rompes.
 */
const DT = 1 / 60;
const SEEDS = 200;
type Bot = (s: GameState, memory: { resting: boolean }) => PlayerInput;
const go = (rush: boolean): PlayerInput => ({ move: { x: 1, z: 0 }, rush });
const rest: PlayerInput = { move: { x: 0, z: 0 }, rush: false };

function play(seed: number, bot: Bot, drum = false): GameState {
  const t = defaultTuning();
  const s = createGame(seed, t);
  const memory = { resting: false };
  let x = level.start.x;
  let lastBeat = 0;
  while (s.phase === 'playing') {
    const beat = (s.time * t.bpm) / 60;
    if (drum && Math.floor(beat) > lastBeat) {
      lastBeat = Math.floor(beat);
      tapWalker(s, beat, t);
    }
    step(s, bot(s, memory), surfaceAt(level, { x, z: 0 }), beat, t, DT);
    x += s.vel.x * DT;
    if (x >= level.bathroom.x) s.phase = 'won';
  }
  return s;
}

const winRate = (bot: Bot, drum = false): number => {
  let wins = 0;
  for (let seed = 0; seed < SEEDS; seed++) if (play(seed, bot, drum).phase === 'won') wins++;
  return wins / SEEDS;
};

const careful: Bot = (s, m) => {
  if (s.motion === 'stumble') return { move: { x: -s.fallDir.x, z: -s.fallDir.z }, rush: false };
  if (s.balance < 0.25) m.resting = true;
  if (s.balance > 0.9) m.resting = false;
  if (m.resting && s.surface !== 'wet') return rest;
  return go(s.surface === 'floor');
};

describe('estrategias de partida completa', () => {
  it('ir siempre despacio no llega', () => expect(winRate(() => go(false))).toBe(0));
  it('correr siempre sin corregir te rompe y no llega', () => {
    // Con la cadera rota ya no se corre, así que unas veces es hospital y otras accidente.
    const ends = Array.from({ length: SEEDS }, (_, seed) => play(seed, () => go(true)));
    expect(ends.every((s) => s.phase !== 'won' && s.bones.length > 0)).toBe(true);
    expect(ends.some((s) => s.phase === 'hospital')).toBe(true);
  });
  it('alternar prisa y descanso llega', () => expect(winRate(careful)).toBeGreaterThan(0.95));
  it('un ritmo perfecto llega', () => expect(winRate(() => go(false), true)).toBe(1));
  it('alternar deja poco margen', () => expect(play(1, careful).bladder).toBeGreaterThan(0.8));
});
