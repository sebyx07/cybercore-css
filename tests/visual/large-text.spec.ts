// Text at twice the usual size, set in the browser, on a phone: WCAG 1.4.4 and 1.4.10. Only layout
// tells whether a row that gets too narrow folds, or squeezes its words to a letter per line.
import { expect, test } from '@playwright/test';

const PAGES: [route: string, words: string, widths?: number[]][] = [
  ['components/tree/', '.cyber-tree__label'],
  ['components/chat/', '.cyber-chat__attachment'],
  ['components/gauge/', '.cyber-gauge__label'],
  ['components/stat/', '.cyber-stat--tile .cyber-stat__label'],
  ['templates/comms/page.html', '.cyber-tree__label, .cyber-chat__attachment'],
  // At 320 and 200% its header has the room of 160px for a menu button, a brand and an account
  ['templates/ops-dashboard/page.html', '.cyber-stat__label', [390]],
];

// The fallback font is wider. Readers see it until the web fonts arrive, or for good where they are blocked
const FONTS = ['web fonts', 'the fallback font'];

const CASES = PAGES.flatMap(([route, words, widths = [390, 320]]) =>
  widths.flatMap((width) => FONTS.map((font) => ({ route, words, width, font })))
);

for (const { route, words, width, font } of CASES) {
  test(`${route} fits a screen of ${width}px at 200% text in ${font}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    if (font !== 'web fonts')
      await page.route(/\.woff2|fonts\.googleapis\.com/, (route) => route.abort());
    const browser = await page.context().newCDPSession(page);
    await browser.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
    await page.goto(`./${route}`);
    await expect(page.locator(words).first()).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
      '32px'
    );

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0);

    // At 200% this is like 160px: words of any length may have to break
    if (width === 320) return;

    // A word of up to five letters fits everywhere; one on two lines was squeezed. A word ends at a
    // space or a hyphen, where a line can: "uplink.log" is one of ten
    const split = await page.locator(words).evaluateAll((labels) =>
      labels.flatMap((label) => {
        const found: string[] = [];
        const texts = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
        for (let node = texts.nextNode(); node; node = texts.nextNode()) {
          for (const word of (node.textContent ?? '').matchAll(
            /(?<![^\s-])[a-z0-9:.,]{2,5}(?![^\s-])/gi
          )) {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
            if (lines.size > 1) found.push(word[0]);
          }
        }
        return found;
      })
    );
    expect(split).toEqual([]);
  });
}
