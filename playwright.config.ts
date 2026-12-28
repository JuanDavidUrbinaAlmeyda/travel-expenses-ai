import { defineConfig, devices } from '@playwright/test';

const port = 4310;
// PW_CHANNEL=msedge (or chrome) uses an installed browser instead of downloading one.
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 30_000,
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure', ...(channel ? { channel } : {}) },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...(channel ? { channel } : {}) } },
  ],
  webServer: {
    command: 'npm run build && npx tsx api/src/main.ts',
    url: `http://127.0.0.1:${port}/api/state`,
    env: { PORT: String(port), DATA_DIR: 'memory', DATABASE_URL: '', LIVE_READING: 'false' },
  },
});
