// @ts-check
const { defineConfig, devices } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:4173';

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: {
    command: 'node scripts/check-paths.js && node tests/baseline-server.js',
    stdout: 'pipe',
    url: baseURL + '/index.html',
    reuseExistingServer: false,
  },
  use: {
    baseURL,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: devices['Desktop Chrome'] },
    { name: 'mobile-chromium', use: devices['Pixel 5'] },
    { name: 'mobile-webkit', use: devices['iPhone 12'] },
  ],
});
