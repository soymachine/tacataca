/**
 * Recorta de assets/source/ un bucle de pulsos enteros y lo deja en
 * public/music/. No llama a fal.ai. Sale en FLAC porque el MP3 añade silencio
 * y descuadraría el ritmo. Los puntos de corte están en music.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 44100;
const CHANNELS = 2;
const FADE = Math.round(RATE * 0.015);
const root = join(import.meta.dirname, '../..');
const { id, bpm, cut } = JSON.parse(readFileSync(join(import.meta.dirname, 'music.json'), 'utf8'));
const format = ['-f', 'f32le', '-ac', String(CHANNELS), '-ar', String(RATE)];

const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(root, `assets/source/${id}.mp3`), ...format, '-'], { maxBuffer: 1 << 28 });
const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const start = Math.round((cut.firstBeatSeconds + (cut.startBeat * 60) / bpm) * RATE);
const length = Math.round(((cut.beats * 60) / bpm) * RATE);
if (start < FADE || (start + length) * CHANNELS > all.length) throw new Error('El corte se sale de la pieza');

const out = all.slice(start * CHANNELS, (start + length) * CHANNELS);
// El final se funde con lo que sonaba justo antes del inicio: así la vuelta no se nota.
for (let i = 0; i < FADE; i++) {
  const u = (i + 1) / FADE;
  for (let c = 0; c < CHANNELS; c++) {
    const at = (length - FADE + i) * CHANNELS + c;
    out[at] = out[at] * (1 - u) + all[(start - FADE + i) * CHANNELS + c] * u;
  }
}
mkdirSync(join(root, 'public/music'), { recursive: true });
const file = `music/${id}.flac`;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...format, '-i', '-', '-sample_fmt', 's16', join(root, 'public', file)], { input: Buffer.from(out.buffer) });
const trackPath = join(root, 'src/data/track.json');
let gain = 1.5;
try {
  gain = JSON.parse(readFileSync(trackPath, 'utf8')).gain;
} catch {
  // Primera vez: volumen de partida.
}
writeFileSync(trackPath, JSON.stringify({ file, bpm, startBeat: cut.startBeat, beats: cut.beats, gain }, null, 2) + '\n');
console.log(`✓ public/${file}: ${cut.beats} pulsos, ${(length / RATE).toFixed(3)} s`);
