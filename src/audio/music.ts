import score from '../data/music.json';
import type { BeatClock } from './clock';

const LOOKAHEAD = 0.15;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/**
 * Pasodoble provisional sintetizado. El bajo cae en cada pulso y el acorde a
 * contratiempo, para que se oiga claramente cuándo golpear.
 */
export class Music {
  private nextHalf = 0;
  /** Más percusión y volumen en modo tacataca. */
  turbo = false;
  private readonly noise: AudioBuffer;

  constructor(
    private readonly ctx: AudioContext,
    private readonly clock: BeatClock,
    private readonly out: AudioNode,
    noise: AudioBuffer,
  ) {
    this.noise = noise;
    window.setInterval(() => this.schedule(), 30);
  }

  private schedule(): void {
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.nextHalf = Math.max(this.nextHalf, Math.ceil(this.clock.beatAt(now) * 2));
    while (this.clock.timeOf(this.nextHalf / 2) < now + LOOKAHEAD) {
      this.playHalf(this.nextHalf, this.clock.timeOf(this.nextHalf / 2));
      this.nextHalf++;
    }
  }

  private playHalf(half: number, at: number): void {
    const spb = this.clock.secondsPerBeat;
    const total = score.chords.length * score.beatsPerChord;
    const position = (((half / 2) % total) + total) % total;
    const chord = score.chords[Math.floor(position / score.beatsPerChord)];
    if (!chord) return;
    if (half % 2 === 0) {
      const bass = chord.bass[Math.floor(position) % 2] ?? 45;
      this.note('triangle', hz(bass), at, spb * 0.45, 0.5, 900);
      this.hit(at, 0.05, 0.16, 180);
    } else {
      for (const n of chord.notes) this.note('sawtooth', hz(n), at, spb * 0.18, 0.05, 1500);
      this.hit(at, 0.04, 0.05, 3000);
    }
    if (this.turbo) for (const q of [0, 0.25]) this.hit(at + q * spb, 0.05, 0.12, 2200);
    for (const [beat, midi, beats] of score.melody as [number, number, number][]) {
      if (beat >= position && beat < position + 0.5) {
        this.note('sawtooth', hz(midi + (this.turbo ? 12 : 0)), at + (beat - position) * spb, beats * spb * 0.85, 0.07, 2100);
      }
    }
  }

  private note(type: OscillatorType, freq: number, at: number, length: number, gain: number, cutoff: number): void {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    filter.frequency.value = cutoff;
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(gain, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.001, at + length + 0.05);
    osc.connect(filter).connect(amp).connect(this.out);
    osc.start(at);
    osc.stop(at + length + 0.08);
  }

  private hit(at: number, length: number, gain: number, freq: number): void {
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();
    src.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.001, at + length);
    src.connect(filter).connect(amp).connect(this.out);
    src.start(at, 0, length + 0.02);
  }
}
