import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

/** Fase del plan + número de cambios en git: sube sola con cada publicación. */
function version(): string {
  const PHASE = 2;
  try {
    const git = (args: string): string => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
    return `0.${PHASE}.${git('rev-list --count HEAD')} (${git('rev-parse --short=7 HEAD')})`;
  } catch {
    return `0.${PHASE}`;
  }
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version()) },
  // Rutas relativas: el mismo dist/ sirve en itch.io, Cloudflare Pages y GitHub Pages.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 5500 },
  test: { include: ['tests/{core,sim}/**/*.test.ts'] },
});
