import type { Tuning } from '../core/tuning';
import raw from './tuning.json';

export interface TuningSpec {
  value: number;
  min: number;
  max: number;
  step: number;
  group: string;
}

export const tuningKeys = Object.keys(raw) as (keyof Tuning)[];
export const tuningSpecs: Record<keyof Tuning, TuningSpec> = raw;

export function defaultTuning(): Tuning {
  return Object.fromEntries(tuningKeys.map((k) => [k, tuningSpecs[k].value])) as unknown as Tuning;
}
