import type { StationId, TaskId } from './day';
import type { Reply } from './virtudes';

/** Plano del suelo: x avanza por el pasillo, z lo cruza (z positiva = hacia la cámara). */
export interface Vec2 {
  x: number;
  z: number;
}

export type BoneId = 'hip' | 'knee' | 'wrist' | 'ribs' | 'coccyx';
export const BONES: readonly BoneId[] = ['hip', 'knee', 'wrist', 'ribs', 'coccyx'];

export type Surface = 'floor' | 'carpet' | 'wet';
export type Phase = 'playing' | 'won' | 'accident' | 'hospital' | 'planta3';
export type Motion = 'upright' | 'stumble' | 'fallen' | 'gettingUp' | 'held' | 'busy' | 'duel';
export type ItemType = 'cane' | 'walker' | 'diaper' | 'denture';
export type Denture = 'own' | 'huge' | 'tiny' | 'horse' | 'gold' | 'none';
/** Quién estaba delante. */
export type Witness = 'nurse' | 'virtudes' | 'borja';
export type Support = 'walker' | 'cane';

export interface PlayerInput {
  /** Dirección pedida, longitud máxima 1. */
  move: Vec2;
  rush: boolean;
}

export type GameEvent =
  | { type: 'step'; foot: 0 | 1 }
  | { type: 'bump'; strength: number }
  | { type: 'carpetEdge' }
  | { type: 'stumble'; dir: Vec2 }
  | { type: 'recovered' }
  | { type: 'fall'; bone: BoneId; dir: Vec2 }
  | { type: 'gettingUp' }
  | { type: 'beatHit'; streak: number }
  | { type: 'beatMiss'; lostTurbo: boolean }
  | { type: 'turbo' }
  | { type: 'noWalker'; reason: 'wrist' | 'cane' }
  | { type: 'grab'; item: ItemType; denture?: Denture }
  | { type: 'dentureLost' }
  | { type: 'diaperUsed' }
  | { type: 'caught' }
  | { type: 'released' }
  | { type: 'bladderWarning' }
  | { type: 'accident' }
  | { type: 'sit'; station: StationId }
  | { type: 'stand'; station: StationId }
  | { type: 'insult'; insult: number }
  | { type: 'reply'; answer: Reply }
  | { type: 'duelOver' }
  | { type: 'borjaComes' }
  | { type: 'borjaSearches' }
  | { type: 'borjaChases' }
  | { type: 'borjaLeaves' }
  | { type: 'borjaGone' }
  | { type: 'borjaCaught'; loot: number; scared: boolean }
  | { type: 'goldStolen' }
  | { type: 'taskDone'; task: TaskId }
  | { type: 'taskFailed'; task: TaskId }
  | { type: 'story'; story: number; line: number }
  | { type: 'doze'; witness: Witness | null }
  | { type: 'snore' }
  | { type: 'wake' }
  | { type: 'kneeCreak' }
  | { type: 'rain' }
  | { type: 'gas'; witness: Witness | null }
  | { type: 'end'; phase: Exclude<Phase, 'playing'> };
