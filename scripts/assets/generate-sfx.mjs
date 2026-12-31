/**
 * Genera los efectos de sonido con fal.ai. Solo para desarrollo.
 *
 *   npm run assets:sfx            lista y coste, sin gastar nada
 *   npm run assets:sfx -- --yes   genera lo que falte (borra un archivo de public/sfx para repetirlo)
 *
 * Tras un proxy HTTP hace falta NODE_USE_ENV_PROXY=1.
 *
 * La clave sale de FAL_KEY. En un entorno cuyo proxy ya autentica fal.ai se
 * puede usar --proxy-auth, que envía una clave de relleno.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fal } from '@fal-ai/client';
import { process as processAudio } from './trim.mjs';

const root = join(import.meta.dirname, '../..');
const paths = {
  manifest: join(root, 'assets/manifest.json'),
  game: join(root, 'src/data/sfx.json'),
  out: join(root, 'public/sfx'),
};
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');

const { model, pricePerSecondUSD, items } = json(join(import.meta.dirname, 'sfx.json'));
/** Los de `source` no van al juego: son materia prima para sacar variaciones (vary-steps.mjs). */
const fileOf = (item) => (item.source ? `assets/source/${item.id}.${item.format}` : `public/sfx/${item.id}.${item.format}`);
const pending = items.filter((item) => !existsSync(join(root, fileOf(item))));
const seconds = pending.reduce((sum, item) => sum + item.seconds, 0);

console.log(`${model}: ${pending.length} de ${items.length} por generar, ${seconds.toFixed(1)} s, ~${(seconds * pricePerSecondUSD).toFixed(3)} $`);
for (const item of pending) console.log(`  ${item.id.padEnd(10)} ${item.seconds} s  ${item.prompt}`);

if (pending.length === 0 || !process.argv.includes('--yes')) {
  if (pending.length) console.log('\nNo se ha generado nada. Añade -- --yes con el coste aprobado.');
  process.exit(0);
}
const credentials = process.env.FAL_KEY ?? (process.argv.includes('--proxy-auth') ? 'proxy:proxy' : null);
if (!credentials) {
  console.error('\nFalta FAL_KEY en el entorno. El juego sigue con los sonidos provisionales.');
  process.exit(1);
}
fal.config({ credentials });
mkdirSync(paths.out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'tacataca-'));

try {
  for (const item of pending) {
    const { data, requestId } = await fal.subscribe(model, {
      input: { text: item.prompt, duration_seconds: item.seconds, prompt_influence: 0.5 },
    });
    const res = await fetch(data.audio.url);
    if (!res.ok) throw new Error(`Descarga de ${item.id}: HTTP ${res.status}`);
    const raw = join(tmp, `${item.id}.src`);
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    const { trimmedMs } = processAudio(raw, join(root, fileOf(item)), item.trim, item.trimAt);

    // Se apunta uno a uno: si algo falla a mitad, lo ya pagado queda registrado.
    save(paths.manifest, [
      ...json(paths.manifest).filter((entry) => entry.id !== item.id),
      { id: item.id, file: fileOf(item), model, prompt: item.prompt, seconds: item.seconds, date: new Date().toISOString(), requestId, trimmedMs },
    ]);
    if (!item.source) {
      const game = json(paths.game);
      game[item.id] = { ...game[item.id], file: fileOf(item).replace('public/', '') };
      save(paths.game, game);
    }
    console.log(`✓ ${item.id} (recortados ${trimmedMs} ms)`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
