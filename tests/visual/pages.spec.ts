// One full-page screenshot per page of the built demo, one test per page so they run in parallel.
// The page list is every HTML file in demo/dist: a new page is picked up by itself, and fails until
// its baseline is accepted: `bun run build:demo && scripts/visual.sh --update-snapshots`. A page
// that is gone from the build fails too, until its baseline is deleted.
import { globSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { test as base, expect } from '@playwright/test';
import axe from 'axe-core';

import type { Page } from '@playwright/test';

// One browser page per worker instead of one per test: the demo's scripts and web fonts are then
// fetched and compiled once per worker, which is a third of the suite's CPU time. Every navigation
// starts with empty storage, and every test with the configured viewport, as in a page of its own.
const test = base.extend<{ page: Page }, { sharedPage: Page }>({
  sharedPage: [
    async ({ browser }, use, workerInfo) => {
      const context = await browser.newContext(workerInfo.project.use);
      await context.addInitScript(() => {
        if (window === window.top) {
          localStorage.clear();
          sessionStorage.clear();
        }
      });
      await use(await context.newPage());
      await context.close();
    },
    { scope: 'worker' },
  ],
  page: async ({ sharedPage, viewport }, use) => {
    if (viewport) await sharedPage.setViewportSize(viewport);
    await use(sharedPage);
  },
});

const DEMO = join(import.meta.dirname, '../../demo/dist');
const INDEXES = ['components', 'effects', 'utilities'];

// Routes are relative to the demo's base URL (playwright.config.ts): `components/buttons`, '' = home.
// 404.html is the one file that is no page: the app's shell, for addresses that do not exist.
const PAGES = globSync('**/*.html', { cwd: DEMO })
  .map((file) => file.replaceAll('\\', '/').replace(/(^|\/)index\.html$/, ''))
  .filter((route) => route !== '404.html')
  .sort();

const modulesOf = (index: string) => PAGES.filter((route) => route.startsWith(`${index}/`));
const isModule = (route: string) => INDEXES.some((index) => modulesOf(index).includes(route));

/** Opens a page and waits until the app has rendered it with its web fonts. */
async function open(page: Page, route: string) {
  await page.goto(`./${route}`);
  await expect(page.locator('h1').first()).toBeVisible();
  // What stands in for the lower half of the home page until its code is there
  await expect(page.locator('.site-home-rest')).toHaveCount(0);
  await page.evaluate(hideRelease);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Writes the same version and hash on every page: each release changes them in the footer and in
 * the snippets, and they say nothing about how a page looks. Runs in the page.
 */
function hideRelease() {
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    const same = text.data
      .replace(/(?<=cybercore-css@)\d+\.\d+\.\d+|^\d+\.\d+\.\d+$/g, '0.0.0')
      .replace(/(?<=sha384-)[\w+/=]{64}/g, 'A'.repeat(64));
    if (same !== text.data) text.data = same;
  }
}

/**
 * WCAG 2.2 A and AA as far as axe can decide it. Left out of what it is unsure about: text over
 * gradients and cut frames (those colour pairs are in tests/tint-contrast.test.ts), frames, and
 * symbols such as "<" that differ from their label.
 */
async function accessibilityFaults(page: Page) {
  await page.evaluate(axe.source);
  return page.evaluate(async () => {
    const { violations, incomplete } = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      iframes: false,
    });
    const undecidable = ['color-contrast', 'frame-tested', 'label-content-name-mismatch'];
    return [...violations, ...incomplete.filter(({ id }) => !undecidable.includes(id))].flatMap(
      ({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html.slice(0, 200)}`)
    );
  });
}

function snapshotName(route: string) {
  return `${route.replace(/\.html$/, '').replaceAll('/', '--') || 'home'}.png`;
}

test('every baseline still has its page in the build', () => {
  const baselines = globSync('*.png', { cwd: dirname(test.info().snapshotPath('home.png')) });
  const pages = new Set(PAGES.map(snapshotName));
  expect(baselines.length).toBeGreaterThan(0);
  expect(baselines.filter((file) => !pages.has(file)).sort()).toEqual([]);
});

for (const route of PAGES) {
  test(`page /${route}`, async ({ page }) => {
    await open(page, route);
    // A template on show is covered: it is a page with a picture of its own, and a loaded machine
    // photographs the frame before it is drawn.
    const template = page.locator('.site-template-frame');
    await expect(page).toHaveScreenshot(snapshotName(route), { fullPage: true, mask: [template] });
    if (/^templates\/[^/]+$/.test(route)) {
      const frame = template.first().locator('iframe');
      await expect(frame).toHaveAttribute('src', new RegExp(`/${route}/page\\.html$`));
      await expect(frame.contentFrame().locator('h1').first()).toBeVisible();
    }
    expect(await accessibilityFaults(page)).toEqual([]);

    if (isModule(route)) {
      // Docs data marks inline code with backticks; one that reaches the page was not parsed.
      const stray = await page
        .locator('table code')
        .evaluateAll((codes) =>
          codes.map((code) => code.textContent ?? '').filter((text) => text.includes('`'))
        );
      expect(stray, `unparsed backticks in tables on /${route}`).toEqual([]);
    }
  });
}

// A gallery tile has a fixed height and clips its preview: an example that does not fit is cut
// off mid-word. A module whose first example is too big gets a `thumbnail` in its docs data.
for (const width of [390, 1280]) {
  for (const route of ['', ...INDEXES]) {
    test(`gallery previews on /${route} fit their tiles at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page, route);
      // Measured once, not retried: wait for previews that render after the page does.
      await page.waitForLoadState('networkidle');
      if (route) await expect(page.locator('.site-tile__preview').first()).toBeVisible();
      const clipped = await page
        .locator('.site-tile__preview')
        .evaluateAll((previews) =>
          previews
            .filter((p) => p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight)
            .map((p) => p.closest('li')?.querySelector('.site-tile__title')?.textContent ?? '?')
        );
      expect(clipped, `clipped previews on /${route}`).toEqual([]);
    });
  }
}

for (const index of INDEXES) {
  test(`/${index} links to every ${index} page`, async ({ page }) => {
    await open(page, index);
    const base = new URL(page.url()).pathname.replace(new RegExp(`${index}/?$`), '');
    const paths = await page
      .locator(`main a[href*="/${index}/"]`)
      .evaluateAll((links) =>
        links.map((link) => new URL((link as HTMLAnchorElement).href).pathname)
      );
    const linked = [...new Set(paths.map((path) => path.replace(base, '').replace(/\/$/, '')))];
    expect(linked.length, `/${index} links to no ${index} pages`).toBeGreaterThan(0);
    expect(linked.sort()).toEqual(modulesOf(index));
  });
}
