import type { Tuning } from './tuning';

/**
 * Racha del andador. El tiempo llega siempre medido en pulsos del reloj de
 * audio (parte entera = pulso, parte decimal = fase), nunca en fotogramas.
 */
export interface RhythmState {
  streak: number;
  /** Último pulso acertado. */
  lastBeat: number;
  turbo: boolean;
}

export type TapResult = 'hit' | 'turbo' | 'miss';

export function createRhythm(): RhythmState {
  return { streak: 0, lastBeat: -Infinity, turbo: false };
}

function windowInBeats(t: Tuning): number {
  return (t.beatWindow * t.bpm) / 60;
}

export function breakStreak(r: RhythmState): void {
  r.streak = 0;
  r.turbo = false;
}

export function tap(r: RhythmState, beatTime: number, t: Tuning): TapResult {
  const beat = Math.round(beatTime);
  const onTime = Math.abs(beatTime - beat) <= windowInBeats(t);
  // Dos golpes en el mismo pulso también es fallar: aporrear no vale.
  if (!onTime || beat === r.lastBeat) {
    breakStreak(r);
    return 'miss';
  }
  r.streak = beat === r.lastBeat + 1 ? r.streak + 1 : 1;
  r.lastBeat = beat;
  if (!r.turbo && r.streak >= t.beatsToTurbo) {
    r.turbo = true;
    return 'turbo';
  }
  return 'hit';
}

/** Devuelve true si se ha dejado pasar un pulso con la racha en marcha. */
export function missedBeat(r: RhythmState, beatTime: number, t: Tuning): boolean {
  if (r.streak === 0 || beatTime <= r.lastBeat + 1 + windowInBeats(t)) return false;
  breakStreak(r);
  return true;
}
