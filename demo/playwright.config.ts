import { defineConfig } from '@playwright/test';
import path from 'node:path';

const out = process.env.DEMO_EVIDENCE_DIR ?? path.resolve(__dirname, 'evidence', 'playwright');

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 15000 },
  outputDir: path.join(out, 'browser-artifacts'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(out, 'demo-results.json') }],
  ],
  use: {
    channel: 'chromium',
    launchOptions: { executablePath: process.env.DEMO_CHROMIUM_EXECUTABLE },
    baseURL: 'http://127.0.0.1:3105',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
});
