import { Rng } from '../core/rng';

/** Efectos provisionales calculados al arrancar; se sustituyen desde src/data/sfx.json. */
type Render = (t: number, noise: number) => number;

const TAU = Math.PI * 2;
const decay = (t: number, rate: number): number => Math.exp(-t * rate);
const sine = (f: number, t: number): number => Math.sin(TAU * f * t);

function render(ctx: BaseAudioContext, seconds: number, fn: Render, seed = 1): AudioBuffer {
  const rng = new Rng(seed);
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const fade = 0.01 * ctx.sampleRate;
  for (let i = 0; i < data.length; i++) {
    const v = fn(i / ctx.sampleRate, rng.next() * 2 - 1);
    data[i] = Math.tanh(v) * Math.min(1, (data.length - i) / fade);
  }
  return buffer;
}

/** Ruido suavizado: cuanto menor `k`, más grave. */
function lowpass(): (x: number, k: number) => number {
  let y = 0;
  return (x, k) => (y += (x - y) * k);
}

function groan(ctx: BaseAudioContext, seconds: number, from: number, to: number, seed: number): AudioBuffer {
  let phase = 0;
  const f1 = resonator(ctx.sampleRate);
  const f2 = resonator(ctx.sampleRate);
  return render(ctx, seconds, (t, n) => {
    const u = t / seconds;
    const pitch = from + (to - from) * u + 7 * sine(6.5, t) + n * 3;
    phase = (phase + pitch / ctx.sampleRate) % 1;
    const throat = (1 - 2 * phase) * 0.6 + n * 0.12;
    const envelope = Math.min(1, t * 25) * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.85)) ** 0.7;
    const open = Math.sin(Math.PI * u);
    return (f1(throat, 380 + 320 * open, 90) + 0.6 * f2(throat, 950 + 250 * open, 120)) * envelope * 1.4;
  }, seed);
}

function resonator(rate: number): (x: number, freq: number, bandwidth: number) => number {
  let a = 0;
  let b = 0;
  return (x, freq, bandwidth) => {
    const r = Math.exp((-Math.PI * bandwidth) / rate);
    const y = x * (1 - r) * 4 + 2 * r * Math.cos((TAU * freq) / rate) * a - r * r * b;
    b = a;
    a = y;
    return y;
  };
}

export function synthBank(ctx: BaseAudioContext) {
  const lp = lowpass;
  const caida = lp();
  const agua = lp();
  const agua2 = lp();
  const paso = lp();
  const choque = lp();
  const charco = lp();
  return {
    golpe: render(ctx, 0.22, (t, n) =>
      1.2 * sine(95 + 90 * decay(t, 60), t) * decay(t, 26) + 0.5 * sine(1870, t) * decay(t, 45) + 0.3 * sine(2930, t) * decay(t, 60) + n * 0.6 * decay(t, 160)),
    crujido: render(ctx, 0.42, (t, n) => {
      let v = 0;
      for (const [at, f] of [[0, 900], [0.035, 1500], [0.06, 700], [0.13, 1900], [0.15, 1100], [0.24, 600]] as const) {
        const u = t - at;
        if (u >= 0) v += (n * 1.3 + sine(f, u)) * decay(u, 130);
      }
      return v;
    }, 5),
    caida: render(ctx, 0.7, (t, n) => 1.5 * sine(55 + 60 * decay(t, 20), t) * decay(t, 9) + 3 * caida(n, 0.08) * decay(t, 12)
      + (t > 0.2 ? 0.7 * sine(70, t) * decay(t - 0.2, 14) : 0)),
    cisterna: render(ctx, 3.2, (t, n) => {
      const flow = Math.min(1, t * 6) * decay(Math.max(0, t - 1.3), 1.6);
      const gurgle = 0.6 + 0.4 * sine(7 + 5 * t, t) * Math.min(1, t);
      return (4 * agua(n, 0.12) + 5 * agua2(n, 0.03)) * flow * gurgle + (t < 0.12 ? n * decay(t, 40) : 0);
    }, 7),
    quejido1: groan(ctx, 0.75, 150, 95, 11),
    quejido2: groan(ctx, 0.55, 120, 175, 12),
    quejido3: groan(ctx, 1.05, 170, 80, 13),
    paso: render(ctx, 0.13, (t, n) => 2.2 * paso(n, 0.16) * Math.sin(Math.PI * Math.min(1, t / 0.13)) ** 2, 21),
    choque: render(ctx, 0.35, (t, n) => sine(130, t) * decay(t, 20) + 2.5 * choque(n, 0.2) * decay(t, 25) + 0.35 * sine(1240, t) * decay(t, 14)),
    fallo: render(ctx, 0.28, (t) => 0.5 * Math.sign(sine(150 - 130 * t, t)) * decay(t, 11)),
    turbo: render(ctx, 0.6, (t) => {
      const note = [440, 554, 659, 880][Math.min(3, Math.floor(t / 0.08))] ?? 880;
      return (0.4 * Math.sign(sine(note, t)) + 0.4 * sine(note * 2, t)) * decay(Math.max(0, t - 0.24), 8) * 0.6;
    }),
    silbido: render(ctx, 0.2, (t, n) => (0.22 * sine(2100 + 1500 * t, t) + n * 0.03) * Math.sin(Math.PI * Math.min(1, t / 0.2))),
    tarea: render(ctx, 0.7, (t) => {
      const note = t < 0.12 ? 784 : 1175;
      return (0.5 * sine(note, t) + 0.2 * sine(note * 2, t)) * decay(t < 0.12 ? t : t - 0.12, 7);
    }),
    taponazo: render(ctx, 0.3, (t, n) => 1.1 * sine(180 + 420 * decay(t, 30), t) * decay(t, 22) + n * 0.5 * decay(t, 120)),
    castanuela: render(ctx, 0.22, (t, n) => {
      let v = 0;
      for (const at of [0, 0.06, 0.12]) if (t >= at) v += (sine(1500, t - at) * 0.6 + n * 0.5) * decay(t - at, 90);
      return v;
    }, 41),
    charco: render(ctx, 1.6, (t, n) => 3 * charco(n, 0.3) * (0.5 + 0.5 * sine(11, t)) * Math.sin((Math.PI * t) / 1.6) * 0.5, 31),
  };
}

export type SfxName = keyof ReturnType<typeof synthBank>;
