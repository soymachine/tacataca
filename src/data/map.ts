import { TASKS_NEEDED, tasksDone } from '../core/day';
import type { Area } from '../core/denture';
import type { GameState } from '../core/player';
import type { Vec2 } from '../core/types';
import { BATHROOM_DEPTH, zoneAt, type Level } from './level';

export type GoalId = 'teeth' | 'breakfast' | 'toilet' | 'bed';
export type PersonId = 'nurse' | 'virtudes' | 'borja';
export interface MapMark extends Vec2 {
  id: GoalId | PersonId;
  kind: 'goal' | 'person';
}

/** Todo lo que ocupa la residencia. */
export function mapBounds(l: Level): Area {
  return { x0: 0, x1: l.length + BATHROOM_DEPTH, z0: Math.min(-l.halfWidth, ...l.rooms.map((r) => r.z0)), z1: l.halfWidth };
}

/**
 * Lo que enseña el mapa. Los recados, siempre. A la gente solo se la ve si está
 * en la misma zona que Eusebio, para que el mapa no chive por dónde ronda
 * Remedios; la excepción es Borja registrando, que ya sale en el aviso.
 */
export function mapMarks(l: Level, s: GameState, at: Vec2): MapMark[] {
  const marks: MapMark[] = [];
  const goal = (id: GoalId, p: Vec2 | undefined): void => {
    if (p) marks.push({ id, kind: 'goal', x: p.x, z: p.z });
  };
  const { day, nurse, virtudes, borja } = s;
  goal('teeth', s.items.find((i) => i.denture === 'own'));
  if (day) {
    for (const p of day.stations) if (p.id === 'bed' ? tasksDone(day) >= TASKS_NEEDED : day.tasks[p.id] === 'todo') goal(p.id, p);
  } else {
    goal('toilet', { x: l.bathroom.x + BATHROOM_DEPTH / 2, z: 0 });
  }

  const zone = zoneAt(l, at);
  const person = (id: PersonId, p: Vec2 | null, always = false): void => {
    if (p && (always || zoneAt(l, p) === zone)) marks.push({ id, kind: 'person', x: p.x, z: p.z });
  };
  person('nurse', nurse);
  person('virtudes', virtudes, true); // De su sillón no se mueve.
  if (borja && borja.mode !== 'away') person('borja', borja, borja.mode === 'searching');
  return marks;
}
