/**
 * Genera la música con fal.ai. Solo para desarrollo.
 *
 *   npm run assets:music            coste, sin gastar nada
 *   npm run assets:music -- --yes   la genera si falta
 *
 * Guarda el original en assets/source/. El bucle del juego se recorta aparte
 * con cut-music.mjs, que no gasta. Misma clave y proxy que generate-sfx.mjs.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fal } from '@fal-ai/client';

const root = join(import.meta.dirname, '../..');
const spec = JSON.parse(readFileSync(join(import.meta.dirname, 'music.json'), 'utf8'));
const file = `assets/source/${spec.id}.mp3`;
if (existsSync(join(root, file))) {
  console.log(`${file} ya existe: no se regenera.`);
  process.exit(0);
}
console.log(`${spec.model}: 1 pieza de ${spec.seconds} s, ~${(Math.ceil(spec.seconds / 60) * spec.pricePerMinuteUSD).toFixed(2)} $ (se cobra por minutos enteros)`);
if (!process.argv.includes('--yes')) process.exit(0);
const credentials = process.env.FAL_KEY ?? (process.argv.includes('--proxy-auth') ? 'proxy:proxy' : null);
if (!credentials) {
  console.error('Falta FAL_KEY en el entorno.');
  process.exit(1);
}
fal.config({ credentials });
const { data, requestId } = await fal.subscribe(spec.model, {
  input: { prompt: spec.prompt, music_length_ms: spec.seconds * 1000, force_instrumental: true },
});
console.log(`Petición ${requestId}: ${data.audio.url}`);
const res = await fetch(data.audio.url);
if (!res.ok) throw new Error(`Descarga: HTTP ${res.status}`);
mkdirSync(join(root, 'assets/source'), { recursive: true });
writeFileSync(join(root, file), Buffer.from(await res.arrayBuffer()));
const manifestPath = join(root, 'assets/manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.push({ id: spec.id, file, model: spec.model, prompt: spec.prompt, seconds: spec.seconds, date: new Date().toISOString(), requestId });
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`✓ ${file}`);
