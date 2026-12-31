import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { type Plugin, defineConfig } from 'vite';

/** En el marco aislado de claude.ai, un script normal no depende de permisos entre orígenes como un módulo. */
const scriptNormal: Plugin = {
  name: 'script-normal',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace('type="module" crossorigin', 'defer').replaceAll(' crossorigin', '') },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), scriptNormal],
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Las letras van dentro del CSS: la página del tablero no puede pedirlas fuera.
  build: { target: 'es2022', assetsInlineLimit: 100_000, modulePreload: false, rolldownOptions: { output: { format: 'iife' } } },
});
