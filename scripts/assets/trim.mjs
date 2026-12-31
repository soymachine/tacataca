import { execFileSync } from 'node:child_process';

const RATE = 44100;
/** Umbral relativo al pico: por debajo se considera silencio. `trimAt` lo cambia por efecto. */
const THRESHOLD = 0.05;
/** Muestras que se conservan antes del ataque, para no cortar el transitorio. */
const PREROLL = Math.round(RATE * 0.001);

/** Primera muestra audible de un PCM float mono. */
export function onset(samples, threshold = THRESHOLD) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) throw new Error('El sonido está vacío');
  const first = samples.findIndex((v) => Math.abs(v) >= peak * threshold);
  return Math.max(0, first - PREROLL);
}

/**
 * Pasa a mono, quita el silencio inicial y normaliza. Necesita ffmpeg. El golpe
 * se guarda en WAV porque el MP3 añade por sí mismo unos ms de silencio.
 */
export function process(input, output, trim, trimAt) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', input, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const start = trim ? onset(all, trimAt) : 0;
  const cut = all.slice(start);
  const peak = cut.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  for (let i = 0; i < cut.length; i++) cut[i] = (cut[i] / peak) * 0.9;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', '-', ...(output.endsWith('.mp3') ? ['-b:a', '128k'] : []), output], {
    input: Buffer.from(cut.buffer),
  });
  return { trimmedMs: Math.round((start / RATE) * 1000) };
}
