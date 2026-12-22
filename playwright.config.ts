// Visual regression of the demo site (built from the real framework CSS).
//
// Baselines are rendered in the official Playwright image so CI and every machine get the same
// pixels: always run through scripts/visual.sh, never a bare `playwright test` on the host.
//
//   bun run build && scripts/visual.sh                      compare against the baselines
//   bun run build && scripts/visual.sh --update-snapshots   accept the new rendering
import { defineConfig, devices } from '@playwright/test';

const PORT = 4319;
const RUN = process.env['VISUAL_RUN'] ?? 'all';

export default defineConfig({
  testDir: './tests/visual',
  // The two halves can run at the same time: each keeps its own results.
  outputDir: `test-results/${RUN}`,
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  workers: '100%', // the pages are CPU-bound; the default is half the cores
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: process.env['CI']
    ? [['github'], ['html', { open: 'never', outputFolder: `playwright-report/${RUN}` }]]
    : 'list',
  updateSnapshots: 'none',
  use: {
    baseURL: `http://localhost:${PORT}/cybercore-css/`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    // Console, network and actions. The diff images show the page; tracing screenshots and DOM
    // snapshots as well costs a fifth of the suite's CPU time.
    trace: { mode: 'retain-on-failure', screenshots: false, snapshots: false },
  },
  projects: [
    {
      // The screenshots, and every new spec file: scripts/visual.sh runs this project as one half
      // and the two below as the other, so no file is in neither.
      name: 'pages',
      testIgnore: 'behaviour.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'behaviour',
      testMatch: 'behaviour.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      // Safari's engine loads frames, scrolls and focuses in its own order. No screenshots here.
      name: 'webkit',
      testMatch: 'behaviour.spec.ts',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `node_modules/.bin/vite preview --config demo/vite.config.ts --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/cybercore-css/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  timeout: 60_000,
  expect: {
    timeout: 30_000,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      // Runs in the pinned image differ by up to 270 pixels, on a few pages. A ratio would not do:
      // 0.1% of a tall page is a whole sentence, and --update-snapshots leaves a baseline alone
      // that is within it.
      threshold: 0.01,
      maxDiffPixels: 600,
    },
  },
});
