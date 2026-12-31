/**
 * Genera modelos 3D con esqueleto en fal.ai. Solo para desarrollo.
 *
 *   node scripts/assets/generate-model.mjs          lista y coste, sin gastar
 *   node scripts/assets/generate-model.mjs --yes    genera lo que falte
 *
 * Misma clave y proxy que generate-sfx.mjs. Deja los originales en assets/source/;
 * al juego va una versión aligerada. Modelo y esqueleto se guardan por separado:
 * si falla el segundo no se vuelve a pagar el primero.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fal } from '@fal-ai/client';

const root = join(import.meta.dirname, '../..');
const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const { model, rigModel, pricePerModelUSD, pricePerRigUSD, items } = json('scripts/assets/models.json');
const meshOf = (item) => `assets/source/${item.id}.glb`;
const rigOf = (item) => `assets/source/${item.id}-esqueleto.glb`;
const missing = (path) => !existsSync(join(root, path));

const meshes = items.filter((item) => missing(meshOf(item)));
const rigs = items.filter((item) => missing(rigOf(item)));
const cost = meshes.length * pricePerModelUSD + rigs.length * pricePerRigUSD;
console.log(`${meshes.length} modelos y ${rigs.length} esqueletos por generar, ~${cost.toFixed(2)} $`);
if (cost === 0 || !process.argv.includes('--yes')) process.exit(0);

const credentials = process.env.FAL_KEY ?? (process.argv.includes('--proxy-auth') ? 'proxy:proxy' : null);
if (!credentials) {
  console.error('Falta FAL_KEY en el entorno.');
  process.exit(1);
}
fal.config({ credentials });

async function run(endpoint, input, pick, file, entry) {
  const { data, requestId } = await fal.subscribe(endpoint, { input, onEnqueue: (id) => console.log(`Petición ${id} (${endpoint})`) });
  const { url } = pick(data);
  console.log(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Descarga de ${file}: HTTP ${res.status}`);
  writeFileSync(join(root, file), Buffer.from(await res.arrayBuffer()));
  const id = file.split('/').pop().replace('.glb', '-3d');
  const manifest = json('assets/manifest.json').filter((e) => e.id !== id);
  manifest.push({ id, file, model: endpoint, ...entry, date: new Date().toISOString(), requestId, url });
  writeFileSync(join(root, 'assets/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`✓ ${file}`);
}

for (const item of items) {
  if (missing(meshOf(item))) {
    const options = { model_type: 'standard', topology: 'triangle', target_polycount: item.polycount, should_remesh: true, should_texture: true, pose_mode: 'a-pose' };
    const image_url = `data:image/png;base64,${readFileSync(join(root, item.image)).toString('base64')}`;
    await run(model, { image_url, ...options }, (d) => d.model_glb, meshOf(item), { references: [item.image], options });
  }
  if (missing(rigOf(item))) {
    const source = json('assets/manifest.json').find((e) => e.file === meshOf(item));
    const options = { height_meters: item.heightMeters, include_fingers: item.fingers, skeleton_template: 'mixamo' };
    await run(rigModel, { model_url: source.url, ...options }, (d) => d.rigged_character_glb, rigOf(item), { references: [meshOf(item)], options });
  }
}
