import type { PlayerInput } from '../core/types';

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'rush'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'rush', ShiftRight: 'rush',
};

export interface Actions {
  tap(performanceTime: number): void;
  restart(): void;
  togglePanel(): void;
  anyKey(): void;
}

export class Input {
  private readonly held = new Set<string>();

  constructor(actions: Actions) {
    window.addEventListener('keydown', (e) => {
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
    return { move: { x, z }, rush: on('rush') === 1 };
  }
}
