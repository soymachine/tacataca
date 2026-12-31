/**
 * Genera las imágenes de estilo con fal.ai. Solo para desarrollo.
 *
 *   npm run assets:images            lista y coste, sin gastar nada
 *   npm run assets:images -- --yes   genera lo que falte en assets/style/
 *
 * Misma clave y proxy que generate-sfx.mjs. No entran en el juego.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fal } from '@fal-ai/client';

const root = join(import.meta.dirname, '../..');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { model, pricePerImageUSD, resolution, items } = json(join(import.meta.dirname, 'images.json'));
const fileOf = (item) => `assets/style/${item.id}.png`;
const pending = items.filter((item) => !existsSync(join(root, fileOf(item))));

console.log(`${model}: ${pending.length} de ${items.length} por generar, ~${(pending.length * pricePerImageUSD).toFixed(2)} $`);
for (const item of pending) console.log(`  ${item.id}`);
if (pending.length === 0 || !process.argv.includes('--yes')) process.exit(0);

const credentials = process.env.FAL_KEY ?? (process.argv.includes('--proxy-auth') ? 'proxy:proxy' : null);
if (!credentials) {
  console.error('Falta FAL_KEY en el entorno.');
  process.exit(1);
}
fal.config({ credentials });
mkdirSync(join(root, 'assets/style'), { recursive: true });

for (const item of pending) {
  const { data, requestId } = await fal.subscribe(model, {
    input: {
      prompt: item.prompt,
      image_urls: item.references.map((path) => `data:image/${path.endsWith(".png") ? "png" : "jpeg"};base64,${readFileSync(join(root, path)).toString('base64')}`),
      num_images: 1,
      aspect_ratio: item.aspectRatio,
      resolution,
      output_format: 'png',
    },
  });
  const url = data.images[0].url;
  console.log(`Petición ${requestId}: ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Descarga de ${item.id}: HTTP ${res.status}`);
  writeFileSync(join(root, fileOf(item)), Buffer.from(await res.arrayBuffer()));
  const manifest = json(join(root, 'assets/manifest.json')).filter((entry) => entry.id !== item.id);
  manifest.push({ id: item.id, file: fileOf(item), model, prompt: item.prompt, references: item.references, date: new Date().toISOString(), requestId });
  writeFileSync(join(root, 'assets/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`✓ ${fileOf(item)}`);
}
