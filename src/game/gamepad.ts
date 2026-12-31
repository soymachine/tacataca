import type { PlayerInput } from '../core/types';
import config from '../data/gamepad.json';
import type { Actions } from './input';

const { buttons, deadzone, triggerThreshold, pollMs } = config;
/** Antigüedad máxima creíble (ms) de la marca de tiempo que da el mando. */
const MAX_STAMP_AGE = 60;

/**
 * Mando con la distribución estándar. Los botones se leen en un temporizador
 * propio, no en cada fotograma, para que el golpe a ritmo se mida bien aunque
 * el dibujo vaya lento.
 */
export class GamepadInput {
  private readonly pressed = new Map<number, Set<number>>();

  constructor(private readonly actions: Actions, private readonly onUse: () => void) {
    window.setInterval(() => this.poll(), pollMs);
  }

  read(): PlayerInput {
    let best: PlayerInput = { move: { x: 0, z: 0 }, rush: false };
    let strongest = 0;
    let rush = false;
    for (const pad of pads()) {
      const move = direction(pad);
      const size = Math.hypot(move.x, move.z);
      if (size > strongest) {
        strongest = size;
        best = { move, rush: false };
      }
      rush ||= (pad.buttons[buttons.rush]?.value ?? 0) > triggerThreshold;
    }
    if (strongest > 0 || rush) this.onUse();
    return { move: best.move, rush };
  }

  private poll(): void {
    for (const pad of pads()) {
      const before = this.pressed.get(pad.index) ?? new Set<number>();
      const now = new Set<number>();
      pad.buttons.forEach((b, i) => (b.pressed || b.value > triggerThreshold) && now.add(i));
      this.pressed.set(pad.index, now);
      const fresh = [...now].filter((i) => !before.has(i));
      if (fresh.length === 0) continue;

      this.onUse();
      if (fresh.includes(buttons.tap)) this.actions.tap(stamp(pad));
      if (fresh.includes(buttons.grab)) this.actions.grab();
      if (fresh.includes(buttons.map)) this.actions.toggleMap();
      const slot = buttons.reply.findIndex((b) => fresh.includes(b));
      if (slot >= 0) this.actions.reply(slot);
      if (fresh.includes(buttons.restart)) this.actions.restart();
      if (fresh.includes(buttons.panel)) this.actions.togglePanel();
      else this.actions.anyKey();
    }
  }
}

function pads(): Gamepad[] {
  return navigator.getGamepads().filter((p): p is Gamepad => p !== null && p.connected);
}

function stamp(pad: Gamepad): number {
  const now = performance.now();
  const age = now - pad.timestamp;
  return age >= 0 && age < MAX_STAMP_AGE ? pad.timestamp : now;
}

function direction(pad: Gamepad): PlayerInput['move'] {
  const on = (i: number): number => (pad.buttons[i]?.pressed ? 1 : 0);
  const dx = on(buttons.right) - on(buttons.left);
  const dz = on(buttons.down) - on(buttons.up);
  if (dx || dz) {
    const size = Math.hypot(dx, dz);
    return { x: dx / size, z: dz / size };
  }
  // Zona muerta radial, reescalada para que no haya un salto al salir de ella.
  const x = pad.axes[0] ?? 0;
  const z = pad.axes[1] ?? 0;
  const size = Math.hypot(x, z);
  if (size <= deadzone) return { x: 0, z: 0 };
  const scaled = Math.min(1, (size - deadzone) / (1 - deadzone)) / size;
  return { x: x * scaled, z: z * scaled };
}
