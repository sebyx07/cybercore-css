// Content, data and small form components: the behaviour their CSS has to carry on its own, read
// from the compiled rules. What each one looks like is covered by the visual tests.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';
import { specificity } from './css-selectors';

const SCSS = join(__dirname, '../src/scss');
const NAMES = [
  'avatar',
  'chip',
  'kbd',
  'list',
  'dl',
  'timeline',
  'code',
  'meter',
  'rating',
  'file',
  'empty',
  'carousel',
] as const;
type Name = (typeof NAMES)[number];

const bundle = postcss.parse(sass.compile(join(SCSS, 'cybercore.scss')).css);
const modules = Object.fromEntries(
  NAMES.map((name) => [
    name,
    postcss.parse(sass.compile(join(SCSS, 'components', `_${name}.scss`)).css),
  ])
) as Record<Name, postcss.Root>;

interface Found {
  decls: Record<string, string>;
  /** Conditional at-rules around the rule, outermost first, without `@layer`. */
  conditions: string[];
}

/** Every rule of a module that lists exactly this selector. */
function rules(name: Name, selector: string): Found[] {
  const found: Found[] = [];
  modules[name].walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    const conditions: string[] = [];
    for (let node = rule.parent as postcss.Node | undefined; node; node = node.parent) {
      if (node.type !== 'atrule' || (node as postcss.AtRule).name === 'layer') continue;
      conditions.unshift(`@${(node as postcss.AtRule).name} ${(node as postcss.AtRule).params}`);
    }
    const decls: Record<string, string> = {};
    rule.walkDecls((decl) => void (decls[decl.prop] = decl.value));
    found.push({ decls, conditions });
  });
  return found;
}

/** Declarations that apply without any condition, merged in source order. */
function style(name: Name, selector: string): Record<string, string> {
  const plain = rules(name, selector).filter((rule) => rule.conditions.length === 0);
  expect(plain.length, `${selector} in ${name}`).toBeGreaterThan(0);
  return Object.assign({}, ...plain.map((rule) => rule.decls)) as Record<string, string>;
}

describe('content components', () => {
  it.each(NAMES)('%s ships in the default bundle, every class of it', (name) => {
    const classes = new Set<string>();
    modules[name].walkRules((rule) => {
      for (const match of rule.selector.matchAll(/\.cyber-[\w-]+/g)) classes.add(match[0]);
    });
    expect([...classes].some((found) => found.startsWith(`.cyber-${name}`))).toBe(true);
    const shipped = new Set<string>();
    bundle.walkRules((rule) => {
      for (const match of rule.selector.matchAll(/\.cyber-[\w-]+/g)) shipped.add(match[0]);
    });
    expect([...classes].filter((found) => !shipped.has(found))).toEqual([]);
  });

  it.each(NAMES)('%s has no loop to stop: nothing in it animates', (name) => {
    modules[name].walkDecls(/^animation/, (decl) => {
      throw new Error(`${name} animates (${decl.value}): it needs a reduced-motion rule`);
    });
  });

  it.each(NAMES)('%s names no physical side, so RTL needs no copy of it', (name) => {
    modules[name].walkDecls(/^(margin|padding|border|inset)?-?(left|right)$/, (decl) => {
      throw new Error(`${decl.parent?.toString().split('{')[0]}: ${decl.prop}`);
    });
  });

  it('gives every interactive part a visible focus ring', () => {
    const rings: [Name, string][] = [
      ['chip', '.cyber-chip:has(input:focus-visible)'],
      ['chip', '.cyber-chip__remove:focus-visible'],
      ['list', '.cyber-list__item:focus-visible'],
      ['code', '.cyber-code__body:focus-visible'],
      ['rating', '.cyber-rating__item:has(:focus-visible)'],
      ['file', '.cyber-file:focus-visible'],
      ['carousel', '.cyber-carousel__track:focus-visible'],
    ];
    for (const [name, selector] of rings) {
      expect(style(name, selector)['outline'], selector).toMatch(/solid var\(--focus-ring-color/);
    }
  });
});

describe('state without colour', () => {
  // Forced colours repaint backgrounds and drop gradients and shadows. A state drawn with border
  // width survives, so these must differ there.
  it('draws each avatar presence as its own shape', () => {
    const status = '.cyber-avatar__status';
    const shape = (selector: string) => {
      const { border, ...rest } = style('avatar', selector);
      return [
        border ?? '',
        rest['border-width'],
        rest['border-block-width'],
        rest['border-bottom-width'],
      ].join('|');
    };
    const shapes = ['', '--online', '--away', '--busy'].map((state) => shape(`${status}${state}`));
    expect(new Set(shapes).size).toBe(4);
  });

  it('fills finished and failed timeline markers with border', () => {
    for (const state of ['done', 'error']) {
      expect(style('timeline', `.cyber-timeline__item--${state}::after`)['border']).toMatch(
        /^0\.375rem solid/
      );
    }
    expect(style('timeline', '.cyber-timeline__item--error::after')['transform']).toBe('none');
    const current =
      '.cyber-timeline__item[aria-current]:not([aria-current=false], [aria-current=""])';
    expect(style('timeline', `${current}::after`)).toHaveProperty('outline');
  });

  it('fills a checked chip and a rated marker with border', () => {
    const { width } = style('chip', '.cyber-chip input');
    const filled = Number.parseFloat(style('chip', '.cyber-chip input:checked')['border'] ?? '');
    expect(filled * 2).toBeGreaterThanOrEqual(Number.parseFloat(width ?? ''));

    const marker = Number.parseFloat(style('rating', '.cyber-rating__item::before')['width'] ?? '');
    const on = style('rating', '.cyber-rating__item--on::before')['border-width'] ?? '';
    expect(Number.parseFloat(on) * 2).toBeGreaterThanOrEqual(marker);
  });

  it('marks added and removed lines with a sign', () => {
    expect(style('code', '.cyber-code__line--added')['--code-sign']).toContain('+');
    expect(style('code', '.cyber-code__line--removed')['--code-sign']).toContain('-');
    // Four digits, a space, the sign and a space. A longer number moves the code, never covers it
    const number = style('code', '.cyber-code--numbered .cyber-code__line::before');
    expect(number['min-width']).toBe('7ch');
    expect(number).not.toHaveProperty('width');
  });
});

describe('rating', () => {
  it('lights every marker up to the checked radio, and previews the same way', () => {
    const selectors: string[] = [];
    modules.rating.walkRules((rule) => void selectors.push(...rule.selectors));
    const flat = selectors.join('\n');
    expect(flat).toContain('.cyber-rating__item:has(:checked, ~ .cyber-rating__item :checked)');
    expect(flat).toContain('.cyber-rating__item:has(:hover, ~ .cyber-rating__item :hover)');
  });

  it('shows the hovered value instead of the checked one', () => {
    const beyond =
      '.cyber-rating:where(:has(input:hover):not(:has(:focus-visible))) ' +
      '.cyber-rating__item:not(:has(:hover, ~ .cyber-rating__item :hover))::before';
    const plain = style('rating', '.cyber-rating__item::before')['border'] ?? '';
    const emptied = style('rating', beyond);
    expect(emptied['border-width']).toBe(plain.split(' ')[0]);
    expect(emptied['box-shadow']).toBe('none');
    // It has to win over the rule that fills up to the checked radio
    const checked = '.cyber-rating__item:has(:checked, ~ .cyber-rating__item :checked)::before';
    expect(specificity(beyond)).toBeGreaterThanOrEqual(specificity(checked));
  });

  it('wraps a long scale instead of running out of the page', () => {
    expect(style('rating', '.cyber-rating')['flex-wrap']).toBe('wrap');
  });

  it('keeps the native radio over the marker instead of removing it', () => {
    const input = style('rating', '.cyber-rating__item input');
    expect(input).toMatchObject({ position: 'absolute', opacity: '0%', width: '100%' });
    expect(input).not.toHaveProperty('display');
  });
});

describe('avatar', () => {
  // WebKit replaces an <img> that has `content` with that content: an empty portrait
  it('sets no content on the portrait', () => {
    modules.avatar.walkRules((rule) => {
      if (!rule.selectors.includes('.cyber-avatar img')) return;
      rule.walkDecls('content', () => {
        throw new Error('content on .cyber-avatar img blanks the image in Safari');
      });
    });
  });
});

describe('meter', () => {
  // Chrome shows the text inside a <meter> instead of the bar when its appearance is `none`, up to
  // version 129 or so. Its background already turns the native look off, in every browser.
  it('keeps its appearance, or Chrome draws no bar', () => {
    modules.meter.walkDecls(/appearance$/, (decl) => {
      throw new Error(`${decl.toString()} leaves the meter empty in Chrome 111 to 128`);
    });
  });

  it('styles each vendor part in a rule of its own', () => {
    // One unknown pseudo-element makes a browser drop the whole selector list
    const parts: string[] = [];
    modules.meter.walkRules(/::-(webkit|moz)-/, (rule) => {
      expect(rule.selectors, rule.selector).toHaveLength(1);
      parts.push(rule.selector.replace('.cyber-meter', ''));
    });
    expect(parts).toEqual(
      expect.arrayContaining([
        '::-webkit-meter-bar',
        '::-webkit-meter-optimum-value',
        '::-webkit-meter-suboptimum-value',
        '::-webkit-meter-even-less-good-value',
        '::-moz-meter-bar',
        ':-moz-meter-sub-optimum::-moz-meter-bar',
        ':-moz-meter-sub-sub-optimum::-moz-meter-bar',
      ])
    );
  });

  it('paints value and track in system colours when colours are forced', () => {
    const forced = rules('meter', '.cyber-meter').find((rule) =>
      rule.conditions.includes('@media (forced-colors: active)')
    );
    expect(forced?.decls).toMatchObject({
      '--meter-color': 'Highlight',
      '--color-warning': 'Highlight',
      '--color-danger': 'Highlight',
      'forced-color-adjust': 'none',
    });
  });
});

describe('carousel', () => {
  it('keeps every native scroll control behind @supports', () => {
    let controls = 0;
    modules.carousel.walkRules(/::scroll-/, (rule) => {
      let node: postcss.Node | undefined = rule.parent;
      while (node && !(node.type === 'atrule' && (node as postcss.AtRule).name === 'supports')) {
        node = node.parent;
      }
      expect((node as postcss.AtRule | undefined)?.params, rule.selector).toBe(
        'selector(::scroll-marker)'
      );
      controls++;
    });
    expect(controls).toBeGreaterThan(0);
  });

  it('keeps the markers in one row: the browser gives their box no height of its own', () => {
    const group = rules('carousel', '.cyber-carousel__track::scroll-marker-group')[0]?.decls;
    expect(group).not.toHaveProperty('flex-wrap');
    expect(group).toMatchObject({ 'overflow-x': 'auto', 'justify-content': 'safe center' });
    // It scrolls, so without a height of its own nothing of it is left to see
    expect(group).toHaveProperty('height');
  });

  it('tells the current marker by more than its colour', () => {
    const marker = rules('carousel', '.cyber-carousel__slide::scroll-marker')[0]?.decls;
    const current = rules('carousel', '.cyber-carousel__slide::scroll-marker:target-current')[0];
    const bar = (value = '') => Number.parseFloat(value);
    expect(bar(current?.decls['border-top-width'])).toBeGreaterThan(bar(marker?.['border-top']));
  });

  it('pulls the ring of a slide inside the strip, which clips what sticks out', () => {
    const ring = style('carousel', '.cyber-carousel .cyber-carousel__slide > :focus-visible');
    expect(ring['outline-offset']).toMatch(/\* -1\)$/);
  });

  it('works as a plain scroll strip without them', () => {
    const track = style('carousel', '.cyber-carousel__track');
    expect(track).toMatchObject({ 'overflow-x': 'auto', 'scroll-snap-type': 'x mandatory' });
    // The scrollbar is the only visible control there: it may go only where the native ones exist
    expect(track['scrollbar-width']).toBe('thin');
  });

  it('names the arrow buttons in words that a page can translate', () => {
    const button = (side: string) =>
      rules('carousel', `.cyber-carousel__track::scroll-button(${side})`)[0]?.decls['content'];
    expect(button('inline-start')).toMatch(/\/\s*var\(--carousel-prev, "Previous"\)$/);
    expect(button('inline-end')).toMatch(/\/\s*var\(--carousel-next, "Next"\)$/);
  });
});

describe('timeline', () => {
  it('alternates by the width of the timeline, not of the viewport', () => {
    expect(style('timeline', '.cyber-timeline--alternate')['container']).toBe(
      'cyber-timeline/inline-size'
    );
    const queries: string[] = [];
    modules.timeline.walkAtRules(/^(container|media)$/, (rule) => {
      queries.push(`@${rule.name} ${rule.params}`);
    });
    expect(queries).toEqual(['@container cyber-timeline (width >= 30rem)']);
  });
});

describe('file', () => {
  it('stretches the native input over the whole drop area', () => {
    expect(style('file', '.cyber-file-zone .cyber-file')).toMatchObject({
      position: 'absolute',
      height: '100%',
      inset: '0',
    });
    expect(style('file', '.cyber-file')['width']).toBe('100%');
  });
});

describe('contrast', () => {
  const css = bundle.toString();
  const themes = [
    ...new Set([...css.matchAll(/^\s*\[data-theme=([\w-]+)\] \{$/gm)].map((m) => m[1] ?? '')),
  ];
  const page = 'var(--color-bg-primary)';
  // [what, ink, layers under it, minimum]
  const pairs: [string, string, string[], number][] = [
    [
      'initials on their plate',
      'var(--color-accent)',
      ['color-mix(in srgb, var(--color-accent) 14%, var(--color-bg-primary))'],
      4.5,
    ],
    [
      'text on a selected chip',
      'var(--color-text-primary)',
      ['color-mix(in srgb, var(--color-accent) 16%, var(--color-bg-tertiary))'],
      4.5,
    ],
    ['unchecked chip light', 'var(--cyber-chrome-400)', ['var(--color-bg-tertiary)'], 3],
    ['key cap edge', 'var(--cyber-chrome-500)', ['var(--color-bg-elevated)'], 3],
    ['pending timeline marker', 'var(--cyber-chrome-400)', [page], 3],
    ['line numbers', 'var(--cyber-chrome-400)', ['var(--color-bg-inset)'], 4.5],
    [
      'line numbers on a highlighted line',
      'var(--cyber-chrome-400)',
      ['var(--color-bg-inset)', 'color-mix(in srgb, var(--color-accent) 14%, transparent)'],
      4.5,
    ],
    [
      'row meta on the current row',
      'var(--color-text-secondary)',
      [page, 'color-mix(in srgb, var(--color-accent) 14%, transparent)'],
      4.5,
    ],
    [
      'hovered file button in a card',
      'var(--color-accent)',
      ['var(--color-bg-secondary)', 'color-mix(in srgb, var(--color-accent) 10%, transparent)'],
      4.5,
    ],
    ['meter fill against its track', 'var(--color-accent)', ['var(--cyber-chrome-800)'], 3],
    ['meter base line', 'var(--cyber-chrome-500)', [page], 3],
    ['empty rating marker', 'var(--color-accent)', [page], 3],
    ['drop area edge', 'var(--cyber-chrome-400)', [page], 3],
    ['carousel button', 'var(--color-accent)', [page, 'var(--color-accent-soft)'], 4.5],
  ];

  it.each(themes)('holds in every state under data-theme="%s"', (theme) => {
    const tokens = tokensFor(css, [':root', `[data-theme=${theme}]`]);
    for (const [what, ink, layers, minimum] of pairs) {
      expect(contrast(ink, layers, tokens), what).toBeGreaterThanOrEqual(minimum);
    }
  });
});
