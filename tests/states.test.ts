// Rules that hold for every module at once: what an ARIA attribute with the value "false" may
// match, what paper may lose, which panels may scroll. Each block walks all the compiled modules, so
// a new component is covered the day it is added.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { readManifest, ROOT, SCSS } from '../scripts/artifacts/sources.ts';
import { tokensFor } from './css-color';
import { compounds, conditions, specificity } from './css-selectors';

const { modules: MODULES, core: CORE } = readManifest();
const compiled = new Map(
  [...CORE, ...MODULES].map((module) => [
    module,
    postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css),
  ])
);
const rootOf = (module: string) => compiled.get(module) ?? expect.fail(`no module ${module}`);

const layerOf = (node: postcss.Node): string => {
  for (let up = node.parent as postcss.Node | undefined; up; up = up.parent) {
    if (up.type === 'atrule' && (up as postcss.AtRule).name === 'layer') {
      return (up as postcss.AtRule).params;
    }
  }
  return '';
};
const declared = (rule: postcss.Rule, prop: string) =>
  rule.nodes
    .filter((node): node is postcss.Declaration => node.type === 'decl' && node.prop === prop)
    .at(-1)?.value;
const inKeyframes = (rule: postcss.Rule) =>
  conditions(rule).some((name) => name.startsWith('@keyframes'));

describe('ARIA state attributes', () => {
  // `aria-pressed="false"` is how a page says "not pressed", and an empty value means the same: a
  // selector that only asks whether the attribute is there gives both the active look.
  const STATES = ['current', 'selected', 'expanded', 'pressed', 'invalid', 'checked', 'disabled'];

  it.each(STATES)('aria-%s="false" and an empty value never look active', (state) => {
    const attribute = `aria-${state}`;
    const wrong: string[] = [];
    let used = 0;
    for (const [module, root] of compiled) {
      root.walkRules((rule) => {
        for (const selector of rule.selectors) {
          if (!selector.includes(`[${attribute}`)) continue;
          used++;
          if (!selector.includes(`[${attribute}]`)) continue;
          const excluded = new RegExp(
            `\\[${attribute}\\]:not\\(\\[${attribute}=(""|false)\\], ?\\[${attribute}=(""|false)\\]\\)`
          ).exec(selector);
          if (!excluded || excluded[1] === excluded[2]) wrong.push(`${module}: ${selector}`);
        }
      });
    }
    expect(used, `no selector reads ${attribute}: drop it from STATES`).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });

  it('leaves no state attribute out of the list above', () => {
    // Attributes whose bare form is right: any value of aria-sort marks a sortable column
    const known = new Set([...STATES.map((state) => `aria-${state}`), 'aria-sort']);
    const bare = new Set<string>();
    for (const root of compiled.values()) {
      root.walkRules((rule) => {
        for (const [, name = ''] of rule.selector.matchAll(/\[(aria-[a-z]+)\]/g)) bare.add(name);
      });
    }
    expect([...bare].filter((name) => !known.has(name))).toEqual([]);
  });
});

describe('print', () => {
  const sweep = new Map<string, { value: string; weight: number }>();
  rootOf('themes/print').walkRules((rule) => {
    if (!rule.selectors.some((selector) => / \*$/.test(selector) || selector === '*')) return;
    const weight = Math.min(...rule.selectors.map((selector) => specificity(selector)));
    rule.walkDecls((decl) => void sweep.set(decl.prop, { value: decl.value, weight }));
  });

  it.each(['animation', 'filter', 'text-shadow', 'box-shadow'])(
    'drops every %s, also one a utility class sets',
    (prop) => {
      const { value, weight } = sweep.get(prop) ?? expect.fail(`print leaves ${prop} alone`);
      expect(value).toBe('none');
      const survivors: string[] = [];
      for (const [module, root] of compiled) {
        root.walkDecls(prop, (decl) => {
          const rule = decl.parent as postcss.Rule;
          if (decl.value === 'none' || inKeyframes(rule) || layerOf(rule) !== 'utilities') return;
          for (const selector of rule.selectors) {
            // Utilities load after the print rules: a tie goes to the utility
            if (specificity(selector) >= weight) survivors.push(`${module}: ${selector}`);
          }
        });
      }
      expect(survivors).toEqual([]);
    }
  );

  it('prints a knocked out glyph as the glyph: PDF export has no `exclude`', () => {
    // A failed step, an alert and a toast came out as blank plates
    const knocked: string[] = [];
    const printed: string[] = [];
    for (const module of MODULES.filter((name) => name.startsWith('components/'))) {
      rootOf(module).walkRules((rule) => {
        if (declared(rule, 'mask-composite') === 'exclude') knocked.push(...rule.selectors);
        const glyph = /^var\(--[a-z-]+\) center ?\/ ?[\d.]+rem no-repeat$/;
        if (conditions(rule).includes('@media print') && glyph.test(declared(rule, 'mask') ?? '')) {
          printed.push(...rule.selectors);
        }
      });
    }
    expect(printed).toEqual(knocked);
    expect(knocked.length).toBeGreaterThan(3);
  });

  it('prints a marquee as a wrapped list, once', () => {
    const printed = new Map<string, string>();
    rootOf('effects/marquee').walkRules((rule) => {
      if (!conditions(rule).includes('@media print')) return;
      rule.walkDecls((decl) => {
        for (const selector of rule.selectors) printed.set(`${selector} ${decl.prop}`, decl.value);
      });
    });
    expect(Object.fromEntries(printed)).toMatchObject({
      '.cyber-marquee__track width': 'auto',
      '.cyber-marquee__group flex-wrap': 'wrap',
      '.cyber-marquee__group[aria-hidden=true] display': 'none',
    });
  });
});

describe('panels taller than the screen', () => {
  // Fixed to the viewport or hanging from a sticky header, a panel does not move with the page: what
  // sticks out of the screen can only be reached when the panel scrolls itself.
  it.each([
    ['components/popover', '.cyber-popover'],
    ['components/dropdown', '.cyber-dropdown__menu'],
    ['components/modal', '.cyber-modal__body'],
    ['components/command', '.cyber-command__list'],
    ['components/app', '.cyber-app__sidebar:popover-open'],
  ])('%s: %s scrolls', (module, selector) => {
    const style = new Map<string, string>();
    rootOf(module).walkRules((rule) => {
      if (conditions(rule).length > 0 || !rule.selectors.includes(selector)) return;
      rule.walkDecls((decl) => void style.set(decl.prop, decl.value));
    });
    expect(style.get('overflow-y') ?? style.get('overflow')).toBe('auto');
    // A part of a dialog shrinks to it; a panel of its own needs a limit
    if (!/__(body|list)$/.test(selector)) {
      expect(style.get('max-height') ?? style.get('height')).toContain('100dvh');
    }
  });

  it('nothing takes the scrolling away from them outside the wide app layout', () => {
    rootOf('components/app').walkDecls(/^overflow/, (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (decl.value !== 'visible' || rule.selector === '.cyber-app__sidebar') return;
      expect(conditions(rule), rule.selector).toContain('@container cyber-app (width >= 48rem)');
    });
  });

  it('a menu with a submenu gives its scrolling up only where all of it fits', () => {
    const released: postcss.Rule[] = [];
    const heights: string[] = [];
    rootOf('components/dropdown').walkRules(/^\.cyber-dropdown__menu/, (rule) => {
      rule.walkDecls((decl) => {
        if (decl.prop === 'max-height') heights.push(decl.value);
        if (decl.prop === 'overflow' && decl.value === 'visible') released.push(rule);
      });
    });
    expect(heights).toEqual(['calc(100dvh - 6rem)', 'none']);
    expect(released).toHaveLength(1);
    const [rule] = released as [postcss.Rule];
    const screen = Number(/^@media \(height >= (\d+)rem\)$/.exec(conditions(rule).join())?.[1]);
    const [, menu, popover] =
      /:has\(> :nth-child\((\d+)\)\),\s*\[popover\]:has\(> :nth-child\((\d+)\)\)\)$/.exec(
        rule.selector
      ) ?? [];
    // An item with a label of two lines, at the largest size the type and the spacing get
    const largest = (value = '') => {
      const token = /^var\((--[\w-]+)\)/.exec(value)?.[1] ?? expect.fail(value);
      return Number(/, ([\d.]+)rem\)$/.exec(tokens.get(token) ?? '')?.[1]);
    };
    const tokens = tokensFor(sass.compileString('@use "core";', { loadPaths: [SCSS] }).css, [
      ':root',
    ]);
    const item = styleOfSelector('components/dropdown', '.cyber-dropdown__item');
    const lineHeight = Number(styleOfSelector('core/base', 'body')['line-height']);
    const row = 2 * largest(item['font-size']) * lineHeight + 2 * largest(item['padding']);
    expect(row).toBeGreaterThan(3.5);
    // The padding and border of the menu; for a popover its gap as well
    const frame = 0.75;
    // Under a bar at the top of the screen, and on the larger side of a button in the middle of it
    expect((Number(menu) - 1) * row + frame).toBeLessThanOrEqual(screen - 6);
    expect((Number(popover) - 1) * row + frame + 0.5).toBeLessThanOrEqual((screen - 2.75) / 2);
    // An open submenu or tooltip must not decide: the menu would jump back to its top
    expect(rule.selector).not.toMatch(/open|:hover|:focus/);
  });

  it('a <form> around the parts of a dialog does not stop its body from scrolling', () => {
    const contents: string[] = [];
    rootOf('components/modal').walkDecls('display', (decl) => {
      if (decl.value === 'contents') contents.push(...(decl.parent as postcss.Rule).selectors);
    });
    for (const host of ['.cyber-modal__dialog', '.cyber-dialog', '.cyber-drawer']) {
      expect(contents.join()).toContain(host);
    }
    expect(contents.every((selector) => selector.includes('> form'))).toBe(true);
  });
});

describe('classes of two modules on one element', () => {
  // With one stylesheet per module the page picks the load order. Every pair the documentation puts
  // on one element has to come out the same in both.
  const owners = new Map<string, Set<string>>();
  for (const module of MODULES) {
    rootOf(module).walkRules((rule) => {
      for (const [, name = ''] of rule.selector.matchAll(/\.(cyber-[\w-]+)/g)) {
        owners.set(name, (owners.get(name) ?? new Set()).add(module));
      }
    });
  }

  const documents = [
    readFileSync(join(ROOT, 'llms.txt'), 'utf8'),
    ...MODULES.map((module) =>
      readFileSync(join(SCSS, module.replace('/', '/_') + '.scss'), 'utf8')
    ),
  ];
  const documented = new Set(
    documents
      .flatMap((text) => [...text.matchAll(/<(\w+) class="([^"]*)"/g)])
      .map(([, tag = '', classes = '']) =>
        [tag, ...classes.split(/\s+/).filter((name) => owners.has(name))].join(' ')
      )
  );
  documented.add('button cyber-btn cyber-tooltip');
  documented.add('button cyber-toolbar__button cyber-tooltip');
  documented.add('section cyber-card cyber-reveal');

  /** The value of every property on `<tag class="…">`, plain and in each at-rule and state. */
  function styleOf(tag: string, classes: string[], modules: string[]): Map<string, string> {
    const winners = new Map<string, { value: string; weight: number }>();
    const own = new Set([...classes.map((name) => `.${name}`), `:is(${tag})`]);
    for (const module of modules) {
      rootOf(module).walkRules((rule) => {
        if (inKeyframes(rule)) return;
        for (const selector of rule.selectors) {
          const [subject = [], ...rest] = compounds(selector);
          if (rest.length > 0 || !subject.some((simple) => own.has(simple))) continue;
          const state = subject.filter((simple) => !own.has(simple));
          if (state.some((simple) => simple.startsWith('.'))) continue;
          const weight = specificity(selector);
          rule.walkDecls((decl) => {
            const key = [layerOf(rule), ...conditions(rule), ...state, decl.prop].join(' ');
            if (weight >= (winners.get(key)?.weight ?? 0)) {
              winners.set(key, { value: decl.value, weight });
            }
          });
        }
      });
    }
    return new Map([...winners].map(([key, { value }]) => [key, value]));
  }

  const pairs = [...documented].flatMap((entry) => {
    const [tag = '', ...classes] = entry.split(' ');
    const modules = MODULES.filter((module) =>
      classes.some((name) => owners.get(name)?.has(module))
    );
    return modules.length > 1 ? [{ name: classes.join(' + '), tag, classes, modules }] : [];
  });

  it('finds the pairs', () => {
    expect(pairs.map(({ name }) => name)).toContain('cyber-dialog + cyber-command');
  });

  it.each(pairs)('$name looks the same in either order', ({ tag, classes, modules }) => {
    const reversed = Object.fromEntries(styleOf(tag, classes, [...modules].reverse()));
    expect(reversed).toEqual(Object.fromEntries(styleOf(tag, classes, modules)));
  });
});

/** Unconditional declarations of the rules that list exactly `selector`, merged in source order. */
function styleOfSelector(module: string, selector: string): Record<string, string> {
  const style: Record<string, string> = {};
  rootOf(module).walkRules((rule) => {
    if (conditions(rule).length > 0 || !rule.selectors.includes(selector)) return;
    rule.walkDecls((decl) => void (style[decl.prop] = decl.value));
  });
  return style;
}

describe('the hidden attribute', () => {
  it('hides everything, whatever display a component or a utility sets', () => {
    const hiding: { selector: string; layer: string }[] = [];
    rootOf('core/reset').walkDecls('display', (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (decl.value === 'none') hiding.push({ selector: rule.selector, layer: layerOf(rule) });
    });
    // `until-found`, in any case, is laid out by the browser, which has to be able to show it
    expect(hiding).toEqual([
      { selector: '[hidden]:not([hidden=until-found i])', layer: 'utilities' },
    ]);
    const shown: string[] = [];
    for (const module of MODULES.filter((name) => name.startsWith('utilities/'))) {
      rootOf(module).walkDecls('display', (decl) => {
        const { selectors } = decl.parent as postcss.Rule;
        shown.push(
          ...selectors.filter((one) => specificity(one) >= specificity(hiding[0]!.selector))
        );
      });
    }
    expect(shown).toEqual([]);
  });
});

describe('links without a class', () => {
  it('take the link tokens at no specificity, so any rule of a component or a page wins', () => {
    const found = new Map<string, string>();
    rootOf('core/base').walkDecls('color', (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (!/\ba\b/.test(rule.selector)) return;
      expect(specificity(rule.selector), rule.selector).toBe(0);
      expect(rule.selector).toContain(':not([class])');
      found.set(decl.value, conditions(rule).join());
    });
    expect([...found]).toEqual([
      ['var(--color-link)', ''],
      ['var(--color-link-hover)', '@media (hover: hover)'],
    ]);
  });
});

describe('links on a tint or a fill of the component', () => {
  // The accent on a badge filled with the accent is invisible
  it.each([
    ['components/badges', '.cyber-badge a:not([class])'],
    ['components/terminal', '.cyber-terminal__title a:not([class])'],
    ['effects/hologram', '.cyber-hologram a:not([class])'],
  ])('%s: %s takes the ink of the text around it', (module, selector) => {
    expect(styleOfSelector(module, selector)['color']).toBe('inherit');
  });
});

describe('long words', () => {
  // The page hides its horizontal overflow, so the end of a word that sticks out is gone for good
  it('break in running text', () => {
    const body: string[] = [];
    rootOf('core/base').walkRules('body', (rule) =>
      rule.walkDecls('overflow-wrap', (decl) => void body.push(decl.value))
    );
    expect(body).toEqual(['break-word']);
  });

  // A flex or grid item is at least as wide as its longest word unless it may break "anywhere".
  // These are the slots that hold what users type: names, paths, addresses, search terms.
  it.each([
    ['components/stepper', '.cyber-stepper__step'],
    ['components/sidebar', '.cyber-sidebar'],
    ['components/toolbar', '.cyber-toolbar__button'],
    ['components/list', '.cyber-list__body'],
    ['components/list', '.cyber-list__trail'],
    ['components/dl', '.cyber-dl dd'],
    ['components/code', '.cyber-code__header'],
    ['components/command', '.cyber-command__item'],
    ['components/dropdown', '.cyber-dropdown__item'],
  ])('%s: break in %s', (module, selector) => {
    const style = styleOfSelector(module, selector);
    expect(style['overflow-wrap']).toBe('anywhere');
    expect(style).not.toHaveProperty('white-space');
  });

  // The other side of it: such a box may be squeezed to one letter by a tight table cell
  it.each([
    ['components/segmented', '.cyber-segmented__option'],
    ['components/chip', '.cyber-chip'],
    ['components/empty', '.cyber-empty'],
    ['components/file', '.cyber-file-zone'],
  ])('%s: keep the words of %s whole', (module, selector) => {
    expect(styleOfSelector(module, selector)).not.toHaveProperty('overflow-wrap');
  });

  it('break a file name in the header of a code block, and not the button beside it', () => {
    // Every other element breaks "anywhere" with the header: the first one may be the title
    const kept = '.cyber-code__header > :is(button, :only-child, * + *)';
    expect(styleOfSelector('components/code', kept)).toEqual({
      'max-width': '100%', // the most the longest word may ask for
      'overflow-wrap': 'break-word',
    });
    rootOf('components/code').walkDecls('overflow-wrap', (decl) => {
      const { selector } = decl.parent as postcss.Rule;
      expect(decl.value, selector).toBe(selector === kept ? 'break-word' : 'anywhere');
    });
  });

  it('fold a segmented option when even a row of its own is too narrow', () => {
    const option = styleOfSelector('components/segmented', '.cyber-segmented__option');
    expect(option).not.toHaveProperty('white-space');
    // `auto`: options go to the next row before a label folds. `min-width`: the last resort
    expect(option).toMatchObject({ flex: '1 1 auto', 'min-width': '0' });
    // Bare text in a flex box is never narrower than its longest word; in this column it is
    const text = styleOfSelector('components/segmented', '.cyber-segmented__option:not(:has(svg))');
    expect(text).toMatchObject({ display: 'grid', 'grid-template-columns': '100%' });
  });

  // `100%` of a box of its own width, where `1fr` would grow with the word
  it.each([
    ['components/empty', '.cyber-empty'],
    ['components/file', '.cyber-file-zone'],
  ])('%s: the column of %s is as wide as the box', (module, selector) => {
    expect(styleOfSelector(module, selector)['grid-template-columns']).toBe('100%');
  });

  it('have room at 200% text: what stands beside them moves to a line of its own', () => {
    const list = (selector: string) => styleOfSelector('components/list', selector);
    expect(list('.cyber-list__item')['flex-wrap']).toBe('wrap');
    expect(list('.cyber-list__body')['flex']).toBe('1 1 6rem');
    const modal = (selector: string) => styleOfSelector('components/modal', selector);
    expect(modal('.cyber-modal__header')['flex-wrap']).toBe('wrap-reverse');
    expect(modal('.cyber-modal__title')['flex']).toBe('1 1 min-content');
  });
});

describe('boxes that measure themselves', () => {
  it('take their width from the parent: contents of a container count for nothing', () => {
    const containers: [string, string][] = [];
    for (const module of MODULES) {
      rootOf(module).walkDecls(/^container(-type)?$/, (decl) => {
        if (!decl.value.includes('inline-size')) return;
        for (const selector of (decl.parent as postcss.Rule).selectors) {
          containers.push([module, selector]);
        }
      });
    }
    expect(containers.length).toBeGreaterThan(2);
    // Without a width, one in a flex row or a centred grid is 0 pixels wide
    for (const [module, selector] of containers) {
      const { width } = styleOfSelector(module, selector);
      expect(width, `${module}: ${selector}`).toBe('100%');
    }
  });
});

describe('an element without its block around it', () => {
  // `<details class="cyber-accordion__item">` alone is good markup, but its focus ring took the
  // colour from a property that only `.cyber-accordion` declares: no value, no ring.
  it.each(MODULES)('%s: falls back to the defaults of the block', (module) => {
    const text = (value: string) => value.replace(/\s+/g, ' ');
    const defaults = new Map<string, Map<string, string>>();
    rootOf(module).walkDecls(/^--/, (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (conditions(rule).length > 0) return;
      for (const selector of rule.selectors) {
        if (!/^\.cyber-[a-z]+(-[a-z]+)*$/.test(selector)) continue;
        const own = defaults.get(selector) ?? new Map<string, string>();
        defaults.set(selector, own.set(decl.prop, text(decl.value)));
      }
    });
    /** What the block of an element declares, or else the one block of the module that does. */
    const defaultOf = (block: string, name: string) =>
      defaults.get(block)?.get(name) ??
      [...defaults.values()].find((own) => own.has(name))?.get(name);
    const missing: string[] = [];
    rootOf(module).walkDecls((decl) => {
      const rule = decl.parent as postcss.Rule;
      if (rule.type !== 'rule' || inKeyframes(rule)) return;
      for (const selector of rule.selectors) {
        const classes = compounds(selector)
          .flat()
          .filter((simple) => simple.startsWith('.cyber-'));
        const element = compounds(selector)
          .at(-1)
          ?.find((simple) => /^\.cyber-.*__/.test(simple));
        if (!element) continue;
        const block = element.replace(/__.*/, '');
        // Named in the selector, so it is there
        if (classes.some((name) => name.split('--')[0] === block)) continue;
        const own = styleOfSelector(module, element);
        for (const [, name = '', end] of decl.value.matchAll(/var\((--[\w-]+)([,)])/g)) {
          const value = defaultOf(block, name);
          if (value === undefined || name in own) continue;
          if (end === ')') missing.push(`${selector} { ${decl.prop} } reads ${name}`);
          else expect(text(decl.value), selector).toContain(`var(${name}, ${value})`);
        }
      }
    });
    expect(missing).toEqual([]);
  });
});

describe('text direction', () => {
  it('is read from the element, not only from an ancestor that says so', () => {
    const missed: string[] = [];
    for (const module of MODULES) {
      rootOf(module).walkRules((rule) => {
        for (const selector of rule.selectors) {
          // `dir` may sit on the component itself, or be turned back inside a right-to-left page
          if (/(^| )\[dir=["']?rtl["']?\] /.test(selector.replace(/:(is|not)\(.*\)/, ''))) {
            missed.push(`${module}: ${selector}`);
          }
        }
      });
    }
    expect(missed).toEqual([]);
  });

  it('is the browser’s own answer, and the attribute only where there is none', () => {
    // Attributes cannot tell which of several nested directions is the nearest one
    const direct = new Set<string>();
    const guessed: string[] = [];
    for (const module of MODULES) {
      rootOf(module).walkRules((rule) => {
        const text = (selector: string) => `${module} ${selector} {${rule.nodes.join(';')}}`;
        for (const selector of rule.selectors) {
          if (selector.includes(':dir(rtl)')) direct.add(text(selector.replace(':dir(rtl)', '')));
          if (!/\[dir=/.test(selector)) continue;
          expect(conditions(rule), selector).toEqual(['@supports not selector(:dir(rtl))']);
          guessed.push(text(compounds(selector).at(-1)?.[0] ?? ''));
        }
      });
    }
    expect(guessed.length).toBeGreaterThan(1);
    // A drawer that comes from the wrong side is more than a detail
    for (const name of ['.cyber-drawer', '.cyber-drawer--start']) {
      expect(guessed.join()).toContain(`components/drawer ${name} {`);
    }
    expect(guessed.filter((rule) => !direct.has(rule))).toEqual([]);
  });
});

describe('the cut-corner frame', () => {
  // The frame reads its settings from custom properties, which children inherit: a badge in an alert
  // drew the alert's accent bar, and one in a hovered button was filled with the button's colour.
  it('takes nothing from a frame around it', () => {
    const inherited: string[] = [];
    let hosts = 0;
    for (const module of MODULES) {
      const framed = new Map<string, Set<string>>();
      rootOf(module).walkDecls((decl) => {
        const rule = decl.parent as postcss.Rule;
        if (decl.prop.startsWith('--') || conditions(rule).length > 0) return;
        for (const [, name = ''] of decl.value.matchAll(/var\((--frame-[\w-]+)/g)) {
          for (const selector of rule.selectors) {
            const host = selector.replace('::before', '');
            framed.set(host, (framed.get(host) ?? new Set()).add(name));
          }
        }
      });
      for (const [host, names] of framed) {
        hosts++;
        const own = styleOfSelector(module, host);
        for (const name of names) if (!(name in own)) inherited.push(`${host} ${name}`);
      }
    }
    expect(hosts).toBeGreaterThan(9);
    expect(inherited).toEqual([]);
  });

  it('comes to the front while something inside it is open', () => {
    // Each frame is a stacking context: the next card would cover a menu that hangs out of this one
    for (const module of ['components/cards', 'components/toolbar', 'components/alerts']) {
      const raised: string[] = [];
      rootOf(module).walkDecls('z-index', (decl) => {
        const { selector } = decl.parent as postcss.Rule;
        if (decl.value.startsWith('var(--z-dropdown')) raised.push(selector);
      });
      expect(raised.join(), module).toMatch(
        /:has\(.*\.cyber-dropdown--open.*\.cyber-tooltip:hover/s
      );
    }
  });
});

describe('the tooltip', () => {
  it('raises its host over an open menu further down the page, and under a sticky bar', () => {
    const raised: string[] = [];
    rootOf('components/tooltip').walkDecls('z-index', ({ value, parent }) => {
      if (value.includes('--z-dropdown'))
        raised.push(`${(parent as postcss.Rule).selector} ${value}`);
    });
    expect(raised).toEqual([
      '.cyber-tooltip:is(:hover, :focus-visible, :focus-within) calc(var(--z-dropdown, 50) + 1)',
    ]);
  });
});

describe('selected and hovered at once', () => {
  it.each(MODULES.filter((name) => name.startsWith('components/')))(
    '%s: hovering does not take the selected look away',
    (module) => {
      const SELECTED =
        /\[aria-(current|selected|pressed|checked)(=(page|step|true))?\]|:has\(:checked\)|--active/;
      interface Entry {
        selector: string;
        order: number;
        value: string;
      }
      const hovered = new Map<string, Entry[]>();
      const selected = new Map<string, Entry[]>();
      let order = 0;
      rootOf(module).walkRules((rule) => {
        const asked = conditions(rule).filter((name) => !name.includes('hover: hover'));
        if (asked.length > 0) return;
        for (const selector of rule.selectors) {
          const subject = compounds(selector).at(-1) ?? [];
          const element = subject.find((simple) => simple.startsWith('.cyber-'));
          const pseudo = subject.find((simple) => simple.startsWith('::')) ?? '';
          const isSelected = SELECTED.test(selector);
          const isHovered = selector.includes(':hover');
          if (!element || isSelected === isHovered || compounds(selector).length > 1) continue;
          rule.each((node) => {
            if (node.type !== 'decl') return;
            const key = `${element}${pseudo} ${node.prop}`;
            const list = isSelected ? selected : hovered;
            const entry = { selector, order: order++, value: node.value };
            list.set(key, [...(list.get(key) ?? []), entry]);
          });
        }
      });
      const lost: string[] = [];
      for (const [key, states] of selected) {
        for (const state of states) {
          for (const hover of hovered.get(key) ?? []) {
            const gap = specificity(hover.selector) - specificity(state.selector);
            if (
              hover.value !== state.value &&
              (gap > 0 || (gap === 0 && hover.order > state.order))
            ) {
              lost.push(`${key}: ${hover.selector} beats ${state.selector}`);
            }
          }
        }
      }
      expect(lost).toEqual([]);
    }
  );
});

describe('paper', () => {
  it('prints the fills of components, and leaves those of the page to the browser', () => {
    // Browsers drop backgrounds in print, or paint them white: a chosen option was white on white,
    // and whatever lay below a painted ::before was blank
    const adjust: Record<string, string> = {};
    rootOf('themes/print').walkDecls('print-color-adjust', (decl) => {
      adjust[(decl.parent as postcss.Rule).selector] = decl.value;
    });
    expect(adjust).toEqual({ '*': 'economy', '[class*=cyber-]': 'exact' });
  });

  it('cannot be scrolled: every scrolling box opens up', () => {
    const scrolling = new Set<string>();
    const opened = new Set<string>();
    for (const module of [...CORE, ...MODULES.filter((name) => name.startsWith('components/'))]) {
      rootOf(module).walkDecls(/^overflow(-[xy])?$/, (decl) => {
        const rule = decl.parent as postcss.Rule;
        for (const selector of rule.selectors) {
          if (conditions(rule).includes('@media print')) {
            if (decl.value === 'visible') opened.add(selector);
          } else if (/auto|scroll/.test(decl.value)) scrolling.add(selector);
        }
      });
    }
    // Menus, side panels and dialogs lie over the page; tabs and slide markers are controls
    const CONTROLS = /dropdown|popover|command|sidebar|modal|tabs|::scroll-/;
    const content = [...scrolling].filter((selector) => !CONTROLS.test(selector));
    expect(content.length).toBeGreaterThan(3);
    expect(content.filter((selector) => !opened.has(selector))).toEqual([]);
  });
});

describe('a focus ring in forced colours', () => {
  // `forced-color-adjust: none` keeps every colour of the element, the one of its ring included
  it.each(MODULES)('%s: is a system colour where the element keeps its own', (module) => {
    const ringed = new Set<string>();
    rootOf(module).walkRules(/:focus-visible/, (rule) => {
      if (!declared(rule, 'outline')) return;
      for (const selector of rule.selectors) {
        const last = compounds(selector).at(-1) ?? [];
        if (!last.some((name) => name.startsWith('::'))) {
          for (const name of last) if (name.startsWith('.cyber-')) ringed.add(name);
        }
      }
    });
    rootOf(module).walkDecls('forced-color-adjust', (decl) => {
      const rule = decl.parent as postcss.Rule;
      for (const selector of rule.selectors) {
        const last = compounds(selector).at(-1) ?? [];
        if (last.some((name) => name.startsWith('::'))) continue;
        if (!last.some((name) => ringed.has(name))) continue;
        expect(declared(rule, '--focus-ring-color'), selector).toBe('CanvasText');
      }
    });
  });
});

describe('icons in forced colours', () => {
  it('take the system colour of their text: a colour on the <svg> itself is kept', () => {
    const kept: string[] = [];
    for (const module of MODULES) {
      const forced = new Set<string>();
      const coloured = new Set<string>();
      rootOf(module).walkDecls('color', (decl) => {
        const rule = decl.parent as postcss.Rule;
        for (const selector of rule.selectors.filter((one) => /[ >]svg$/.test(one))) {
          const isForced = conditions(rule).some((name) => name.includes('forced-colors'));
          (isForced ? forced : coloured).add(selector);
        }
      });
      for (const selector of coloured) if (!forced.has(selector)) kept.push(selector);
    }
    expect(kept).toEqual([]);
  });
});

describe('patterns', () => {
  // Firefox (seen in 159) misplaces the stops of a repeating gradient that has a color-mix() in it:
  // rulers and hatching vanish, rings fill up. An accent may be a color-mix() as well, so a
  // repeating gradient takes literal colours only; for anything else, tile a plain gradient.
  it('repeat a gradient of literal colours only', () => {
    const risky: string[] = [];
    for (const module of MODULES) {
      rootOf(module).walkDecls((decl) => {
        for (const [, start = ''] of decl.value.matchAll(/repeating-[a-z]+-gradient(\(.*)/gs)) {
          let depth = 0;
          let end = 0;
          do {
            if (start[end] === '(') depth++;
            if (start[end] === ')') depth--;
            end++;
          } while (depth > 0 && end < start.length);
          const stops = start.slice(0, end).replaceAll('var(--meter-cell)', '');
          if (/color-mix\(|var\(--/.test(stops)) {
            risky.push(`${module}: ${(decl.parent as postcss.Rule).selector} { ${decl.prop} }`);
          }
        }
      });
    }
    expect(risky).toEqual([]);
  });
});
