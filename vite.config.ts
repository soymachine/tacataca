import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Rutas relativas: el mismo dist/ sirve en itch.io, Cloudflare Pages y GitHub Pages.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 5500 },
  test: { include: ['tests/{core,sim}/**/*.test.ts'] },
});
