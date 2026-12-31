/**
 * Aligera un GLB para el juego: reduce la textura y copia el resto tal cual.
 * No llama a fal.ai. Uso: node scripts/assets/slim-model.mjs <origen> <destino> [lado]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [source, target, size = '2048'] = process.argv.slice(2);
const glb = readFileSync(source);
const jsonLength = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString());
const bin = glb.subarray(28 + jsonLength);
const images = new Set(gltf.images.map((image) => image.bufferView));

const chunks = [];
let offset = 0;
gltf.bufferViews.forEach((view, i) => {
  let data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  if (images.has(i)) {
    data = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-vf', `scale=${size}:${size}:flags=lanczos`, '-pix_fmt', 'yuvj444p', '-q:v', '5', '-f', 'mjpeg', '-'], { input: data, maxBuffer: 1 << 26 });
  }
  Object.assign(view, { byteOffset: offset, byteLength: data.length });
  const padded = Buffer.alloc(Math.ceil(data.length / 4) * 4);
  data.copy(padded);
  chunks.push(padded);
  offset += padded.length;
});
for (const image of gltf.images) image.mimeType = 'image/jpeg';
gltf.buffers = [{ byteLength: offset }];

const text = Buffer.from(JSON.stringify(gltf));
const json = Buffer.alloc(Math.ceil(text.length / 4) * 4, 0x20);
text.copy(json);
const chunk = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32LE(data.length, 0);
  head.writeUInt32LE(type, 4);
  return Buffer.concat([head, data]);
};
const body = Buffer.concat([chunk(0x4e4f534a, json), chunk(0x004e4942, Buffer.concat(chunks))]);
const header = Buffer.from('glTF\x02\0\0\0\0\0\0\0', 'latin1');
header.writeUInt32LE(12 + body.length, 8);
writeFileSync(target, Buffer.concat([header, body]));
console.log(`✓ ${target}: ${(glb.length / 1e6).toFixed(1)} → ${((12 + body.length) / 1e6).toFixed(1)} MB`);
