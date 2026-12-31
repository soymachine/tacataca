import type { PlayerInput } from '../core/types';
import { GamepadInput } from './gamepad';

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'rush'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'rush', ShiftRight: 'rush',
};

export interface Actions {
  tap(performanceTime: number): void;
  grab(): void;
  /** Réplica elegida, de 0 a 2. */
  reply(slot: number): void;
  toggleMap(): void;
  closeMap(): void;
  restart(): void;
  togglePanel(): void;
  anyKey(): void;
}

export class Input {
  private readonly held = new Set<string>();
  private readonly gamepad: GamepadInput;

  constructor(actions: Actions) {
    this.gamepad = new GamepadInput(actions, () => showKeysFor('gamepad'));
    window.addEventListener('keydown', (e) => {
      showKeysFor('keyboard');
      if (e.code === 'F1') {
        e.preventDefault();
        if (!e.repeat) actions.togglePanel();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in KEYS || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (e.code in KEYS) this.held.add(e.code);
      if (e.code === 'Space') actions.tap(e.timeStamp);
      if (e.code === 'KeyE') actions.grab();
      const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1];
      if (digit) actions.reply(Number(digit) - 1);
      if (e.code === 'KeyM') actions.toggleMap();
      if (e.code === 'Escape') actions.closeMap();
      if (e.code === 'KeyR') actions.restart();
      actions.anyKey();
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  read(): PlayerInput {
    const on = (name: string): number => ([...this.held].some((code) => KEYS[code] === name) ? 1 : 0);
    let x = on('right') - on('left');
    let z = on('down') - on('up');
    if (x && z) {
      x *= Math.SQRT1_2;
      z *= Math.SQRT1_2;
    }
    const pad = this.gamepad.read();
    return { move: x || z ? { x, z } : pad.move, rush: on('rush') === 1 || pad.rush };
  }
}

/** Los carteles enseñan los controles de lo último que se ha tocado. */
function showKeysFor(device: 'keyboard' | 'gamepad'): void {
  if (document.body.dataset.device !== device) document.body.dataset.device = device;
}
