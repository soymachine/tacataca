/**
 * Saca varios pasos de zapatilla a partir de uno solo. No llama a fal.ai.
 *
 * Del original (assets/source/paso.wav) se queda la envolvente, es decir, cómo
 * arrastra y apoya, y la parte grave. El timbre metálico se sustituye por ruido
 * suave, como fieltro sobre baldosa. Cada versión cambia duración, reparto entre
 * roce y apoyo, tono y textura. Con la misma semilla sale siempre lo mismo.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 44100;
const root = join(import.meta.dirname, '../..');
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const save = (path, data) => writeFileSync(join(root, path), JSON.stringify(data, null, 2) + '\n');
const { count, seed, seconds, scuffHz, scuffLowCutHz, thudHz, thudMix, scuffLevel } = read('scripts/assets/steps.json');

let state = seed;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = ([min, max]) => min + (max - min) * random();

/** Filtro de segundo orden sin resonancia (Q = 0,707): no puede pitar. */
function filter(x, type, freq) {
  const w = (2 * Math.PI * freq) / RATE;
  const alpha = Math.sin(w) / Math.SQRT2;
  const c = Math.cos(w);
  const k = type === 'low' ? (1 - c) / 2 : (1 + c) / 2;
  const [b0, b1, b2] = [k, type === 'low' ? 2 * k : -2 * k, k];
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - alpha) * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, x[i], y1, v];
    y[i] = v;
  }
  return y;
}

const peakOf = (x) => x.reduce((p, v) => Math.max(p, Math.abs(v)), 1e-9);
const scale = (x, to) => {
  const k = to / peakOf(x);
  return x.map((v) => v * k);
};
const sample = (x, at) => {
  const i = Math.floor(at);
  return i + 1 < x.length ? x[i] + (x[i + 1] - x[i]) * (at - i) : 0;
};

const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(root, 'assets/source/paso.wav'), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
const source = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const envelope = scale(filter(source.map(Math.abs), 'low', 28).map((v) => Math.max(0, v)), 1);
const body = scale(filter(filter(source, 'low', 320), 'high', 110), 1);

const files = [];
for (let n = 1; n <= count; n++) {
  const length = Math.round(between(seconds) * RATE);
  const stretch = source.length / length;
  // Curva de tiempo: unas veces arrastra más y otras apoya antes.
  const bend = between([0.75, 1.3]);
  const at = (i) => (i / length) ** bend * length * stretch;

  let noise = Float32Array.from({ length }, () => random() * 2 - 1);
  const top = between(scuffHz);
  for (const [type, hz] of [['low', top], ['high', between(scuffLowCutHz)]]) noise = filter(noise, type, hz);
  // Fieltro irregular: el roce no es continuo.
  const grain = scale(filter(Float32Array.from({ length }, () => random()), 'low', between([25, 60])), 1);
  const scuff = scale(noise.map((v, i) => v * sample(envelope, at(i)) * (0.35 + 0.65 * grain[i])), 1);
  const pitch = between([0.85, 1.15]);
  const thud = scale(filter(Float32Array.from({ length }, (_, i) => sample(body, at(i) * pitch)), 'low', between(thudHz)), 1);

  const mix = between(thudMix);
  const fadeIn = RATE * 0.004;
  const fadeOut = RATE * 0.03;
  const out = scuff.map((v, i) => (v * (1 - mix) + thud[i] * mix) * Math.min(1, i / fadeIn, (length - i) / fadeOut));
  const file = `sfx/paso-${n}.wav`;
  // Volúmenes parecidos por energía, no por pico; con algo de diferencia entre pasos.
  const rms = Math.sqrt(out.reduce((sum, v) => sum + v * v, 0) / length);
  const k = Math.min((scuffLevel * between([0.85, 1.1])) / rms, 0.95 / peakOf(out));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', '-', join(root, 'public', file)], {
    input: Buffer.from(out.map((v) => v * k).buffer),
  });
  files.push(file);
}

const game = read('src/data/sfx.json');
for (const old of game.paso.files ?? []) if (!files.includes(old)) rmSync(join(root, 'public', old), { force: true });
const { file: _single, ...rest } = game.paso;
game.paso = { ...rest, files };
save('src/data/sfx.json', game);
save('assets/manifest.json', read('assets/manifest.json').map((e) =>
  e.id === 'paso' ? { ...e, file: 'assets/source/paso.wav', derived: files.map((f) => `public/${f}`) } : e));
console.log(`✓ ${files.length} pasos a partir de assets/source/paso.wav`);
