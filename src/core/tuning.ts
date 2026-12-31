import type { Surface } from './types';

/** Valores de juego. Los números viven en src/data/tuning.json. */
export interface Tuning {
  walkSpeed: number;
  rushSpeed: number;
  turboSpeed: number;
  accel: number;
  rushAccel: number;
  turboAccel: number;
  wetGrip: number;
  gaitPulse: number;

  rushSeconds: number;
  curveDrain: number;
  carpetDrain: number;
  wetDrain: number;
  wetWalkDrain: number;
  carpetEdgeHit: number;
  bumpHit: number;
  bumpMinSpeed: number;
  idleRecover: number;
  walkRecover: number;

  stumbleWindow: number;
  stumbleSpeed: number;
  recoveredBalance: number;
  fallSeconds: number;
  getUpSeconds: number;
  afterFallBalance: number;

  bpm: number;
  beatWindow: number;
  beatsToTurbo: number;
  inputOffset: number;

  bladderSeconds: number;
  bladderStart: number;
  bladderRushFactor: number;

  bonesToLose: number;
  kneeDrift: number;
  ribsRecoverFactor: number;

  reachItem: number;
  caneDrain: number;
  wetDiaperSpeed: number;

  hugeHoldSeconds: number;
  hugeFlight: number;
  horseScolding: number;
  toothlessPity: number;

  nurseSpeed: number;
  nurseSight: number;
  nurseAngle: number;
  nurseSpeedLimit: number;
  nurseReact: number;
  nurseHoldSeconds: number;
  nurseCalmSeconds: number;

  dayBladderSeconds: number;
  dayBladderStart: number;
  breakfastCloses: number;
  breakfastSeconds: number;
  badTeethChew: number;
  breakfastBladder: number;
  toiletSeconds: number;
  bedSeconds: number;
  reachStation: number;
  dignityStart: number;
  dignityTask: number;
  dignityFall: number;
  dignityScolding: number;
  dignityAccident: number;

  dignityReply: number;
  dignityInsult: number;
  duelReach: number;
  duelSeconds: number;
  duelReactSeconds: number;
  duelCalmSeconds: number;
  duelsPerDay: number;
  hugeReply: number;
  horseReply: number;
  inheritanceStart: number;
  goldValue: number;
  borjaArrives: number;
  borjaReturns: number;
  borjaSmellsGold: number;
  borjaSpeed: number;
  borjaChaseSpeed: number;
  borjaFleeSpeed: number;
  borjaSteals: number;
  borjaPockets: number;
  borjaCatch: number;
  borjaGrab: number;
  borjaScare: number;
  borjaHeadStart: number;
  dignityBorja: number;

  storyAfter: number;
  storyLineSeconds: number;
  snoreSeconds: number;
  kneeFrom: number;
  kneeSpread: number;
  rainDelay: number;
  gasFrom: number;
  gasSpread: number;
  gasAfterBreakfast: number;
  gasCalm: number;
  quirkGap: number;
  witnessReach: number;
}

export function surfaceDrain(surface: Surface, t: Tuning): number {
  return surface === 'wet' ? t.wetDrain : surface === 'carpet' ? t.carpetDrain : 1;
}
