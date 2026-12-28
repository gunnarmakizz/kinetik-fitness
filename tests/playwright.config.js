import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: '*.spec.js',
  fullyParallel: true,
  workers: 3,
  timeout: 40000,
  expect: { timeout: 8000 },
  reporter: 'list',
  use: { viewport: { width: 390, height: 844 }, actionTimeout: 8000, screenshot: 'only-on-failure' }
});
