// Getting around a page: the bar and its menu, tabs, accordion, breadcrumb, pagination, sidebar.
import type postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { component } from './layout-css';

const nav = component('nav');
const tabs = component('tabs');
const accordion = component('accordion');
const breadcrumb = component('breadcrumb');
const pagination = component('pagination');

describe('nav', () => {
  const NARROW = '@media (width <= 768px)';
  const MENU = '.cyber-nav__menu:popover-open';

  it('opens its menu as a popover, under the bar', () => {
    expect(nav.style(MENU)).toMatchObject({
      position: 'fixed',
      display: 'flex',
      // Only the default anchor counts how far it was scrolled
      'position-anchor': '--cyber-nav',
    });
    // The box it may fill ends with the screen, however tall the bar is
    expect(nav.style(MENU, '@supports (position-area: block-end)')).toMatchObject({
      'position-area': 'block-end',
      'max-height': '100%',
      inset: '0',
    });
    // Without anchors nothing says where the bar is: the column of the button stays free
    expect(nav.style(MENU)['inset-inline-end']).toBe('calc(2 * var(--space-sm) + 2.75rem)');
    const bar = nav.style('.cyber-nav:has(> .cyber-nav__menu[popover])');
    expect(bar).toMatchObject({ 'anchor-name': '--cyber-nav', 'anchor-scope': '--cyber-nav' });
    // The narrow layout hides a closed menu, and must not hide an open one
    expect(nav.style('.cyber-nav__menu', NARROW)['display']).toBe('none');
    expect(nav.beats(MENU, '.cyber-nav__menu')).toBe(true);
  });

  it('shows the menu and no button where the browser has no popover', () => {
    const missing = '@supports not selector(:popover-open)';
    expect(nav.style('.cyber-nav__menu[popover]', missing)['display']).toBe('flex');
    expect(nav.style('.cyber-nav__toggle[popovertarget]', missing)['display']).toBe('none');
  });

  it('folds the bars into a cross in all three forms', () => {
    for (const open of [
      '.cyber-nav--open .cyber-nav__toggle-bar',
      '.cyber-nav__toggle[aria-expanded=true] .cyber-nav__toggle-bar',
      '.cyber-nav:has(> .cyber-nav__menu:popover-open) .cyber-nav__toggle-bar',
    ]) {
      expect(nav.style(`${open}:nth-child(2)`, NARROW)['opacity'], open).toBe('0%');
    }
  });

  it('keeps the bars and the marker of the current page in forced colours', () => {
    for (const drawn of ['.cyber-nav__toggle-bar', '.cyber-nav__link::before']) {
      expect(nav.style(drawn, 'forced-colors'), drawn).toMatchObject({
        background: 'ButtonText',
        'forced-color-adjust': 'none',
      });
    }
  });
});

describe('tabs without a script', () => {
  const CHOSEN = '.cyber-tab:has(> :checked)';

  it('show the panel that follows the checked tab, and only that one', () => {
    const shown = '.cyber-tabs--radio > :has(> input:checked) + .cyber-tabs__panel';
    expect(tabs.style('.cyber-tabs__panel')['display']).toBe('none');
    expect(tabs.style(shown)['display']).toBe('block');
  });

  it('do not move the panel under reduced motion, also where the page sets the durations', () => {
    const moving: string[] = [];
    tabs.root.walkDecls('animation', (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (decl.value !== 'none') moving.push(...rule.selectors);
    });
    expect(moving).toHaveLength(3);
    // On the same selector: a plainer one would lose to it
    for (const panel of moving) {
      expect(tabs.style(panel, 'prefers-reduced-motion')['animation'], panel).toBe('none');
    }
  });

  it('put every panel below the row of tabs', () => {
    expect(tabs.style('.cyber-tabs--radio > .cyber-tabs__panel')).toMatchObject({
      flex: '0 0 100%',
      order: '1',
    });
    expect(tabs.style('.cyber-tabs--radio')['flex-wrap']).toBe('wrap');
    // One below the other, 100% would be the height of the box, on top of that of the tabs
    const column = '.cyber-tabs--radio.cyber-tabs--vertical';
    expect(tabs.style(`${column} > .cyber-tabs__panel`)['flex']).toBe('none');
    // Also on small screens, where the strip of the other form scrolls
    expect(tabs.beats('.cyber-tabs--radio', '.cyber-tabs')).toBe(true);
  });

  it('look chosen, focused and disabled like the others', () => {
    expect(tabs.style(CHOSEN)).toEqual(tabs.style('.cyber-tab[aria-selected=true]'));
    expect(tabs.style(CHOSEN, 'forced-colors')['border-color']).toBe('Highlight');
    expect(tabs.style('.cyber-tab:has(> :focus-visible)')['outline']).toBe(
      tabs.style('.cyber-tab:focus-visible')['outline']
    );
    expect(tabs.style('.cyber-tab:has(> :disabled)')['cursor']).toBe('not-allowed');
  });

  it('keep the radio in place for touch and screen readers', () => {
    const input = tabs.style('.cyber-tab > input');
    expect(input).toMatchObject({ position: 'absolute', opacity: '0%', width: '100%' });
    expect(input).not.toHaveProperty('display');
  });
});

it('a tab that is a link takes its look from aria-current, and still turns white with focus', () => {
  const link = '.cyber-tab[aria-current=page]';
  expect(tabs.style(link)).toEqual(tabs.style('.cyber-tab[aria-selected=true]'));
  // As `--active` alone does since 1.0, until the pointer is on it as well
  const focused = `${link}:focus-visible:not(:hover)`;
  expect(tabs.style(focused)['color']).toBe('var(--color-text-primary)');
  expect(tabs.beats(focused, link)).toBe(true);
});

describe('accordion', () => {
  it('sets a heading in the <summary> like the text around it', () => {
    // At the size of the page's headings before
    const heading = '.cyber-accordion__trigger :where(h1, h2, h3, h4, h5, h6)';
    expect(accordion.style(heading)).toEqual({ font: 'inherit', 'letter-spacing': 'inherit' });
  });

  it('breaks a word wider than the section', () => {
    expect(accordion.style('.cyber-accordion__trigger')['overflow-wrap']).toBe('anywhere');
  });

  const OPEN = '.cyber-accordion__item[open]::details-content';
  const CLOSED = '.cyber-accordion__item::details-content';

  it('grows to the height of its content where the browser can', () => {
    const can = '@supports (interpolate-size: allow-keywords)';
    expect(accordion.style(CLOSED, can)).toMatchObject({ 'block-size': '0', overflow: 'clip' });
    const open = accordion.style(OPEN, can);
    // Clipped to the end of the way: menus and focus rings stick out of an open section
    expect(open).toMatchObject({ 'block-size': 'auto', overflow: 'visible' });
    expect(open['transition']).toContain('overflow var(--duration-normal) step-end');
    // Closing starts by clipping: no transition for it there
    expect(accordion.style(CLOSED, can)['transition']).not.toContain('overflow');
  });

  it('does so in one step under reduced motion, which reaches no pseudo-element by itself', () => {
    const attribute = ':is([data-motion=reduce], [data-motion=reduce] *)';
    const still = { transition: 'none' };
    expect(accordion.style(OPEN, 'prefers-reduced-motion')).toEqual(still);
    expect(accordion.style(CLOSED, 'prefers-reduced-motion')).toEqual(still);
    expect(accordion.style(`.cyber-accordion__item${attribute}[open]::details-content`)).toEqual(
      still
    );
  });
});

describe('breadcrumb', () => {
  it('breaks a name wider than the page', () => {
    expect(breadcrumb.style('.cyber-breadcrumb__list')['overflow-wrap']).toBe('anywhere');
  });

  it('--truncate: one line, shared evenly, and the name in use shows whole', () => {
    const roomy = '@container cyber-breadcrumb (width >= 16rem)';
    expect(breadcrumb.style('.cyber-breadcrumb--truncate')).toEqual({
      width: '100%',
      container: 'cyber-breadcrumb/inline-size',
    });
    expect(breadcrumb.style('.cyber-breadcrumb__list', roomy)['flex-wrap']).toBe('nowrap');
    expect(breadcrumb.style('.cyber-breadcrumb__item', roomy)).toMatchObject({
      flex: '1 1 0',
      'max-width': 'max-content',
      'white-space': 'nowrap',
      'text-overflow': 'ellipsis',
    });
    // Not clipped, which would cut the focus ring
    const used = '.cyber-breadcrumb__item:is(:hover, :focus-within)';
    expect(breadcrumb.style(used, roomy)).toMatchObject({ flex: 'none', overflow: 'visible' });
  });
});

describe('pagination', () => {
  it('--collapse: narrow rows keep the ends, the current page and its neighbours', () => {
    // Either mark of the current page, as in the rule that colours it
    const here = ':is([aria-current=page], .cyber-pagination__link--active)';
    const dropped = `.cyber-pagination__list > :not(:first-child, :last-child, :has(${here}), :has(+ * ${here}), :has(${here}) + *)`;
    expect(pagination.style(dropped, '@container cyber-pagination')).toEqual({ display: 'none' });
    expect(pagination.style('.cyber-pagination--collapse')).toMatchObject({
      width: '100%',
      container: 'cyber-pagination/inline-size',
    });
  });
});

describe('sidebar and app', () => {
  it('a disabled row looks disabled', () => {
    for (const state of [':disabled', '[aria-disabled=true]']) {
      expect(component('sidebar').style(`.cyber-sidebar__link${state}`)).toMatchObject({
        opacity: '50%',
        cursor: 'not-allowed',
      });
    }
  });

  it('a word wider than the footer of the app shell breaks', () => {
    expect(component('app').style('.cyber-app__footer')['overflow-wrap']).toBe('anywhere');
  });

  it('the brand stays in one piece on a narrow screen, and breaks when the text is large', () => {
    expect(component('nav').style('.cyber-nav__brand')).not.toHaveProperty('overflow-wrap');
    expect(component('nav').style('.cyber-nav__brand', 'width < 20em')['overflow-wrap']).toBe(
      'anywhere'
    );
  });
});
