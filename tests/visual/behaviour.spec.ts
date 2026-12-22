// What the demo site does, where only a browser can tell. How it looks: pages.spec.ts.
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

/** The theme menu in the header, which has room for it on a wide screen only. */
async function chooseTheme(page: Page, theme: string) {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.getByLabel('Theme', { exact: true }).selectOption(theme);
}

/** Opens the first example of a module page in its editor and returns the live preview. */
async function edit(page: Page, route: string) {
  await page.goto(`./${route}`);
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();
  const preview = page.frameLocator('iframe[title^="Live preview"]').first();
  await expect(preview.locator('body > *').first()).toBeAttached();
  return preview;
}

test('a link to a home page band scrolls to it on a cold load', async ({ page }) => {
  await page.goto('./#install-title');
  await expect(page.locator('#install-title')).toBeInViewport();
});

test('a hash that is not valid percent-encoding does not break the page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./docs#%');
  await expect(page.locator('h1').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('search has a close button and gives focus back', async ({ page }) => {
  await page.goto('./docs');
  const opener = page.getByRole('button', { name: /search/i }).first();
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Search the site' });
  await dialog.getByRole('button', { name: 'Close search' }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a fragment link in a preview scrolls inside the preview', async ({ page }) => {
  const preview = await edit(page, 'components/avatar');
  await page
    .getByLabel('Edit HTML')
    .fill('<a href="#low">Down</a><div style="height: 3000px"></div><p id="low">Low</p>');
  await preview.getByRole('link', { name: 'Down' }).click();
  await expect(preview.locator('#low')).toBeInViewport();
});

test('a new site theme reaches a preview without running its script again', async ({ page }) => {
  const preview = await edit(page, 'components/command');
  await page
    .getByLabel('Edit JavaScript')
    .fill('document.body.dataset.runs = Number(document.body.dataset.runs ?? 0) + 1');
  await expect(preview.locator('body')).toHaveAttribute('data-runs', '1');
  await chooseTheme(page, 'magenta');
  await expect(preview.locator('html')).toHaveAttribute('data-theme', 'magenta');
  await expect(preview.locator('body')).toHaveAttribute('data-runs', '1');
});

test('a page the preview navigates to is not sent the draft', async ({ page }) => {
  // It listens for messages, and asks for a channel of its own.
  await page.route('https://elsewhere.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<p id="heard">nothing</p><script>
        const hear = (event) => { document.getElementById('heard').textContent = JSON.stringify(event.data); };
        addEventListener('message', hear);
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = hear;
        parent.postMessage({ type: 'ready' }, '*', [port2]);
      </script>`,
    })
  );
  const preview = await edit(page, 'components/avatar');
  const editor = page.getByLabel('Edit HTML');
  await editor.fill(`<img src="data:," onerror="location = 'https://elsewhere.test/'">`);
  await expect(preview.locator('#heard')).toBeVisible();
  await editor.fill('<p>private draft</p>');
  await page.waitForTimeout(500); // longer than the editor's debounce
  await expect(preview.locator('#heard')).toHaveText('nothing');
});

test('the theme builder previews its own theme, not the accent of the site', async ({ page }) => {
  await page.goto('./theme-builder');
  await chooseTheme(page, 'magenta');
  const root = page.frameLocator('iframe[title="Theme preview"]').locator('html');
  await expect(root.locator('body > *').first()).toBeAttached();
  await expect(root).not.toHaveAttribute('data-theme');
});
