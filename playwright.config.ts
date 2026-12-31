import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// En la nube hay un Chromium ya instalado; en local se usa el de Playwright.
const systemChromium = '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 2,
  fullyParallel: true,
  use: {
    // Bajo una subcarpeta, como en GitHub Pages: así se cazan las rutas absolutas.
    baseURL: 'http://localhost:4173/tacataca/',
    // Pequeña: sin tarjeta gráfica, los fotogramas largos se comen el margen del ritmo.
    viewport: { width: 640, height: 360 },
    launchOptions: {
      ...(existsSync(systemChromium) ? { executablePath: systemChromium } : {}),
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: { command: 'node node_modules/vite/bin/vite.js preview --port 4173 --strictPort --base /tacataca/', url: 'http://localhost:4173/tacataca/', reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 2000 } },
});
