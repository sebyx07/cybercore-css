// What the demo site does, where only a browser can tell. How it looks: pages.spec.ts.
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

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
  // Not toBeInViewport(): the frame itself may end below the edge of the page
  await expect
    .poll(() => preview.locator('html').evaluate((root) => root.scrollTop))
    .toBeGreaterThan(1000);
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

/** A page of another site, and markup that takes a preview there. Returns what that page hears. */
const LEAVE = `<img src="data:," onerror="location = 'https://elsewhere.test/'">`;
async function openElsewhere(page: Page) {
  // It listens for messages, asks for a channel of its own, and tells what it hears.
  const heard: unknown[] = [];
  await page.exposeBinding('tell', (_, message: unknown) => heard.push(message));
  await page.route('https://elsewhere.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<p id="elsewhere">Elsewhere</p><script>
        const hear = (event) => window.tell(event.data ?? null);
        addEventListener('message', hear);
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = hear;
        parent.postMessage({ type: 'ready' }, '*', [port2]);
      </script>`,
    })
  );
  return heard;
}

test('a preview that has gone to another page comes back with the next edit', async ({ page }) => {
  const heard = await openElsewhere(page);
  const preview = await edit(page, 'components/avatar');
  const editor = page.getByLabel('Edit HTML');
  await editor.fill(LEAVE);
  await expect(preview.locator('#elsewhere')).toBeVisible();
  await editor.fill('<p id="draft">private draft</p>');
  await expect(preview.locator('#draft')).toBeVisible();

  await editor.fill(LEAVE);
  await expect(preview.locator('#elsewhere')).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(preview.locator('.cyber-avatar').first()).toBeVisible();
  expect(heard).toEqual([]);
});

/** Types the way out and goes on as soon as the frame has left, before the site has noticed. */
async function leavePreview(page: Page) {
  const left = page.waitForEvent('framenavigated', (frame) => frame.url().includes('elsewhere'));
  await page.getByLabel('Edit HTML').fill(LEAVE);
  await left;
}

test('a preview comes back when Reset follows at once', async ({ page }) => {
  await openElsewhere(page);
  const preview = await edit(page, 'components/avatar');
  await leavePreview(page);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(preview.locator('.cyber-avatar').first()).toBeVisible();
});

test('a preview comes back to a draft that it came back to before', async ({ page }) => {
  await openElsewhere(page);
  const preview = await edit(page, 'components/avatar');
  const editor = page.getByLabel('Edit HTML');
  const draft = '<p id="draft">draft</p>';
  await leavePreview(page);
  await page.waitForTimeout(1500); // longer than the page has to answer
  await editor.fill(draft);
  await expect(preview.locator('#draft')).toBeVisible();
  await leavePreview(page);
  await editor.fill(draft);
  await expect(preview.locator('#draft')).toBeVisible();
});

test('a late answer to an earlier edit does not pass for one to the next', async ({ page }) => {
  await openElsewhere(page);
  // The other page never finishes loading, so nothing else tells the site that the frame has gone
  await page.route('https://elsewhere.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<img src="/never"><p id="elsewhere">Elsewhere',
    })
  );
  await page.route('https://elsewhere.test/never', () => {});
  const preview = await edit(page, 'components/avatar');
  const editor = page.getByLabel('Edit HTML');
  await editor.fill(`<img src="data:," onerror="port.onmessage = () => {
    post({ type: 'shown', id: 0 });
    location = 'https://elsewhere.test/';
  }; this.id = 'armed'">`);
  await expect(preview.locator('#armed')).toBeAttached();
  const frame = page.locator('iframe[title^="Live preview"]').first();
  await frame.evaluate((element) => (element.dataset.first = ''));
  await editor.fill('<p id="draft">draft</p>');
  await expect(preview.locator('#draft')).toBeVisible();
  await expect(frame).not.toHaveAttribute('data-first'); // a new one, not an answer after all
});

test('a preview that leaves by itself is not opened over and over', async ({ page }) => {
  await openElsewhere(page);
  const preview = await edit(page, 'components/avatar');
  let visits = 0;
  page.on('framenavigated', (frame) => {
    if (frame.url().includes('elsewhere')) visits += 1;
  });
  await page.getByLabel('Edit HTML').fill(LEAVE);
  await expect(preview.locator('#elsewhere')).toBeVisible();
  await page.waitForTimeout(5000);
  expect(visits).toBeLessThanOrEqual(2);
});

test('a preview keeps its page from one edit to the next', async ({ page }) => {
  const preview = await edit(page, 'components/avatar');
  await preview.locator('html').evaluate((root) => (root.dataset.mine = ''));
  await page.getByLabel('Edit HTML').fill('<p id="draft">draft</p>');
  await expect(preview.locator('#draft')).toBeVisible();
  await page.waitForTimeout(2500); // longer than the page has to answer
  await expect(preview.locator('html')).toHaveAttribute('data-mine');
});

test('the theme builder previews its own theme, not the accent of the site', async ({ page }) => {
  await page.goto('./theme-builder');
  await chooseTheme(page, 'magenta');
  const root = page.frameLocator('iframe[title="Theme preview"]').locator('html');
  await expect(root.locator('body > *').first()).toBeAttached();
  await expect(root).not.toHaveAttribute('data-theme');
});

async function openSearch(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Search' }).click();
  return page.getByRole('combobox', { name: /^Search components/ });
}

test('an anchor chosen a second time scrolls back to it', async ({ page }) => {
  await page.goto('./docs/theming');
  const choose = async () => {
    await (await openSearch(page)).fill('--ease-bounce');
    await page.keyboard.press('Enter');
  };
  const row = page.locator('[id="token-ease-bounce"]');
  await choose();
  await expect(row).toBeInViewport();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(row).not.toBeInViewport();
  await choose();
  await expect(row).toBeInViewport();
});

test('an anchor takes the focus along, and the next Tab goes on from there', async ({ page }) => {
  // On a page that is open, and as the first page of a visit
  await page.goto('./docs/theming');
  await expect(page.locator('h1')).toBeVisible();
  await (await openSearch(page)).fill('--ease-bounce');
  await page.keyboard.press('Enter');
  await expect(page.locator('[id="token-ease-bounce"]')).toBeFocused();

  await page.goto('./docs#layers');
  const section = page.locator('#layers');
  await expect(section).toBeFocused();
  await expect(section).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(section.locator(':focus')).toHaveCount(1);
  await expect(section).not.toHaveAttribute('tabindex');
});

test('an icon found by search shows, whatever category was chosen before', async ({ page }) => {
  await page.goto('./icons');
  await page.getByLabel('Category', { exact: true }).selectOption('social');
  const icon = page.getByRole('button', { name: /shield-check/ });
  await expect(icon).toBeHidden();
  await (await openSearch(page)).fill('shield-check');
  await page.keyboard.press('Enter');
  await expect(icon).toBeVisible();
});

test('a new page starts at its top, with the focus in its content', async ({ page }) => {
  await page.goto('./docs#layers');
  await expect(page.locator('#layers')).toBeInViewport();
  await page.getByRole('banner').getByRole('link', { name: 'Components' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible();
  await expect(page.locator('#main')).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('typing in the icon search keeps the focus in the field', async ({ page }) => {
  await page.goto('./icons');
  const field = page.getByRole('searchbox');
  await field.pressSequentially('shield', { delay: 30 });
  await expect(field).toHaveValue('shield');
  await expect(field).toBeFocused();
  await expect(page).toHaveURL(/q=shield$/);
  // A search that a link brings does replace the text.
  await (await openSearch(page)).fill('shield-check');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('shield-check');
});

/**
 * The theme builder with its clock stopped. What the page puts off does not come then, however long
 * the test takes, and what it does at once still does.
 */
async function openStopped(page: Page) {
  await page.clock.install();
  await page.goto('./theme-builder');
  await expect(page.getByRole('slider', { name: 'Glow intensity' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(Date.now() + 60_000);
}

test('changing the theme keeps the focus, the scroll position and, on reload, the change', async ({
  page,
}) => {
  await openStopped(page);
  const mono = page.getByLabel('Code and readouts');
  await mono.scrollIntoViewIfNeeded();
  await mono.focus();
  const scrolled = await page.evaluate(() => window.scrollY);
  await mono.selectOption('ibm-plex-mono');
  await expect(page).toHaveURL(/mono=ibm-plex-mono/);
  // The address changes first, then React shows the page for it: in a message to itself, sent
  // before this one, and in one go as long as the clock stands still.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = resolve;
        port2.postMessage(null);
      })
  );
  await expect(mono).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  await page.clock.resume();
  await page.reload();
  await expect(mono).toHaveValue('ibm-plex-mono');
});

test('a preset is in the address at once, whatever was changed just before', async ({ page }) => {
  await openStopped(page);
  const presets = page.getByRole('group', { name: 'Start from a preset' }).getByRole('button');
  const last = presets.last();
  // A throttle would still be waiting, for the second one at the latest.
  await presets.nth((await presets.count()) - 2).click();
  await expect(page).toHaveURL(/\?./);
  const before = page.url();
  await last.click();
  await expect(page).not.toHaveURL(before);
  await expect(last).toHaveAttribute('aria-pressed', 'true');
});

test('a slider sends the address few changes and ends on the last one', async ({ page }) => {
  await openStopped(page);
  const glow = page.getByRole('slider', { name: 'Glow intensity' });
  await page.evaluate(() => {
    const replace = history.replaceState.bind(history);
    history.replaceState = (...change) => {
      document.body.dataset.writes = String(Number(document.body.dataset.writes ?? 0) + 1);
      replace(...change);
    };
  });
  await glow.focus();
  for (let step = 0; step < 12; step += 1) await page.keyboard.press('ArrowLeft');
  const value = await glow.inputValue();
  // Twelve changes in no time: the first at once, the last when the page may write again
  await expect(page).toHaveURL(/glow=/);
  await expect(page).not.toHaveURL(new RegExp(`glow=${value}(&|$)`));
  await page.clock.runFor(1000);
  await expect(page).toHaveURL(new RegExp(`glow=${value}(&|$)`));
  await expect(page.locator('body')).toHaveAttribute('data-writes', '2');
});

test('a link to the theme builder brings the theme it names, or none', async ({ page }) => {
  await page.goto('./theme-builder?accent=ff8800');
  const reset = page.getByRole('button', { name: 'Reset everything' });
  await expect(reset).toBeEnabled();
  await page.getByLabel('Code and readouts').selectOption('ibm-plex-mono');
  await (await openSearch(page)).fill('theme builder');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/theme-builder\/?$/);
  await expect(reset).toBeDisabled();
  await expect(page.getByLabel('Code and readouts')).not.toHaveValue('ibm-plex-mono');
  // The address stays the plain one: nothing writes the old theme back.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/theme-builder\/?$/);
});

test('search works again after its code failed to load once', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/CommandPalette*.js', (route) => route.abort());
  await page.goto('./docs');
  const button = page.getByRole('banner').getByRole('button', { name: /search/i });
  await button.click();
  await expect(page.getByRole('banner').getByRole('status')).toContainText('did not load');
  await page.unroute('**/CommandPalette*.js');
  await button.click();
  await expect(page.getByRole('combobox', { name: /^Search components/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a changed search starts at the top of its results', async ({ page }) => {
  await page.goto('./docs');
  const input = await openSearch(page);
  await input.fill('--c');
  await page.keyboard.press('ArrowUp');
  const options = page.getByRole('listbox', { name: 'Results' }).getByRole('option');
  await expect(options.last()).toBeInViewport();
  await input.press('y');
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await expect(options.first()).toBeInViewport({ ratio: 0.9 });
});

test('the accent swatches show cyan as chosen, which is the default', async ({ page }) => {
  await page.goto('./');
  await chooseTheme(page, 'cyan');
  const swatches = page.getByRole('radiogroup', { name: 'Accent theme' });
  await expect(swatches.getByRole('radio', { checked: true })).toHaveCount(1);
});

test('an icon search with no result offers a way back', async ({ page }) => {
  await page.goto('./icons?category=social&q=zzzz');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: /shield-check/ })).toBeVisible();
  await expect(page.getByLabel('Category', { exact: true })).toHaveValue('all');
});

test('Esc closes the mobile menu and goes back to its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('./docs');
  const toggle = page.getByRole('button', { name: 'Menu', exact: true });
  await toggle.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

// Safari has `isComposing` false on the Enter that takes a word from the input method, and keyCode 229.
const COMPOSING_ENTER = { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true };

test('an Enter that belongs to the input method opens no search result', async ({ page }) => {
  await page.goto('./docs');
  const input = await openSearch(page);
  await input.fill('button');
  await input.dispatchEvent('keydown', COMPOSING_ENTER);
  await expect(input).toBeVisible();
  expect(new URL(page.url()).pathname).toMatch(/\/docs\/?$/);
});

test('a held Enter opens the search and chooses nothing in it', async ({ page }) => {
  await page.goto('./docs');
  await page.getByRole('banner').getByRole('button', { name: 'Search' }).focus();
  await page.keyboard.down('Enter');
  const input = page.getByRole('combobox', { name: /^Search components/ });
  await expect(input).toBeFocused();
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(input).toBeVisible();
  expect(new URL(page.url()).pathname).toMatch(/\/docs\/?$/);
});

// Title and body. The heads differ: the copy loads the framework from the CDN, the page from the site.
const pageOf = (html = '') =>
  [/<title>.+<\/title>/, /<body[^]+<\/body>/].map((part) => part.exec(html)?.[0]);

for (const route of ['docs', 'templates', 'templates/console', 'components/drawer']) {
  test(`${route}: every Copy button copies its code`, async ({ page, context, browserName }) => {
    // On a click Chrome allows it by itself, but not without a window.
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-write']);
    const copied: string[] = [];
    await page.exposeBinding('tell', (_, text: string) => copied.push(text));
    // "Copied" stands for two seconds, and a busy machine can be blocked for longer: the page
    // reports what a button says, or the test could look before and after.
    const said: string[] = [];
    await page.exposeBinding('say', (_, text: string) => said.push(text));
    await page.addInitScript(() => {
      const { say } = window as unknown as { say: (text: string) => Promise<void> };
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          if (target instanceof HTMLElement) void say(`${target.ariaLabel}: ${target.textContent}`);
        }
      }).observe(document, { subtree: true, attributeFilter: ['data-state'] });
      const write = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = async (text) => {
        await write(text);
        await (window as unknown as { tell: (text: string) => Promise<void> }).tell(text);
      };
    });
    // The editor has buttons of its own. They copy the draft, not the example it began with.
    if (route === 'components/drawer') {
      await edit(page, route);
      await page.getByLabel('Edit HTML').fill('<p>draft</p>');
    } else {
      await page.goto(`./${route}`);
    }
    const buttons = page.getByRole('main').getByRole('button', { name: /^Copy / });
    await expect(buttons.first()).toBeVisible();
    for (const button of await buttons.all()) {
      await expect(button).toBeEnabled();
      said.length = 0;
      await button.click();
      const label = await button.getAttribute('aria-label');
      await expect.poll(() => said).toContain(`${label}: Copied`);
      // A template's button stands alone: it copies the whole page of that template.
      const shown = await button.evaluate(
        (element) => element.closest('.site-code')?.querySelector('pre')?.textContent
      );
      if (shown) {
        expect(copied.at(-1)?.trim()).toBe(shown.trim());
      } else {
        const link = button.locator('xpath=ancestor::li').getByRole('link', { name: /^Open / });
        const url = (await link.count()) ? await link.getAttribute('href') : page.url();
        const own = await page.request.get(`${url?.replace(/\/$/, '')}/page.html`);
        expect(copied.at(-1)).toMatch(/^<!doctype html>/i);
        expect(own.ok()).toBe(true);
        expect(pageOf(copied.at(-1))).toEqual(pageOf(await own.text()));
        expect(pageOf(copied.at(-1))).not.toContain(undefined);
      }
    }
    expect(copied.length).toBeGreaterThan(1);
    if (route === 'components/drawer') expect(copied).toContain('<p>draft</p>');
  });
}

/** Opens a module page and waits until the scripts of its examples run. */
async function openExamples(page: Page, route: string) {
  await page.goto(`./${route}`);
  await expect(page.locator('.site-example__preview[data-live]').first()).toBeAttached();
}

test.describe('scripts of the examples', () => {
  test('command: Enter runs the command and the palette stays closed', async ({ page }) => {
    await openExamples(page, 'components/command');
    const opener = page.getByRole('button', { name: 'Open command palette' });
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await opener.press('Enter');
    await expect(palette).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await palette.getByRole('combobox').dispatchEvent('keydown', COMPOSING_ENTER);
    await expect(palette).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(palette).toBeHidden();
    await expect(opener).toBeFocused();
    expect(
      await page.locator('#palette').evaluate((dialog) => (dialog as HTMLDialogElement).returnValue)
    ).toBe('palette-2');
  });

  test('command: a held Enter opens the palette and runs nothing', async ({ page }) => {
    await openExamples(page, 'components/command');
    const palette = page.locator('#palette');
    await palette.evaluate((dialog) => {
      dialog.addEventListener('close', () => {
        document.body.dataset.ran = `${document.body.dataset.ran ?? ''} ${(dialog as HTMLDialogElement).returnValue}`;
      });
    });
    const hold = async () => {
      for (let repeat = 0; repeat < 4; repeat += 1) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
    };
    await page.getByRole('button', { name: 'Open command palette' }).focus();
    await hold();
    await expect(palette).toBeVisible();
    await expect(page.locator('body')).not.toHaveAttribute('data-ran');
    // Held on a command, it runs once and does not open the palette again.
    await hold();
    await expect(palette).toBeHidden();
    await expect(page.locator('body')).toHaveAttribute('data-ran', ' palette-1');
  });

  test('drawer: without command buttons, a click opens the drawer once', async ({ page }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(HTMLButtonElement.prototype, 'command');
      const showModal = Reflect.get(HTMLDialogElement.prototype, 'showModal');
      HTMLDialogElement.prototype.showModal = function () {
        this.dataset.opened = String(Number(this.dataset.opened ?? 0) + 1);
        showModal.call(this);
      };
    });
    await openExamples(page, 'components/drawer');
    const editor = page.getByRole('button', { name: 'Edit Start and bottom' });
    for (let click = 0; click < 4; click += 1) await editor.click();
    await expect(page.locator('#edges .site-example__preview[data-live]')).toBeAttached();
    for (const [button, dialog] of [
      ['Open event log', '#event-log'],
      ['Trace detail', '#trace-detail'],
    ] as const) {
      await page.getByRole('button', { name: button }).press('Enter');
      await expect(page.locator(dialog)).toBeVisible();
      await expect(page.locator(dialog)).toHaveAttribute('data-opened', '1');
      await page.keyboard.press('Escape');
      await expect(page.locator(dialog)).toBeHidden();
    }
  });

  test('command: a visible button closes the palette', async ({ page }) => {
    await openExamples(page, 'components/command');
    await page.getByRole('button', { name: 'Open command palette' }).click();
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await palette.getByRole('button', { name: /close/i }).click();
    await expect(palette).toBeHidden();
  });

  test('command: a click on a disabled command leaves the focus in the input', async ({ page }) => {
    await openExamples(page, 'components/command');
    await page.getByRole('button', { name: 'Open command palette' }).click();
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await palette.getByRole('option', { name: /Enrol fingerprint/ }).click({ force: true });
    await expect(palette).toBeVisible();
    await expect(palette.getByRole('combobox')).toBeFocused();
  });

  test('toast: a held key adds one, and three are the most', async ({ page }) => {
    await openExamples(page, 'components/toast');
    const trigger = page.getByRole('button', { name: 'Sync nodes' });
    const toasts = page.locator('#toast-region .cyber-toast');
    await trigger.focus();
    for (let repeat = 0; repeat < 5; repeat += 1) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(toasts).toHaveCount(1);
    for (let click = 0; click < 5; click += 1) await trigger.press('Enter');
    await expect(toasts).toHaveCount(3);
  });

  test('toast: a new one does not take the place of one in use', async ({ page }) => {
    await openExamples(page, 'components/toast');
    const trigger = page.getByRole('button', { name: 'Sync nodes' });
    const toasts = page.locator('#toast-region .cyber-toast');
    for (let click = 0; click < 3; click += 1) await trigger.press('Enter');
    await toasts.first().evaluate((toast) => (toast.id = 'read'));
    await page.locator('#read').hover();
    for (let click = 0; click < 3; click += 1) await trigger.press('Enter');
    await expect(toasts).toHaveCount(3);
    await expect(page.locator('#read')).toBeVisible();
  });

  test('toast: stays while it is used, and gives the focus back', async ({ page }) => {
    await page.clock.install();
    await openExamples(page, 'components/toast');
    const trigger = page.getByRole('button', { name: 'Sync nodes' });
    const toasts = page.locator('#toast-region .cyber-toast');
    await trigger.press('Enter');
    await page.clock.runFor(7000);
    await expect(toasts).toHaveCount(0);

    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    await expect(toasts.getByRole('button', { name: 'Dismiss' })).toBeFocused();
    await page.clock.runFor(20_000);
    await expect(toasts).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(toasts).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('app: a sidebar opened on a narrow window becomes its column on a wide one', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 700 });
    await page.goto('./components/app');
    const shell = page.locator('.site-example__preview .cyber-app');
    const sidebar = shell.locator('.cyber-app__sidebar');
    await shell.scrollIntoViewIfNeeded();
    await shell.getByRole('button', { name: 'Menu' }).click();
    await expect(sidebar).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    // Where it is, is where it would have been without the menu.
    const places = () =>
      shell.evaluate((element) => {
        const box = (part: string) => element.querySelector(part)?.getBoundingClientRect();
        const [panel, body, main] = [
          box('.cyber-app__sidebar'),
          box('.cyber-app__body'),
          box('.cyber-app__main'),
        ];
        if (!panel || !body || !main) return null;
        return {
          open: element.querySelector('.cyber-app__sidebar')?.matches(':popover-open'),
          fromStart: Math.round(panel.left - body.left),
          fromTop: Math.round(panel.top - body.top),
          toMain: Math.round(main.left - panel.right),
        };
      });
    await expect.poll(places).toEqual({ open: true, fromStart: 0, fromTop: 0, toMain: 0 });
    await page.keyboard.press('Escape');
    await expect.poll(places).toEqual({ open: false, fromStart: 0, fromTop: 0, toMain: 0 });
  });

  // A script may take the bubble out once it has closed.
  for (const { form, bubble } of [
    { form: 'attribute', bubble: '::after' },
    { form: 'element', bubble: '.cyber-tooltip__content' },
  ]) {
    test(`tooltip: the ${form} form fires transitionend under reduced motion`, async ({ page }) => {
      await page.goto('./components/tooltip');
      const example = page.locator(`#${form}`);
      const host = example.locator('.site-example__preview .cyber-tooltip').first();
      const look = (property: 'display' | 'opacity') =>
        host.evaluate(
          (element, [part, name]) => {
            const inside = part.startsWith('.') ? element.querySelector(part) : null;
            return getComputedStyle(inside ?? element, inside ? null : part)[name];
          },
          [bubble, property] as const
        );
      // How the bubble's own fade ended. Its button has transitions too.
      await host.evaluate((element, part) => {
        const inside = part.startsWith('.') ? element.querySelector(part) : null;
        for (const type of ['transitionend', 'transitioncancel'] as const) {
          document.addEventListener(type, ({ target, pseudoElement, propertyName }) => {
            if (target !== (inside ?? element) || pseudoElement !== (inside ? '' : part)) return;
            if (propertyName === 'opacity') document.body.dataset.closed = type;
          });
        }
      }, bubble);

      const openAndClose = async () => {
        await example.getByRole('button', { name: /^Edit/ }).focus();
        await page.keyboard.press('Tab');
        await expect.poll(() => look('opacity')).toBe('1');
        await page.evaluate(async () => {
          // The style is ahead of the picture, and what was never drawn has nothing to fade out.
          for (let frame = 0; frame < 3; frame += 1) await new Promise(requestAnimationFrame);
          delete document.body.dataset.closed;
        });
        await page.keyboard.press('Shift+Tab');
        const body = page.locator('body');
        await expect(body).toHaveAttribute('data-closed', /^transition(end|cancel)$/);
        await expect.poll(() => look('display')).toBe('none');
        return body.getAttribute('data-closed');
      };
      // On a busy machine Chrome cancels a few in a hundred, when a frame takes longer than the
      // 20ms of the transition. The bubble is gone all the same.
      const closes = [await openAndClose()];
      while (closes.length < 10 && !closes.includes('transitionend')) {
        closes.push(await openAndClose());
      }
      expect(closes).toContain('transitionend');
    });
  }

  test('tabs: every tab can be reached with the keyboard', async ({ page }) => {
    await openExamples(page, 'components/tabs');
    const reached = new Set<string>();
    const strip = page.locator('#pills .site-example__preview');
    await strip.scrollIntoViewIfNeeded();
    await page.locator('#pills').getByRole('button', { name: /^Edit/ }).focus();
    for (const key of ['Tab', 'ArrowRight', 'Tab', 'ArrowRight']) {
      await page.keyboard.press(key);
      reached.add((await strip.locator(':focus').allTextContents()).join().trim());
    }
    expect([...reached].join()).toContain('Critical');
    expect([...reached].join()).toContain('Resolved');
  });

  for (const { route, strip, second } of [
    { route: 'components/tabs', strip: '#deck-tabs', second: 'Logs' },
    { route: 'components/toolbar', strip: '#trace-tools', second: 'Redo' },
    { route: 'docs', strip: '[aria-label="Install method"]', second: 'jsDelivr' },
  ]) {
    test(`${route}: the arrow keys follow the writing direction`, async ({ page }) => {
      await (route === 'docs' ? page.goto('./docs') : openExamples(page, route));
      const controls = page.locator(strip).locator('button');
      const next = page
        .locator(strip)
        .getByRole(route.endsWith('toolbar') ? 'button' : 'tab', { name: second });
      await controls.first().focus();
      await page.keyboard.press('ArrowRight');
      await expect(next).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await expect(controls.first()).toBeFocused();
      await page.locator('html').evaluate((root) => root.setAttribute('dir', 'rtl'));
      await page.keyboard.press('ArrowLeft');
      await expect(next).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(controls.first()).toBeFocused();
    });
  }

  test('nav: Esc closes the menu and goes back to its button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await openExamples(page, 'components/nav');
    const toggle = page.locator('#example-nav .cyber-nav__toggle');
    await toggle.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await expect(page.locator('#example-nav-menu')).toBeHidden();
  });
});

// What the framework promises to do by itself, on the examples of its own pages.
test.describe('components without a script', () => {
  /** The live preview of one example. */
  async function example(page: Page, route: string, id: string) {
    await page.goto(`./${route}`);
    const preview = page.locator(`#${id} .site-example__preview`);
    await preview.scrollIntoViewIfNeeded();
    return preview;
  }

  test('calendar: a click picks one day, two make a period', async ({ page }) => {
    const month = await example(page, 'components/calendar', 'picker');
    const day = (name: string) => month.getByRole('radio', { name });
    await day('Wednesday 17 November 2077').click();
    await expect(day('Wednesday 17 November 2077')).toBeChecked();
    await expect(month.locator(':checked')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await expect(day('Thursday 18 November 2077')).toBeChecked();

    const period = await example(page, 'components/calendar', 'range');
    const filled = () =>
      period.locator('td').evaluateAll((cells) => {
        const fill = (cell: Element) => getComputedStyle(cell).backgroundColor;
        const none = cells[0] && fill(cells[0]);
        return cells.filter((cell) => fill(cell) !== none).map((cell) => cell.textContent?.trim());
      });
    // The 10th and the 24th are checked: a period over three rows, one of them whole
    const between = Array.from({ length: 13 }, (_, i) => String(11 + i));
    await expect.poll(filled).toEqual(between);
    await period.getByRole('checkbox', { name: 'Wednesday 24 November 2077' }).click();
    await period.getByRole('checkbox', { name: 'Tuesday 16 November 2077' }).click();
    await expect.poll(filled).toEqual(['11', '12', '13', '14', '15']);
  });

  test('chat: the log opens at its end and stays there', async ({ page }) => {
    const chat = await example(page, 'components/chat', 'channel');
    const log = chat.getByRole('log');
    const messages = log.getByRole('listitem');
    await chat
      .locator('.cyber-chat')
      .evaluate((element) => element.style.setProperty('--chat-height', '12rem'));
    await expect(messages.last()).toBeInViewport({ ratio: 1 });
    const fromEnd = () =>
      log.evaluate((element) => {
        const last = element.querySelector('li:last-child')?.getBoundingClientRect();
        return Math.abs(element.getBoundingClientRect().bottom - (last?.bottom ?? 0));
      });
    const before = await fromEnd();
    await log.locator('ol').evaluate((list) => {
      for (let one = 0; one < 8; one += 1) {
        list.append(list.querySelector('.cyber-chat__message')?.cloneNode(true) ?? '');
      }
    });
    await expect.poll(fromEnd).toBeCloseTo(before, 0);
    // And the first message can still be read
    await messages.first().scrollIntoViewIfNeeded();
    await expect(messages.first()).toBeInViewport({ ratio: 1 });
  });

  test('tree and table: a branch and a row open', async ({ page }) => {
    const tree = await example(page, 'components/tree', 'files');
    const branch = tree
      .locator('details', { has: page.getByText('daemons', { exact: true }) })
      .last();
    const leaf = branch.locator('li').first();
    await expect(leaf).toBeHidden();
    await branch.locator('summary').first().click();
    await expect(leaf).toBeVisible();

    const table = await example(page, 'components/tables', 'rows');
    const details = table.locator('.cyber-table__detail');
    await expect(details.nth(0)).toBeVisible();
    await expect(details.nth(1)).toBeHidden();
    await table.locator('.cyber-table__toggle summary').nth(1).press('Enter');
    await expect(details.nth(1)).toBeVisible();
    await table.locator('.cyber-table__toggle summary').nth(0).press('Enter');
    await expect(details.nth(0)).toBeHidden();
  });

  for (const { variant, column } of [
    { variant: 'sticky', column: 0 },
    { variant: 'pinned', column: 1 },
  ]) {
    test(`table --${variant}: focus never hides under the cells that stay`, async ({
      page,
      browserName,
    }) => {
      const preview = await edit(page, 'components/tables');
      const cells = (row: number) =>
        [0, 1, 2, 3, 4, 5].map((cell) => `<td><button>${row}.${cell}</button></td>`).join('');
      await page.getByLabel('Edit HTML').fill(
        `<div class="cyber-table-wrapper" style="--table-height: 12rem; width: 18rem">
          <table class="cyber-table cyber-table--${variant}"><thead><tr>${'<th>Head</th>'.repeat(6)}</tr></thead>
          <tbody>${[0, 1, 2, 3, 4, 5, 6, 7].map((row) => `<tr>${cells(row)}</tr>`).join('')}</tbody></table>
        </div>`
      );
      const button = (name: string) => preview.getByRole('button', { name, exact: true });
      await button('7.5').focus();
      const hidden: string[] = [];
      // Backwards, from the last row and the last column to the first
      for (let step = 7 * 6 + 4; step >= 0; step -= 1) {
        await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
        await expect(button(`${Math.floor(step / 6)}.${step % 6}`)).toBeFocused();
        const covered = await preview.locator(':focus').evaluate((element) => {
          const { left, top, width, height } = element.getBoundingClientRect();
          const seen = [0.1, 0.5, 0.9].some((x) =>
            [0.1, 0.5, 0.9].some(
              (y) => document.elementFromPoint(left + width * x, top + height * y) === element
            )
          );
          return seen ? '' : element.textContent;
        });
        if (covered && Number(covered.split('.')[1]) >= column) hidden.push(covered);
      }
      expect(hidden).toEqual([]);
    });
  }

  test('tabs: radio buttons change the panel', async ({ page }) => {
    const tabs = await example(page, 'components/tabs', 'radio');
    const panels = tabs.locator('.cyber-tabs__panel');
    const visible = () => panels.evaluateAll((all) => all.map((panel) => panel.checkVisibility()));
    await expect.poll(visible).toEqual([true, false, false]);
    await tabs.locator('.cyber-tab').nth(2).click();
    await expect.poll(visible).toEqual([false, false, true]);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(visible).toEqual([false, true, false]);
    await expect(tabs.getByRole('radio').nth(1)).toBeFocused();
  });

  test('nav: the popover menu hangs under the bar and gives the focus back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 300 });
    const preview = await example(page, 'components/nav', 'bar');
    const bar = preview.locator('.cyber-nav');
    const menu = preview.locator('.cyber-nav__menu');
    const toggle = bar.locator('.cyber-nav__toggle');
    await expect(menu).toBeHidden();
    await toggle.press('Enter');
    await expect(menu).toBeVisible();
    const gap = async () => {
      const [above, below] = [await bar.boundingBox(), await menu.boundingBox()];
      return Math.round((below?.y ?? 0) - (above?.y ?? 0) - (above?.height ?? 0));
    };
    await expect.poll(gap).toBe(0);
    // It scrolls inside the screen, or its last links would be out of reach
    const end = await menu.evaluate((box) => box.getBoundingClientRect().bottom);
    expect(end).toBeLessThanOrEqual(300);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('select: the styled list opens, and a click chooses', async ({ page }) => {
    const field = await example(page, 'components/inputs', 'picker');
    const select = field.getByRole('combobox');
    await expect(select).toHaveValue('11');
    await select.click();
    const option = field.getByRole('option', { name: /Relay 04/ });
    await expect(option).toBeVisible();
    await option.click();
    await expect(select).toHaveValue('4');
    await expect(option).toBeHidden();
  });

  test('range: the track is filled up to the thumb', async ({ page }) => {
    const field = await example(page, 'components/inputs', 'range');
    const slider = field.getByRole('slider').first();
    await slider.focus();
    const box = await slider.boundingBox();
    if (!box) throw new Error('the slider has no box');
    const sample = async (x: number, y: number) =>
      (await page.screenshot({ clip: { x, y, width: 4, height: 2 } })).toString('base64');
    // At a tenth of its width and at nine tenths
    const track = () =>
      Promise.all(
        [0.1, 0.9].map((part) => sample(box.x + box.width * part, box.y + box.height / 2 - 1))
      );
    // The colours to find there: a fill on the wrong side looks as good without them
    const swatch = async (token: string) => {
      await page.evaluate((name) => {
        const paint = document.createElement('i');
        paint.style.cssText = `position: fixed; top: 0; left: 0; z-index: 9999; width: 4px; height: 2px; background: var(${name})`;
        document.body.append(paint);
      }, token);
      return sample(0, 0);
    };
    const filled = await swatch('--color-accent');
    const empty = await swatch('--color-bg-tertiary');
    await expect.poll(track).toEqual([filled, empty]); // at 64
    await slider.press('Home');
    await expect.poll(track).toEqual([empty, empty]);
    await slider.press('PageUp');
    await slider.press('PageUp');
    await slider.press('PageUp');
    await expect.poll(track).toEqual([filled, empty]);
    await slider.press('End');
    await expect.poll(track).toEqual([filled, filled]);
  });

  test('power-on: under reduced motion the box is simply there', async ({ page }) => {
    const preview = await example(page, 'effects/power-on', 'dialog');
    const dialog = page.locator('#cold-start');
    await preview.getByRole('button', { name: 'Cold start' }).click();
    await expect(dialog).toBeVisible();
    // At once, with nothing of the picture tube left on it
    const state = await dialog.evaluate((element) => {
      const { opacity, clipPath, scale } = getComputedStyle(element);
      return { moving: element.getAnimations({ subtree: true }).length, opacity, clipPath, scale };
    });
    expect(state).toEqual({ moving: 0, opacity: '1', clipPath: 'none', scale: 'none' });
    await dialog.getByRole('button', { name: 'Power off' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe('edit mode', () => {
  test('keeps the draft while the editor is closed, until Reset', async ({ page }) => {
    await edit(page, 'components/command');
    const toggle = page.getByRole('button', { name: 'Edit Command palette' });
    const html = page.getByLabel('Edit HTML');
    const js = page.getByLabel('Edit JavaScript');
    const original = await html.inputValue();
    await html.fill('<p>my draft</p>');
    await js.fill('let mine;');
    await toggle.click();
    await expect(html).toBeHidden();
    // The page goes on showing the example itself.
    await expect(page.getByRole('button', { name: 'Open command palette' })).toBeVisible();
    await toggle.click();
    await expect(html).toHaveValue('<p>my draft</p>');
    await expect(js).toHaveValue('let mine;');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(html).toHaveValue(original);
    await toggle.click();
    await toggle.click();
    await expect(html).toHaveValue(original);
  });

  test('runs a script as the page does: a return ends it', async ({ page }) => {
    const preview = await edit(page, 'components/command');
    await page
      .getByLabel('Edit JavaScript')
      .fill(
        "document.body.dataset.ran = 'yes'; if (document.body) return; document.body.dataset.ran = 'no';"
      );
    await expect(preview.locator('body')).toHaveAttribute('data-ran', 'yes');
    await expect(page.locator('.site-playground__status').first()).not.toContainText('return');
  });

  test('shows a promise that failed, as it shows an error', async ({ page }) => {
    await edit(page, 'components/command');
    const script = page.getByLabel('Edit JavaScript');
    const status = page.locator('.site-playground__status').first();
    await script.fill("Promise.reject(new Error('relay 04 is down'))");
    await expect(status).toContainText('relay 04 is down');
    await script.fill("Promise.reject('no carrier')");
    await expect(status).toContainText('no carrier');
  });

  test('a skip link moves the focus, and the next Tab goes on from there', async ({ page }) => {
    const preview = await edit(page, 'components/avatar');
    await page
      .getByLabel('Edit HTML')
      .fill(
        '<a href="#main">Skip</a><button>Menu</button><main id="main"><button>Send</button></main>'
      );
    await preview.getByRole('link', { name: 'Skip' }).press('Enter');
    await expect(preview.locator('main')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(preview.getByRole('button', { name: 'Send' })).toBeFocused();
    await expect(preview.locator('main')).not.toHaveAttribute('tabindex');
  });

  test('a link to the example itself goes to the top', async ({ page }) => {
    const preview = await edit(page, 'components/avatar');
    await page
      .getByLabel('Edit HTML')
      .fill('<div style="height: 3000px"></div><a href="#sizes">Back</a>');
    await preview.getByRole('link', { name: 'Back' }).click();
    await expect.poll(() => preview.locator('html').evaluate((root) => root.scrollTop)).toBe(0);
  });

  test('closes a dialog from a formmethod="dialog" button', async ({ page }) => {
    const preview = await edit(page, 'components/avatar');
    await page
      .getByLabel('Edit HTML')
      .fill('<dialog open><form><button formmethod="dialog">Done</button></form></dialog>');
    await preview.getByRole('button', { name: 'Done' }).click();
    await expect(preview.locator('dialog')).toBeHidden();
  });
});

const TEMPLATES = readdirSync(join(import.meta.dirname, '../../examples/templates'))
  .filter((file) => file.endsWith('.html'))
  .map((file) => basename(file, '.html'));

for (const template of TEMPLATES) {
  test.describe(`template ${template}`, () => {
    /** The page with its web fonts. They come after `load`, and the text they change moves the rest. */
    async function open(page: Page) {
      await page.goto(`./templates/${template}/page.html`);
      await page.evaluate(() => document.fonts.ready);
    }

    test('cuts nothing off on a narrow window', async ({ page }) => {
      await open(page);
      const overflow: Record<string, number> = {};
      // 640 is a 1280 pixel window at 200% zoom, 320 the width WCAG 1.4.10 asks for.
      for (const width of [320, 360, 390, 480, 640, 680, 768, 1024]) {
        await page.setViewportSize({ width, height: 800 });
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        if (over > 0) overflow[width] = over;
      }
      expect(overflow).toEqual({});
    });

    for (const [width, height] of [
      [1280, 800],
      [640, 400],
      [390, 780],
    ] as const) {
      test(`hides no focused control at ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page);
        const hidden: string[] = [];
        for (let stop = 0; stop < 60; stop += 1) {
          await page.keyboard.press('Tab');
          const covered = await page.evaluate(async () => {
            const focused = document.activeElement;
            if (!focused || focused === document.body) return null;
            // Look when the key has been drawn, and press the next one only then: when keys come
            // faster than frames, Safari now and then does not scroll to a text field at all.
            const drawn = () =>
              new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
            const end = performance.now() + 2000;
            while (performance.now() < end) {
              await drawn();
              const box = focused.getBoundingClientRect();
              // A tall field may have its middle covered, as long as a part of it shows
              const seen = [box.top + 4, box.top + box.height / 2, box.bottom - 4].some((y) => {
                const at = document.elementFromPoint(box.x + box.width / 2, y);
                return (
                  at !== null && (focused.contains(at) || focused.closest('label')?.contains(at))
                );
              });
              if (seen) return '';
            }
            return focused.outerHTML.slice(0, 90);
          });
          if (covered === null) break;
          if (covered) hidden.push(covered);
        }
        expect(hidden).toEqual([]);
      });
    }
  });
}

test('the landing page keeps its sections in reach on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('./templates/landing-page/page.html');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const name of ['How it works', 'Pricing', 'Questions']) {
    await expect(nav.getByRole('link', { name })).toBeVisible();
  }
});

test('Enter in a settings field saves, and does not delete the account', async ({ page }) => {
  await page.goto('./templates/settings/page.html');
  await page.evaluate(() => {
    addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const sent = new FormData(form, event.submitter);
      document.body.dataset.sent = [...sent.keys()].join();
    });
  });
  await page.getByLabel('Name', { exact: true }).press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-sent', /name/);
  await expect(page.locator('body')).not.toHaveAttribute('data-sent', /delete/);

  await page.getByText('Delete account').click();
  await page.getByRole('button', { name: 'Delete it for good' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-sent', 'delete');
});
