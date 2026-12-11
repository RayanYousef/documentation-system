// End-to-end tests against the docs server (services/server): the site built with platform.server.config.js,
// sign-in with an email and a password, saves through the server, and the rebuild that follows. The server
// writes this repository's site/docs without a commit; the tests put the files back afterwards.
// Needs the server built first: npm run build -w @platform/contracts -w @platform/kernel -w @platform/theme -w @platform/content -w @platform/server
import { defineConfig, devices } from '@playwright/test';

const PORT = 3220;

export default defineConfig({
  testDir: './e2e-server',
  workers: 1,
  timeout: 600_000,
  expect: { timeout: 30_000 },
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 900 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'node e2e-server/start-server.mjs',
    // The site answers 404 until the first build is done; Playwright waits for a 2xx.
    url: `http://127.0.0.1:${PORT}/`,
    env: { E2E_SERVER_PORT: String(PORT) },
    timeout: 900_000,
    reuseExistingServer: false,
    stdout: 'pipe',
  },
});
