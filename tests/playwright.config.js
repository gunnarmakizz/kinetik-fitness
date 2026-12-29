import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: '*.spec.js',
  fullyParallel: true,
  workers: 3,
  // The local test database can stop answering for 6 to 7 seconds when the computer is busy
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { viewport: { width: 390, height: 844 }, actionTimeout: 8000, screenshot: 'only-on-failure' }
});
