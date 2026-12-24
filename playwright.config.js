import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4173', locale: 'es-ES' },
  projects: [
    { name: 'móvil', use: { ...devices['Pixel 7'] } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: { command: 'node tests/servidor.js 4173', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
