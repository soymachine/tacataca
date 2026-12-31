/**
 * Separa las pisadas de una grabación de assets/source/ en un archivo cada una.
 * No llama a fal.ai. Qué grabación y dónde empieza cada pisada: steps.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 44100;
const root = join(import.meta.dirname, '../..');
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const save = (path, data) => writeFileSync(join(root, path), JSON.stringify(data, null, 2) + '\n');
const format = ['-f', 'f32le', '-ac', '1', '-ar', String(RATE)];
const { source, starts, seconds, fadeSeconds, level } = read('scripts/assets/steps.json');

const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(root, `assets/source/${source}.wav`), ...format, '-']);
const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
mkdirSync(join(root, 'public/sfx'), { recursive: true });

const files = starts.map((start, n) => {
  const from = Math.round(start * RATE);
  const step = all.slice(from, from + Math.round(seconds * RATE));
  const fadeIn = RATE * 0.001;
  const fadeOut = fadeSeconds * RATE;
  // Mismo volumen medio para todas: la diferencia entre pisadas la pone el juego.
  const shaped = step.map((v, i) => v * Math.min(1, i / fadeIn) * Math.min(1, (step.length - i) / fadeOut) ** 1.5);
  const rms = Math.sqrt(shaped.reduce((sum, v) => sum + v * v, 0) / shaped.length);
  const peak = shaped.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  const k = Math.min(level / rms, 0.98 / peak);
  const file = `sfx/paso-${n + 1}.wav`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...format, '-i', '-', join(root, 'public', file)], { input: Buffer.from(shaped.map((v) => v * k).buffer) });
  return file;
});

const game = read('src/data/sfx.json');
game.paso = { ...game.paso, files };
save('src/data/sfx.json', game);
save('assets/manifest.json', read('assets/manifest.json').map(({ derived: _old, ...e }) =>
  e.id === source ? { ...e, derived: files.map((f) => `public/${f}`) } : e));
console.log(`✓ ${files.length} pisadas de ${source}`);
