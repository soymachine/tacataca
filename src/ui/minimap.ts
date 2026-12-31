import type { GameState } from '../core/player';
import type { Vec2 } from '../core/types';
import type { Level } from '../data/level';
import { BATHROOM_DEPTH } from '../data/level';
import { mapBounds, mapMarks, type MapMark } from '../data/map';
import { el, keycap } from './dom';
import { t } from './i18n';

/** Metros de residencia que caben a lo ancho en el pequeño. */
const SMALL_WIDTH = 17;
const MARGIN = 0.9;
/** Sitio para los nombres, encima de las habitaciones. */
const HEADER = 0.5;
/** Cuánto se mete hacia dentro la marca de algo que queda fuera del pequeño. */
const EDGE = 1;

function svg(tag: string, attributes: Record<string, string | number> = {}, ...children: (Node | string)[]): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, String(v));
  node.append(...children);
  return node;
}

/** Plano visto desde arriba, en metros: x hacia el baño, z hacia la cámara. */
class Plan {
  readonly node: SVGElement;
  private readonly marks = svg('g');
  private readonly me = svg('path', { class: 'me', d: 'M.85 0 L-.6 .6 L-.3 0 L-.6 -.6 Z' });
  private readonly bounds;
  private readonly width: number;
  private readonly height: number;
  private shown = '';

  constructor(level: Level, private readonly whole: boolean) {
    const b = (this.bounds = mapBounds(level));
    this.width = whole ? b.x1 - b.x0 + MARGIN * 2 : SMALL_WIDTH;
    this.height = b.z1 - b.z0 + MARGIN * 2 + (whole ? HEADER : 0);
    this.node = svg('svg', { class: 'plan' }, ...drawLevel(level, whole), this.marks, this.me);
    this.look(b.x0 - MARGIN);
  }

  update(marks: MapMark[], at: Vec2, heading: number): void {
    const b = this.bounds;
    const left = this.whole ? b.x0 - MARGIN : Math.max(b.x0 - MARGIN, Math.min(b.x1 + MARGIN - this.width, at.x - this.width / 2));
    this.look(left);
    this.me.setAttribute('transform', `translate(${at.x.toFixed(2)} ${at.z.toFixed(2)}) rotate(${((heading * 180) / Math.PI).toFixed(0)})`);

    const placed = marks.map((m) => {
      const x = Math.max(left + EDGE, Math.min(left + this.width - EDGE, m.x));
      return { ...m, x, away: Math.abs(m.x - x) > 0.6 ? Math.sign(m.x - x) : 0 };
    });
    const key = placed.map((m) => `${m.id}${m.x.toFixed(1)},${m.z.toFixed(1)},${m.away}`).join();
    if (key === this.shown) return;
    this.shown = key;
    this.marks.replaceChildren(...placed.filter((m) => m.kind === 'goal' || m.away === 0).map((m) => this.mark(m)));
  }

  private look(left: number): void {
    this.node.setAttribute('viewBox', `${left.toFixed(2)} ${this.bounds.z0 - MARGIN - (this.whole ? HEADER : 0)} ${this.width} ${this.height}`);
  }

  private mark(m: MapMark & { away: number }): SVGElement {
    const at = { class: 'mark', 'data-id': m.id, transform: `translate(${m.x.toFixed(2)} ${m.z.toFixed(2)})` };
    if (m.kind === 'person') return svg('g', at, svg('circle', { r: 0.62 }), svg('text', { y: 0.29 }, t(`map.initial.${m.id as 'nurse'}`)));
    // Lo que queda fuera se vuelve una flecha en el borde.
    if (m.away) return svg('g', at, svg('path', { d: `M${m.away * 0.8} 0 L${-m.away * 0.5} .75 L${-m.away * 0.5} -.75 Z` }));
    return svg('g', at, svg('circle', { r: 0.55 }), svg('circle', { r: 0.2, class: 'dot' }));
  }
}

function drawLevel(l: Level, labels: boolean): SVGElement[] {
  const W = l.halfWidth;
  const rect = (kind: string, x0: number, z0: number, x1: number, z1: number, rx = 0): SVGElement =>
    svg('rect', { class: kind, x: x0, y: z0, width: x1 - x0, height: z1 - z0, rx });
  const label = (text: string, x: number, z: number): SVGElement => svg('text', { class: 'zone', x, y: z }, text);
  const end = l.length + BATHROOM_DEPTH;
  const door = l.bathroom.halfWidth;
  return [
    rect('floor', 0, -W, l.length, W),
    rect('floor bath', l.length, -W, end, W),
    ...l.rooms.map((r) => rect('floor room', r.x0, r.z0, r.x1, -W)),
    ...l.surfaces.map((s) => rect(s.type, s.x0, s.z0, s.x1, s.z1, 0.2)),
    ...l.furniture.map(({ type, x, z }) => {
      const [sx, , sz] = l.furnitureSizes[type];
      return rect('furniture', x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, 0.12);
    }),
    // Puertas: se borra ese trozo de pared.
    ...l.rooms.map((r) => svg('line', { class: 'door', x1: r.door[0], x2: r.door[1], y1: -W, y2: -W })),
    svg('line', { class: 'door', x1: l.length, x2: l.length, y1: -door, y2: door }),
    ...(labels ? [
      svg('text', { class: 'zone inside', x: l.length * 0.45, y: W - 0.35 }, t('zone.hallway')),
      ...l.rooms.map((r) => label(t(r.id === 'bedroom' ? 'map.bedroom' : `zone.${r.id}`), (r.x0 + r.x1) / 2, r.z0 - 0.4)),
      label(t('zone.bathroom'), l.length + BATHROOM_DEPTH / 2, -W - 0.4),
    ] : []),
  ];
}

/** Minimapa que sigue a Eusebio y, al abrirlo, el plano entero con su leyenda. */
export class Minimap {
  readonly small: HTMLElement;
  readonly big: HTMLElement;
  private readonly near: Plan;
  private readonly whole: Plan;
  private readonly legend = el('ul', 'legend');
  private shownLegend = '';
  private opened = false;

  constructor(private readonly level: Level, onToggle: () => void) {
    this.near = new Plan(level, false);
    this.whole = new Plan(level, true);
    this.small = el('div', 'minimap', this.near.node, keycap(t('keyMap'), t('padMap')));
    this.big = el('div', 'bigmap', el('div', 'sheet', el('h2', '', t('map.title')), this.whole.node, this.legend, el('div', 'close-map', keycap(t('keyMap'), t('padMap')), el('span', '', t('map.close')))));
    for (const node of [this.small, this.big]) node.addEventListener('click', onToggle);
  }

  get open(): boolean {
    return this.opened;
  }

  set open(open: boolean) {
    this.opened = open;
    this.big.classList.toggle('show', open);
  }

  update(s: GameState, at: Vec2): void {
    const marks = mapMarks(this.level, s, at);
    this.near.update(marks, at, s.heading);
    if (!this.opened) return;
    this.whole.update(marks, at, s.heading);
    const ids = marks.map((m) => m.id);
    if (ids.join() === this.shownLegend) return;
    this.shownLegend = ids.join();
    this.legend.replaceChildren(el('li', 'me', el('i'), t('map.me')), ...marks.map(({ id, kind }) => {
      const li = el('li', '', el('i', '', kind === 'person' ? t(`map.initial.${id as 'nurse'}`) : ''), t(`map.${id}`));
      li.dataset.id = id;
      return li;
    }));
  }
}
