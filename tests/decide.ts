import type { GameState } from '../src/core/player';
import type { PlayerInput } from '../src/core/types';

export type Style = 'walk' | 'rush' | 'careful' | 'rhythm';
export interface Memory {
  resting: boolean;
  lane: number;
}
export interface View {
  state: GameState;
  position: { x: number; z: number };
  props: { type: string; x: number; z: number }[];
  length: number;
}

/**
 * Jugador de pruebas: esquiva por el carril más libre, descansa al perder
 * equilibrio y tarda 0,35 s en reaccionar a un tropiezo. No usa nada de fuera
 * de la función porque Playwright la envía como texto al navegador.
 */
export function decide(g: View, m: Memory, style: Style): PlayerInput {
  const { state: s, position: p } = g;
  if (s.motion === 'stumble') {
    const react = style !== 'rush' && s.motionTime > 0.35;
    return { move: react ? { x: -s.fallDir.x, z: -s.fallDir.z } : { x: 0, z: 0 }, rush: false };
  }
  const n = s.nurse;
  // Si puede verlo, pasa andando como un señor.
  const watched = n !== null && n.calm === 0 && (p.x - n.x) * n.facing > -0.5 && Math.abs(p.x - n.x) < 6.5;
  const obstacles = n ? [...g.props, { type: 'nurse', x: n.x, z: n.z }] : g.props;
  const ahead = obstacles.filter((o) => o.x > p.x - 0.3 && o.x < p.x + 3.2);
  const cost = (lane: number): number => {
    const gap = Math.min(3, ...ahead.map((o) => Math.abs(o.z - lane) - (o.type === 'cart' ? 0.35 : 0)));
    return (gap < 0.95 ? 20 * (0.95 - gap) : 0) + Math.abs(lane - m.lane) * 0.4 + Math.abs(lane) * 0.05;
  };
  const lanes = [-1.8, -1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35, 1.8];
  m.lane = p.x > g.length - 2.5 ? 0 : lanes.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const side = Math.abs(m.lane - p.z) > 0.18 ? Math.sign(m.lane - p.z) : 0;
  const k = side ? Math.SQRT1_2 : 1;
  const move = { x: k, z: side * k };
  if (style === 'rush') return { move, rush: true };
  if (style !== 'careful' || watched) return { move, rush: false };
  if (s.balance < 0.3) m.resting = true;
  if (s.balance > 0.92) m.resting = false;
  if (m.resting && s.surface !== 'wet') return { move: { x: 0, z: 0 }, rush: false };
  return { move, rush: !m.resting && s.surface === 'floor' };
}
