import sfxFiles from '../data/sfx.json';
import { Rng } from '../core/rng';
import { BeatClock } from './clock';
import track from '../data/track.json';
import { Music } from './music';
import { synthBank, type SfxName } from './synth';

interface SfxEntry {
  file?: string;
  /** Varias versiones del mismo sonido: se alternan sin repetir la anterior. */
  files?: string[];
  gain?: number;
  /** Variación al azar en cada uso: 0.1 = ±10 %. */
  rateSpread?: number;
  gainSpread?: number;
}

const entries = sfxFiles as Partial<Record<SfxName, SfxEntry>>;

export class GameAudio {
  readonly clock: BeatClock;
  readonly music: Music;
  private readonly bank: Map<SfxName, AudioBuffer[]>;
  private readonly lastVersion = new Map<SfxName, AudioBuffer>();
  /** Solo para que los sonidos varíen; no toca el azar de la partida. */
  private readonly rng = new Rng(17);
  private readonly sfxOut: GainNode;

  private constructor(
    private readonly ctx: AudioContext,
    bpm: number,
  ) {
    this.bank = new Map(Object.entries(synthBank(ctx)).map(([name, buffer]) => [name as SfxName, [buffer]]));
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
    this.sfxOut = ctx.createGain();
    this.sfxOut.gain.value = 0.8;
    this.sfxOut.connect(master);
    const musicOut = ctx.createGain();
    musicOut.gain.value = 0.45;
    musicOut.connect(master);

    const noise = ctx.createBuffer(1, ctx.sampleRate / 5, ctx.sampleRate);
    const rng = new Rng(99);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rng.next() * 2 - 1;

    this.clock = new BeatClock(ctx, bpm);
    this.music = new Music(ctx, this.clock, musicOut, noise);
  }

  /** Hay que llamarlo desde una pulsación: el navegador no deja sonar antes. */
  static start(bpm: number): GameAudio {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const audio = new GameAudio(ctx, bpm);
    audio.wake();
    void audio.loadFiles();
    void audio.loadTrack();
    document.addEventListener('visibilitychange', () => void (document.hidden ? ctx.suspend() : ctx.resume()));
    return audio;
  }

  /** Reintenta en cada tecla por si el navegador no aceptó la primera. */
  wake(): void {
    if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume();
  }

  get blocked(): boolean {
    return this.ctx.state !== 'running';
  }

  play(name: SfxName, { gain = 1, rate = 1, delay = 0 } = {}): void {
    // Con el audio parado se acumularían y sonarían todos de golpe al volver.
    if (this.blocked) return;
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    const entry = entries[name];
    src.buffer = this.pickVersion(name);
    src.playbackRate.value = rate * this.around(entry?.rateSpread);
    amp.gain.value = gain * (entry?.gain ?? 1) * this.around(entry?.gainSpread);
    src.connect(amp).connect(this.sfxOut);
    src.start(delay > 0 ? this.ctx.currentTime + delay : 0);
  }

  private pickVersion(name: SfxName): AudioBuffer | null {
    const versions = this.bank.get(name) ?? [];
    const last = this.lastVersion.get(name);
    const fresh = versions.length > 1 ? versions.filter((v) => v !== last) : versions;
    if (fresh.length === 0) return null;
    const picked = this.rng.pick(fresh);
    this.lastVersion.set(name, picked);
    return picked;
  }

  private around(spread = 0): number {
    return 1 + (this.rng.next() * 2 - 1) * spread;
  }

  private async loadTrack(): Promise<void> {
    try {
      this.music.useTrack(await this.fetchAudio(track.file));
    } catch (error) {
      console.warn('Música no disponible, se usa la sintetizada', error);
      this.music.useSynth();
    }
  }

  private async fetchAudio(file: string): Promise<AudioBuffer> {
    const res = await fetch(import.meta.env.BASE_URL + file);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  /** Los archivos generados sustituyen a los provisionales; si uno falla, queda el provisional. */
  private async loadFiles(): Promise<void> {
    for (const [name, entry] of Object.entries(entries)) {
      const files = entry.files ?? (entry.file ? [entry.file] : []);
      if (files.length === 0) continue;
      try {
        this.bank.set(name as SfxName, await Promise.all(files.map((file) => this.fetchAudio(file))));
      } catch (error) {
        console.warn(`Sonido "${name}" no disponible, se usa el provisional`, error);
      }
    }
  }
}
