import type { Vec2 } from '../src/core/types';
import type { Level } from '../src/data/level';

/**
 * Hacia dónde andar para llegar: rejilla del plano y camino más corto.
 */
export function route(level: Level, at: Vec2, to: Vec2, obstacles: { type: string; x: number; z: number }[]): Vec2 {
  const cell = 0.25;
  const x0 = -0.5;
  const z0 = -9;
  const cols = Math.ceil((level.length + 4) / cell);
  const rows = Math.ceil((level.halfWidth + 9.5) / cell);
  const cost = new Float32Array(cols * rows).fill(1e6);
  const W = level.halfWidth;
  const margin = 0.5;
  const open = (ax: number, bx: number, az: number, bz: number): void => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = x0 + c * cell;
      const z = z0 + r * cell;
      if (x >= ax && x <= bx && z >= az && z <= bz) cost[r * cols + c] = 1;
    }
  };
  open(margin, level.length - margin, -W + margin, W - margin);
  open(level.length - margin, level.length + margin, -0.4, 0.4);
  open(level.length + margin, level.length + 2, -W + margin, W - margin);
  for (const r of level.rooms) {
    open(r.x0 + margin, r.x1 - margin, r.z0 + margin, -W - 0.2 - margin);
    open(r.door[0] + margin, r.door[1] - margin, -W - 1, -W + 1);
  }
  const block = (x: number, z: number, hx: number, hz: number, price: number): void => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      if (Math.abs(x0 + c * cell - x) < hx && Math.abs(z0 + r * cell - z) < hz) cost[r * cols + c]! += price;
    }
  };
  for (const f of level.furniture) {
    const size = level.furnitureSizes[f.type];
    block(f.x, f.z, size[0] / 2 + 0.45, size[2] / 2 + 0.45, 1e6);
  }
  for (const o of obstacles) block(o.x, o.z, o.type === 'cart' ? 1.1 : 0.75, 0.75, 25);

  const index = (p: Vec2): number => Math.round((p.z - z0) / cell) * cols + Math.round((p.x - x0) / cell);
  const far = new Float32Array(cols * rows).fill(Infinity);
  const goal = index(to);
  far[goal] = 0;
  const queue = [goal];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!;
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      if (j < 0 || j >= far.length || cost[j]! >= 1e6) continue;
      const d = far[i]! + cost[j]!;
      if (d < far[j]! - 1e-3) {
        far[j] = d;
        queue.push(j);
      }
    }
  }
  // Unas casillas por delante, para no andar en escalera.
  let here = index(at);
  for (let n = 0; n < 4; n++) {
    let best = here;
    for (const j of [here - 1, here + 1, here - cols, here + cols, here - cols - 1, here - cols + 1, here + cols - 1, here + cols + 1]) if ((far[j] ?? Infinity) < far[best]!) best = j;
    here = best;
  }
  const dx = x0 + (here % cols) * cell - at.x;
  const dz = z0 + Math.floor(here / cols) * cell - at.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: dx / d, z: dz / d };
}
