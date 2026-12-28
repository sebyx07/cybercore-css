// The documentation site's own frame, on real layout: sidebar, inline code, loading.
// What its pages do is in behaviour.spec.ts, how they look in pages.spec.ts.
import { expect, test } from '@playwright/test';

test('the sidebar shows the page the reader is on, however far down the list', async ({ page }) => {
  await page.goto('./components/chat/');
  const sidebar = page.getByRole('navigation', { name: 'Documentation' });
  await expect(sidebar.getByRole('link', { name: 'Chat', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.getByRole('link', { name: 'Templates' }).first().click();
  await page.goBack();
  await expect(sidebar.getByRole('link', { name: 'Chat', exact: true })).toBeInViewport();
});

// A line can end at any hyphen: `cyber-` | `gauge--half`.
for (const width of [1280, 390]) {
  test(`a class name in a sentence stays in one piece at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./components/gauge/');
    await expect(page.locator('.site-example__text code').first()).toBeVisible();
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll('.site-page :is(p, li) > code')]
        .filter((chip) => !/\s/.test(chip.textContent) && chip.getClientRects().length > 1)
        .map((chip) => chip.textContent)
    );
    expect(broken).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0);
  });
}

// "Good" ends at a layout shift of 0.1. Each page was above it: the footer stood in the place of a
// page whose code had not arrived yet, and the pictures of the templates had no height at first.
for (const [route, chunk, title] of [
  ['components/buttons/', 'ModulePage', 'Buttons'],
  ['templates/', 'Templates', 'Templates'],
] as const) {
  test(`${route} keeps its place on a phone while it loads`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.route(new RegExp(`/assets/${chunk}-`), async (request) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await request.continue();
    });
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) shifts.push((entry as unknown as Shift).value);
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`./${route}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.waitForLoadState('load');
    const moved = await page.evaluate(() =>
      (window as unknown as { shifts: number[] }).shifts.reduce((sum, value) => sum + value, 0)
    );
    expect(moved).toBeLessThan(0.1);
  });
}

/** The part of the Layout Instability API this file reads; lib.dom does not have it. */
interface Shift {
  value: number;
}
