import { fileURLToPath } from 'node:url';
import { workspaceRoot } from '@nx/devkit';
import { nxE2EPreset } from '@nx/playwright/preset';
import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4301';

export default defineConfig({
  ...nxE2EPreset(fileURLToPath(import.meta.url), { testDir: './src' }),
  retries: 0,
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm exec -- nx serve notes --host=127.0.0.1 --port=4301',
    cwd: workspaceRoot,
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
});
