type Child = Node | string;

/** Control según el dispositivo: el CSS enseña solo el que toca. */
export function keycap(keyboard: string, gamepad: string): HTMLElement {
  return el('span', 'keycap', el('kbd', 'for-keyboard', keyboard), el('kbd', 'for-gamepad', gamepad));
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
