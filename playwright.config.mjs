// Browser tests for docs pages that react (e2e/). They run against the built site: `npx astro build` first.
// The Orrery has its own tests in orrery/e2e.
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4392);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: { command: `npx serve dist -l tcp://127.0.0.1:${PORT}`, url: `http://localhost:${PORT}/temporals/concepts/`, reuseExistingServer: !process.env.CI },
});
