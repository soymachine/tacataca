/**
 * Reloj de pulsos sobre el tiempo de Web Audio. Todo lo rítmico (música,
 * juicio de los golpes y animación del andador) sale de aquí.
 */
export class BeatClock {
  private originTime = 0;
  private originBeat = 0;

  constructor(
    private readonly ctx: AudioContext,
    private bpm: number,
  ) {
    this.originTime = ctx.currentTime + 0.1;
  }

  /** Cambiar el tempo en marcha conserva el pulso actual, sin saltos. */
  setBpm(bpm: number): void {
    if (bpm === this.bpm) return;
    this.originBeat = this.beatAt(this.ctx.currentTime);
    this.originTime = this.ctx.currentTime;
    this.bpm = bpm;
  }

  beatAt(time: number): number {
    return this.originBeat + ((time - this.originTime) * this.bpm) / 60;
  }

  timeOf(beat: number): number {
    return this.originTime + ((beat - this.originBeat) * 60) / this.bpm;
  }

  get tempo(): number {
    return this.bpm;
  }

  get secondsPerBeat(): number {
    return 60 / this.bpm;
  }

  /**
   * Instante de audio que se estaba oyendo en `performanceTime` (ms). Descuenta
   * la latencia de salida, así que con auriculares Bluetooth también cuadra.
   */
  heardAt(performanceTime: number): number {
    const stamp = this.ctx.getOutputTimestamp?.();
    if (stamp?.performanceTime && stamp.contextTime) {
      return stamp.contextTime + (performanceTime - stamp.performanceTime) / 1000;
    }
    const latency = this.ctx.outputLatency || this.ctx.baseLatency || 0;
    return this.ctx.currentTime - latency + (performanceTime - performance.now()) / 1000;
  }
}
