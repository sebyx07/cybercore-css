// Overlays, navigation and app structure: drawer, popover, command, stepper, sidebar, toolbar,
// segmented, app. Each partial is compiled on its own and its rules are read back with the at-rules
// around them, so a state that loses its selector, its fallback or its preference override fails.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';
import { specificity } from './css-selectors';

const SCSS = join(__dirname, '../src/scss');
const FORCED = '@media (forced-colors: active)';
const MODULES = [
  'drawer',
  'popover',
  'command',
  'stepper',
  'sidebar',
  'toolbar',
  'segmented',
  'app',
] as const;

type ModuleName = (typeof MODULES)[number];

interface Rule {
  selectors: string[];
  /** Enclosing at-rules, outermost first: `@layer components`, `@media (…)`. */
  context: string[];
  declarations: Map<string, string>;
}

function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  postcss.parse(css).walkRules((rule) => {
    const context: string[] = [];
    let node = rule.parent as postcss.Node | undefined;
    for (; node && node.type !== 'root'; node = node.parent) {
      const { name, params } = node as postcss.AtRule;
      context.unshift(`@${name} ${params}`.trim());
    }
    const declarations = new Map<string, string>();
    rule.walkDecls((decl) => void declarations.set(decl.prop, decl.value));
    rules.push({ selectors: rule.selectors, context, declarations });
  });
  return rules;
}

const modules = Object.fromEntries(
  MODULES.map((name) => [name, rulesOf(sass.compile(join(SCSS, `components/_${name}.scss`)).css)])
) as Record<ModuleName, Rule[]>;

/** What `selector` gets inside exactly these at-rules (the layer is implied). */
function style(module: ModuleName, selector: string, ...context: string[]): Map<string, string> {
  const wanted = ['@layer components', ...context].join(' ');
  const found = modules[module].filter(
    (rule) => rule.selectors.includes(selector) && rule.context.join(' ') === wanted
  );
  expect(found.length, `${selector} in ${wanted}`).toBeGreaterThan(0);
  return new Map(found.flatMap((rule) => [...rule.declarations]));
}

describe.each(MODULES)('%s', (name) => {
  it('keeps every rule in the components layer, light enough to override', () => {
    for (const rule of modules[name]) {
      expect(rule.context[0], rule.selectors.join()).toBe('@layer components');
      for (const selector of rule.selectors) {
        expect(selector).not.toMatch(/#/);
        expect(Math.floor(specificity(selector) / 1000), selector).toBeLessThanOrEqual(4);
      }
    }
  });

  it('starts from the theme accent', () => {
    const accents = style(name, `.cyber-${name}`);
    expect(accents.get(`--${name}-accent`)).toBe('var(--color-accent)');
  });

  it('gives :popover-open a rule of its own, so older browsers keep the rest', () => {
    for (const { selectors } of modules[name]) {
      const newer = selectors.filter((selector) => selector.includes(':popover-open'));
      expect([0, selectors.length], selectors.join()).toContain(newer.length);
    }
  });
});

describe('keyboard focus', () => {
  it.each([
    ['sidebar', '.cyber-sidebar__link:focus-visible'],
    ['toolbar', '.cyber-toolbar__button:focus-visible'],
    ['segmented', '.cyber-segmented__option:focus-visible'],
    ['segmented', '.cyber-segmented__option:has(:focus-visible)'],
    ['app', '.cyber-app__toggle:focus-visible'],
  ] as const)('%s: %s draws the ring', (module, selector) => {
    expect(style(module, selector).get('outline')).toMatch(/^var\(--focus-ring-width, 2px\) solid/);
  });

  it('command: the search row lights up, and forced colours outline the input only then', () => {
    expect(style('command', '.cyber-command__search:focus-within').get('box-shadow')).toContain(
      'var(--command-accent,'
    );
    // Forced colours paint a transparent outline: on the unfocused input it would look focused
    expect(style('command', '.cyber-command__input').has('outline')).toBe(false);
    expect(style('command', '.cyber-command__input:focus').get('outline')).toBe(
      '2px solid transparent'
    );
  });
});

describe('forced colours keep the state', () => {
  it.each([
    ['command', '.cyber-command__item[aria-selected=true]', 'border-color'],
    ['stepper', '.cyber-stepper__step[aria-current=step]::before', 'background'],
    ['sidebar', '.cyber-sidebar__link[aria-current=page]', 'border-inline-start'],
    ['toolbar', '.cyber-toolbar__button[aria-pressed=true]', 'border-bottom'],
    ['segmented', '.cyber-segmented__option:has(:checked)', '--segmented-accent'],
    ['segmented', '.cyber-segmented__option[aria-pressed=true]', '--segmented-accent'],
  ] as const)('%s: %s', (module, selector, property) => {
    expect(style(module, selector, FORCED).get(property)).toContain('Highlight');
  });

  it('drawer: a plain edge replaces the painted one', () => {
    expect(style('drawer', '.cyber-drawer', FORCED).get('border')).toContain('CanvasText');
  });
});

describe('drawer', () => {
  it('hides a closed dialog, which its display would otherwise reveal', () => {
    expect(style('drawer', '.cyber-drawer').get('display')).toBe('flex');
    expect(style('drawer', '.cyber-drawer:not([open])').get('display')).toBe('none');
  });

  it('slides from the edge it sits on, mirrored in right-to-left', () => {
    const side = (selector: string) => style('drawer', selector).get('--drawer-side');
    expect(side('.cyber-drawer')).toBe('1');
    expect(side('.cyber-drawer:dir(rtl)')).toBe('-1');
    expect(side('.cyber-drawer--start')).toBe('-1');
    expect(side('.cyber-drawer--start:dir(rtl)')).toBe('1');
    expect(style('drawer', '.cyber-drawer--bottom').get('--drawer-away')).toBe('0 100%');
  });
});

describe('popover', () => {
  it('is hidden only by rules a browser without popover drops', () => {
    const hiding = modules.popover.filter((rule) =>
      ['0', '0%'].includes(rule.declarations.get('opacity') ?? '')
    );
    expect(hiding.length).toBeGreaterThan(0);
    for (const { selectors } of hiding) {
      for (const selector of selectors) expect(selector).toContain(':popover-open');
    }
  });

  it('opens centred, and anchors only where the browser can', () => {
    expect(style('popover', '.cyber-popover:popover-open').get('margin')).toBe('auto');
    // The browser pins an open popover to the window; a position of ours would unpin it
    const unpinned = modules.popover.filter((rule) => rule.declarations.has('position'));
    expect(unpinned.flatMap((rule) => rule.selectors)).toEqual([]);
    const anchored = modules.popover.filter((rule) => rule.declarations.has('position-area'));
    expect(anchored.length).toBe(4);
    for (const { context } of anchored) {
      expect(context).toContain('@supports (position-area: block-end)');
    }
  });

  // Opened by script there may be no button. Beside one, `auto` margins count for nothing, so the gap
  // has to be an inset; older browsers centre the panel in the free area instead
  it('opens centred also where anchors exist but this panel has none', () => {
    const current = '@supports (position-anchor: normal)';
    const panel = style('popover', '.cyber-popover[popover]', current);
    expect(Object.fromEntries(panel)).toEqual({ margin: 'auto', inset: 'var(--popover-gap) 0' });
    for (const side of ['start', 'end']) {
      const beside = style('popover', `.cyber-popover--${side}[popover]`, current);
      expect(Object.fromEntries(beside)).toEqual({ inset: '0 var(--popover-gap)' });
    }
  });

  it('has a place for a panel wider than the room on either side of its button', () => {
    const css = postcss.parse(sass.compile(join(SCSS, 'components/_popover.scss')).css);
    const centred = new Set<string>();
    css.walkAtRules('position-try', (rule) => {
      rule.walkDecls('position-area', ({ value }) => {
        // One axis named: all of the other one is free, and the panel slides along it
        if (value === 'block-end') centred.add(rule.params);
      });
    });
    const tried: string[] = [];
    css.walkDecls('position-try-fallbacks', ({ value }) => {
      tried.push(...value.split(/,\s*/));
    });
    // Chrome ignores a sixth
    expect(tried.length).toBeLessThanOrEqual(5);
    for (const way of ['', 'flip-block ']) {
      const last = tried.findLast(
        (entry) => (entry.startsWith('flip-block') ? 'flip-block ' : '') === way
      );
      expect([...centred].map((name) => way + name)).toContain(last);
    }
  });
});

describe('command', () => {
  it('outranks the dialog surface it sits on, whichever stylesheet loads first', () => {
    // modules/*.min.css can be linked in any order: `.cyber-command` alone would tie `.cyber-dialog`
    const placed = modules.command.filter((rule) => rule.declarations.has('margin-block-start'));
    expect(placed.map((rule) => rule.selectors)).toEqual([['.cyber-command:is(dialog)']]);
  });

  it('hides a group with no visible item and shows the empty state, without script', () => {
    const item = '.cyber-command__item:not([hidden])';
    const display = (selector: string) => style('command', selector).get('display');
    expect(display(`.cyber-command__group:not(:has(> ${item}))`)).toBe('none');
    expect(display('.cyber-command__empty')).toBe('none');
    expect(display(`.cyber-command__list:not(:has(${item})) + .cyber-command__empty`)).toBe(
      'block'
    );
  });
});

describe('stepper', () => {
  it('draws the steps before the current one as done, with a glyph per state', () => {
    const passed = '.cyber-stepper__step:where(:has(~ [aria-current=step]))';
    const glyph = (selector: string) => style('stepper', selector).get('--step-glyph');
    expect(glyph(passed)).toMatch(/^url\(/);
    expect(glyph(passed)).toBe(glyph('.cyber-stepper__step--done'));
    expect(glyph('.cyber-stepper__step--error')).toMatch(/^url\(/);
    expect(glyph('.cyber-stepper__step--error')).not.toBe(glyph(passed));
    for (const selector of [passed, '.cyber-stepper__step--done', '.cyber-stepper__step--error']) {
      expect(style('stepper', `${selector}::before`).get('mask')).toContain('var(--step-glyph)');
    }
    expect(style('stepper', `${passed}::after`).get('border-style')).toBe('solid');
  });

  it.each([
    ['before the current one', [':where(:has(~ [aria-current=step]))']],
    ['that is the current one', [':where([aria-current=step])']],
    ['marked done as well', ['--done']],
  ])('keeps the warning on a failed step %s', (_where, states) => {
    // A step is often in two states at once: resolve the rules of both together
    const block = '.cyber-stepper__step';
    const mine = [block, ...[...states, '--error'].map((state) => `${block}${state}`)];
    const winner = (property: string, pseudo = '') => {
      let best = -1;
      let value: string | undefined;
      for (const { selectors, context, declarations } of modules.stepper) {
        if (context.length > 1 || !declarations.has(property)) continue;
        for (const selector of selectors) {
          if (!mine.some((own) => own + pseudo === selector)) continue;
          if (specificity(selector) >= best) {
            best = specificity(selector);
            value = declarations.get(property);
          }
        }
      }
      return value;
    };
    const failed = style('stepper', `${block}--error`);
    expect(winner('--step-glyph')).toBe(failed.get('--step-glyph'));
    expect(winner('--step-plate')).toBe('var(--color-danger)');
    expect(winner('content', '::before')).toBe('""');
    expect(winner('mask', '::before')).toContain('var(--step-glyph)');
    // The title follows the plate, so it may not be tied to one of the states
    const titles = modules.stepper
      .flatMap((rule) => rule.selectors)
      .filter((selector) => selector.endsWith(' .cyber-stepper__title'));
    const weights = Object.fromEntries(titles.map((title) => [title, specificity(title)]));
    expect(weights[`${block}--error .cyber-stepper__title`]).toBe(
      Math.max(...Object.values(weights))
    );
  });

  it('caps --vertical below the width where the list stops stacking', () => {
    const stacks = modules.stepper.flatMap((rule) => rule.context).find((c) => /container/.test(c));
    const limit = Number(/width < ([\d.]+)rem/.exec(stacks ?? '')?.[1]);
    const cap = Number.parseFloat(
      style('stepper', '.cyber-stepper--vertical').get('max-width') ?? ''
    );
    expect(cap).toBeLessThan(limit);
  });
});

describe('sidebar', () => {
  it('compact: clips the label instead of removing it from the accessible name', () => {
    const labels = modules.sidebar.filter((rule) =>
      rule.selectors.some((s) => s.includes('--compact') && s.includes('__label'))
    );
    expect(labels.some((rule) => rule.declarations.get('clip-path') === 'inset(50%)')).toBe(true);
    for (const { declarations } of labels) {
      expect(declarations.get('display')).not.toBe('none');
      expect(declarations.get('visibility')).not.toBe('hidden');
    }
  });

  it('compact: opens a group under its label, not over it', () => {
    const top = (part: string) =>
      modules.sidebar
        .filter((rule) => rule.selectors.some((s) => s.includes('--compact') && s.endsWith(part)))
        .flatMap(({ declarations }) => declarations.get('top') ?? [])
        .at(-1);
    expect(top('> .cyber-sidebar__list')).toBe('100%');
    expect(top('__list *))')).toBe('0');
  });

  // On a touch screen the first tap already follows the link: a label that waits for hover is
  // never read. There the rail is a sidebar like any other.
  it.each(['sidebar', 'app'] as const)('compact: %s narrows it only where hover exists', (name) => {
    const rail = modules[name].filter((rule) =>
      rule.selectors.some((selector) => selector.includes('--compact'))
    );
    expect(rail.length).toBeGreaterThan(0);
    for (const { selectors, context } of rail) {
      expect(context, selectors.join()).toContain('@media (hover: hover)');
    }
  });
});

describe('app', () => {
  const wide = '@container cyber-app (width >= 48rem)';

  it('shows the toggle only where it can open something', () => {
    expect(style('app', '.cyber-app__toggle').get('display')).toBe('none');
    const shown = style(
      'app',
      '.cyber-app__toggle',
      '@supports selector(:popover-open)',
      '@container cyber-app (width < 48rem)'
    );
    expect(shown.get('display')).toBe('grid');
  });

  it('puts the popover sidebar back into the page from 48rem', () => {
    const sidebar = style('app', '.cyber-app__sidebar', wide);
    expect([sidebar.get('display'), sidebar.get('position')]).toEqual(['block', 'sticky']);
  });

  it('takes the width of the sidebar from --app-sidebar in every state', () => {
    const passedOn = style('app', '.cyber-app__sidebar').get('--sidebar-width');
    expect(passedOn).toBe('var(--app-sidebar, 16rem)');
    // Set on the sidebar itself, it would never see the value of the app around it
    const own = style('sidebar', '.cyber-sidebar');
    expect(own.has('--sidebar-width')).toBe(false);
    expect(own.get('width')).toBe('var(--sidebar-width, 16rem)');
    const compact = style('sidebar', '.cyber-sidebar--compact', '@media (hover: hover)');
    expect(compact.get('--sidebar-width')).toBe('3.5rem');
  });

  it('lets the labels of an icon rail out of the column, and keeps the phone panel scrolling', () => {
    const rail = '.cyber-app__sidebar:has(.cyber-sidebar--compact)';
    expect(style('app', rail, wide, '@media (hover: hover)').get('overflow')).toBe('visible');
    expect(style('app', '.cyber-app__sidebar:popover-open').get('overflow-y')).toBe('auto');
    // Room for the labels, which open beside the rail and would be cut off by the scrolling panel
    expect(style('app', '.cyber-app__sidebar:popover-open').get('min-width')).toBeDefined();
  });

  it('is laid out by its own sidebar, not by the one of an app inside its main', () => {
    for (const { selectors } of modules.app) {
      for (const selector of selectors) {
        const [, inside = '>'] = /__body:has\((.*)\)/.exec(selector) ?? [];
        expect(inside, selector).toMatch(/^>/);
      }
    }
  });

  // A popover stays in the top layer until it closes: widening the window cannot put it back into
  // the grid. It is drawn where the column would be instead, and the column keeps its width.
  it('draws a sidebar that was open when the window widened as the column it will be', () => {
    const open = '.cyber-app__sidebar:popover-open';
    const panel = style('app', open);
    const widened = style('app', open, wide);
    expect(panel.get('position')).toBe('fixed');
    expect(widened.get('inset')).toBe('var(--app-header, 3.75rem) auto auto');
    // Under the header wherever the shell stands: it is as wide as the shell, and sticks like the
    // column. Browsers without anchor positioning drop these and keep the window's corner.
    expect(widened.get('inset-block')).toBe('anchor(outside) auto');
    expect(widened.get('inset-inline')).toBe('anchor(inside) auto');
    // Only the default anchor takes the panel along when the page scrolls
    expect(widened.get('position-anchor')).toBe('--cyber-app');
    expect(style('app', '.cyber-app__header').get('anchor-name')).toBe('--cyber-app');
    expect(style('app', '.cyber-app').get('anchor-scope')).toBe('--cyber-app');
    // Everything the phone panel sets on the box has to be undone
    for (const property of ['border-inline-end', 'min-width', 'height', 'transition']) {
      expect(panel.has(property), property).toBe(true);
      expect(widened.has(property), property).toBe(true);
    }
    expect(style('app', `${open}::backdrop`, wide).get('display')).toBe('none');
    const kept = style('app', '.cyber-app__body:has(> .cyber-app__sidebar:popover-open)', wide);
    expect(kept.get('grid-template-columns')).toMatch(/^var\(--app-sidebar, 16rem\) /);
  });
});

describe('contrast in every theme', () => {
  const css = sass.compile(join(SCSS, 'cybercore.scss')).css;
  const themes = [
    ...new Set([...css.matchAll(/^\s*\[data-theme=([\w-]+)\] \{$/gm)].map((m) => m[1] ?? '')),
  ];
  const tokens = (theme: string, module: ModuleName) =>
    tokensFor(css, [':root', `[data-theme=${theme}]`, `.cyber-${module}`]);
  /** The translucent layer of a `linear-gradient(90deg, bar, tint 0)` or a plain background. */
  const tint = (value = '') =>
    /color-mix\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/.exec(value)?.[0] ?? value;

  it.each(themes)('%s: selected and current text reads on its own tint', (theme) => {
    const pressed = style('toolbar', '.cyber-toolbar__button[aria-pressed=true]');
    const current = style('sidebar', '.cyber-sidebar__link[aria-current=page]::before');
    const secondary = 'var(--color-bg-secondary)';
    expect(
      contrast(
        pressed.get('color') ?? '',
        [secondary, tint(pressed.get('background'))],
        tokens(theme, 'toolbar')
      )
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        'var(--sidebar-accent)',
        [secondary, tint(current.get('background'))],
        tokens(theme, 'sidebar')
      )
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(themes)('%s: plates stand out and their ink reads', (theme) => {
    const done = style('stepper', '.cyber-stepper__step--done').get('--step-plate') ?? '';
    const chosen = style('segmented', '.cyber-segmented__option:has(:checked)').get('color') ?? '';
    // The tick is a hole in the plate: it is as visible as the plate is against the page
    expect(
      contrast(done, ['var(--color-bg-primary)'], tokens(theme, 'stepper'))
    ).toBeGreaterThanOrEqual(3);
    expect(
      contrast(chosen, ['var(--segmented-accent)'], tokens(theme, 'segmented'))
    ).toBeGreaterThanOrEqual(4.5);
  });
});
