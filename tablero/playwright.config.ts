import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const chromium = '/opt/pw-browsers/chromium';
export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: 'http://localhost:4183/tablero/',
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    launchOptions: existsSync(chromium) ? { executablePath: chromium } : {},
  },
  projects: [
    { name: 'ordenador', use: { viewport: { width: 1360, height: 800 } } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4183 --strictPort --base /tablero/',
    url: 'http://localhost:4183/tablero/',
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 2000 },
  },
});
