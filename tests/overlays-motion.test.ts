// Overlays: how they leave the screen, what a closed one still takes, and what works above others.
// Each partial is compiled on its own and its rules are read back with the at-rules around them.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions, specificity } from './css-selectors';
import { compileModule } from './sass';

const DISCRETE = '@supports (transition-behavior: allow-discrete)';
const TOP_LAYER = '@supports (overlay: auto)';
const INTEREST = '@supports (interest-delay: 0s) and (position-area: top)';

const roots = Object.fromEntries(
  ['modal', 'drawer', 'dropdown', 'tooltip', 'toast', 'command'].map((name) => [
    name,
    postcss.parse(compileModule(`components/${name}`)),
  ])
);

/** What `selector` gets inside exactly these at-rules, innermost first, merged in source order. */
function style(module: string, selector: string, ...inside: string[]): Record<string, string> {
  const found: Record<string, string> = {};
  roots[module]?.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    if (conditions(rule).join(' ') !== inside.join(' ')) return;
    rule.each((node) => {
      if (node.type === 'decl') found[node.prop] = node.value;
    });
  });
  return found;
}

describe('dialog', () => {
  const closed = '.cyber-dialog:not([open])';

  it('leaves as it came, where the browser keeps it in the top layer meanwhile', () => {
    expect(style('modal', closed).display).toBe('none');
    const leaving = style('modal', '.cyber-dialog', TOP_LAYER);
    expect(leaving['transition-behavior']).toBe('allow-discrete');
    for (const property of ['opacity', 'transform', 'display', 'overlay']) {
      expect(leaving.transition, property).toContain(`${property} var(--duration-normal)`);
    }
    expect(style('modal', closed, TOP_LAYER).opacity).toBe('0%');
  });

  it('keeps off the edges of a phone, as the class-toggled one does', () => {
    expect(style('modal', '.cyber-dialog').width).toBe('calc(100% - 2 * var(--space-sm))');
  });

  it('lets clicks through to the page while it leaves', () => {
    expect(style('modal', closed, TOP_LAYER)['pointer-events']).toBe('none');
    expect(style('drawer', '.cyber-drawer:not([open])')['pointer-events']).toBe('none');
  });

  it('fades its backdrop in and out', () => {
    const backdrop = style('modal', '.cyber-dialog::backdrop', TOP_LAYER);
    expect(backdrop.opacity).toBe('0%');
    expect(backdrop['transition-behavior']).toBe('allow-discrete');
    expect(style('modal', '.cyber-dialog[open]::backdrop', TOP_LAYER).opacity).toBe('100%');
    expect(
      style('modal', '.cyber-dialog[open]::backdrop', '@starting-style ', TOP_LAYER).opacity
    ).toBe('0%');
  });
});

describe('dropdown', () => {
  const closed =
    '.cyber-dropdown:not(.cyber-dropdown--open, [open], .cyber-dropdown--css-only:focus-within) > .cyber-dropdown__menu';

  // Only its own menu, or a closed dropdown around it would close an open one
  it('keeps the closed menu inside an open one closed', () => {
    const { opacity, visibility } = style('dropdown', closed);
    expect({ opacity, visibility }).toEqual({ opacity: '0%', visibility: 'hidden' });
    for (const open of [
      '.cyber-dropdown--open .cyber-dropdown__menu',
      '.cyber-dropdown[open] .cyber-dropdown__menu',
      '.cyber-dropdown--css-only:focus-within .cyber-dropdown__menu',
    ]) {
      expect(style('dropdown', open).visibility, open).toBe('visible');
      expect(specificity(closed), open).toBeGreaterThan(specificity(open));
    }
  });

  it('takes no room while closed: an invisible menu still widens and scrolls what is around it', () => {
    expect(style('dropdown', closed, DISCRETE).display).toBe('none');
    const menu = style('dropdown', '.cyber-dropdown__menu');
    expect(menu.transition).toContain('display var(--duration-fast)');
    expect(menu['transition-behavior']).toBe('allow-discrete');
  });

  it('fades the menu of a <details> as well, which skips its contents once it is closed', () => {
    const content = style('dropdown', '.cyber-dropdown::details-content');
    expect(content.transition).toBe('content-visibility var(--duration-fast)');
    expect(content['transition-behavior']).toBe('allow-discrete');
  });
});

describe('tooltip in the top layer', () => {
  const bubble = '.cyber-tooltip__content';

  it('is put beside its button by us alone, not by the defaults of `popover`', () => {
    const { inset, margin, overflow } = style('tooltip', bubble);
    expect(inset).toMatch(/^auto auto calc\(100% \+ .*\) 50%$/);
    expect({ margin, overflow }).toEqual({ margin: '0', overflow: 'visible' });
  });

  it('opens only by interest where the browser knows it: hovering would show it twice', () => {
    const hidden = `${bubble}[popover]:not(:popover-open)`;
    expect(style('tooltip', hidden, INTEREST).display).toBe('none');
    for (const host of [':hover', ':focus-within']) {
      const shown = `.cyber-tooltip:is(:hover, :focus-within) > ${bubble}`;
      expect(style('tooltip', shown).display, host).toBe('block');
      expect(specificity(hidden)).toBeGreaterThanOrEqual(specificity(shown));
    }
  });

  it('flips to the other side where the screen ends', () => {
    const open = style('tooltip', `${bubble}[popover]`, INTEREST);
    expect(open.position).toBe('fixed');
    expect(open['position-try-fallbacks']).toMatch(/flip-block/);
  });
});

describe('command palette', () => {
  it('lights the chosen row from its bar in right-to-left text as well', () => {
    const chosen = '.cyber-command__item[aria-selected=true]';
    expect(style('command', chosen).background).toMatch(/^linear-gradient\(var\(--command-from,/);
    expect(style('command', '.cyber-command:dir(rtl)')['--command-from']).toBe('-90deg');
    expect(style('command', `${chosen}:dir(rtl)::after`).transform).toBe('scaleX(-1)');
  });
});

describe('toast', () => {
  it('leaves when the page sets `hidden` on it', () => {
    const toast = style('toast', '.cyber-toast');
    expect(toast.transition).toContain('display var(--duration-fast)');
    expect(toast['transition-behavior']).toBe('allow-discrete');
    expect(style('toast', '.cyber-toast[hidden]').opacity).toBe('0%');
  });
});

describe('toast region', () => {
  it('stays in its corner as a popover, the way over an open dialog', () => {
    const region = style('toast', '.cyber-toast-region');
    expect(region).toMatchObject({ margin: '0', padding: '0', border: '0', overflow: 'visible' });
    // `popover` sets all four sides to 0
    const sides = Object.keys(region).filter((prop) => prop.startsWith('inset'));
    expect(sides).toEqual(['inset', 'inset-block-end', 'inset-inline-end']);
    expect(region.inset).toBe('auto');
  });

  it('is gone while the popover is closed, and so are the buttons of its toasts', () => {
    expect(style('toast', '.cyber-toast-region[popover]:not(:popover-open)').display).toBe('none');
  });
});
