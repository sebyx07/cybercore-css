// Text on a tint of its own colour: 15% of a hue under text in that hue costs most of a WCAG step,
// and magenta and scarlet have none to spare. This file finds the pairings itself: for every
// element of every component, in every state and colour modifier, it stacks the fills the CSS paints
// behind the text and measures it in every theme, on the page and inside a card.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { readManifest, SCSS } from '../scripts/artifacts/sources.ts';
import { contrast, contrastOf, resolveColour, tokensFor } from './css-color';
import { compounds, conditions, specificity, withBase } from './css-selectors';

const COMPONENTS = readManifest().modules.filter((name) => name.startsWith('components/'));
const THEMES = ['cyan', 'magenta', 'acid', 'amber', 'violet', 'ice', 'scarlet'];
/** Where a component may sit: any surface of the page. A fill of its own goes on top. */
const SURFACES = ['primary', 'secondary', 'tertiary', 'elevated'].map(
  (name) => `var(--color-bg-${name})`
);
const AA_TEXT = 4.5;
const AA_GRAPHIC = 3;
/** Icons, markers and the × of a button: graphics, not text. */
const GRAPHIC = /__(icon|dot|cursor|status|chevron|remove|close)$|cyber-spinner|cyber-skeleton/;
/** Elements that always lie on the fill of another element of their component: menu, panel. */
const LIES_ON: Record<string, string> = {
  '.cyber-dropdown__item': 'var(--color-bg-secondary)',
  '.cyber-accordion__trigger': 'var(--color-bg-secondary)',
};
/** Deliberately unreadable: disabled (exempt in WCAG 1.4.3), or a label hidden while loading. */
const EXEMPT = /disabled|--loading|aria-busy/;
/** On, chosen or here: states that put a tint of the accent under text in the accent. */
const CHOSEN = /aria-(pressed|selected|current|checked)|:checked|--(active|on)\b|row-selected/;

const core = sass.compileString('@use "core";', { loadPaths: [SCSS] }).css;
const themes = new Map(
  THEMES.map((theme) => [theme, tokensFor(core, [':root', `[data-theme=${theme}]`])])
);

type Declarations = Map<string, string>;
/** An element in one state, with its two pseudo-elements. */
type Look = Record<'own' | '::before' | '::after', Declarations>;
/** Every selector that ends in the element, without its pseudo-element; the bare class is the base. */
type Part = Map<string, Look>;

const newLook = (): Look => ({ own: new Map(), '::before': new Map(), '::after': new Map() });
const elementOf = (simple: string[]) =>
  simple.find((name) => name.startsWith('.cyber-'))?.replace(/--.*$/, '');

/** The elements of a module, by class. */
function partsOf(module: string): Map<string, Part> {
  const parts = new Map<string, Part>();
  const root = postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css);
  root.walkRules((rule) => {
    if (conditions(rule).some((name) => !name.includes('hover'))) return;
    for (const selector of rule.selectors) {
      const subject = compounds(selector).at(-1) ?? [];
      const inner = subject.includes('::file-selector-button') ? '::file-selector-button' : '';
      const element = `${elementOf(subject) ?? ''}${inner}`;
      const pseudo = (!inner && subject.find((simple) => simple.startsWith('::'))) || 'own';
      if (!element || !(pseudo in newLook())) continue;
      const part = parts.get(element) ?? new Map<string, Look>([[element, newLook()]]);
      parts.set(element, part);
      const state = selector.replace(/::(before|after)$/, '');
      const look = part.get(state) ?? newLook();
      part.set(state, look);
      rule.each((node) => {
        if (node.type === 'decl') look[pseudo as keyof Look].set(node.prop, node.value);
      });
    }
  });
  return parts;
}

const merge = (...maps: (Declarations | undefined)[]): Declarations =>
  new Map(maps.flatMap((map) => [...(map ?? [])]));
const mergeLooks = (...looks: (Look | undefined)[]): Look => ({
  own: merge(...looks.map((look) => look?.own)),
  '::before': merge(...looks.map((look) => look?.['::before'])),
  '::after': merge(...looks.map((look) => look?.['::after'])),
});

/** Every colour in a background value: the stops of a gradient count one by one. */
function coloursIn(value: string, tokens: Declarations): string[] {
  const found: string[] = [];
  const pattern = /color-mix\(|var\(|#[\da-f]{3,6}\b|\btransparent\b/gi;
  for (let match = pattern.exec(value); match; match = pattern.exec(value)) {
    let end = pattern.lastIndex;
    if (match[0].endsWith('(')) {
      for (let depth = 1; depth > 0; end++)
        depth += value[end] === '(' ? 1 : value[end] === ')' ? -1 : 0;
      pattern.lastIndex = end;
    }
    const colour = value.slice(match.index, end);
    // A bar a few pixels wide at the edge of a gradient, or a cut corner, not what the text is on
    if (/^ ([0-4](\.\d+)?px\b|calc\(0\.\d+rem \* var\(--cut-scale)/.test(value.slice(end)))
      continue;
    try {
      resolveColour(colour, tokens);
      found.push(colour);
    } catch {
      // A length or an image, not a colour
    }
  }
  return found;
}

/** The last layer of a background is the one that covers the box; those above it are drawings. */
function lastLayer(value: string): string {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++;
    else if (value[i] === ')') depth--;
    else if (value[i] === ',' && depth === 0) start = i + 1;
  }
  return value.slice(start);
}

/** What one box paints over its whole area. */
function fillsOf(style: Declarations, tokens: Declarations): string[] {
  const background = style.get('background');
  // A line across the box, not a fill
  if (/\/ ?(100% 1px|1px 100%)/.test(lastLayer(background ?? ''))) return [];
  return coloursIn(
    background ? lastLayer(background) : (style.get('background-color') ?? ''),
    tokens
  );
}

/** The layers a look puts behind its text, from the bottom up. */
function layersOf(look: Look, tokens: Declarations): string[][] {
  const layers = [fillsOf(look.own, tokens)];
  for (const pseudo of [look['::before'], look['::after']]) {
    const hidden = /scale[XY]?\(0\)/.test(pseudo.get('transform') ?? '');
    if (pseudo.get('z-index') !== '-1' || hidden) continue;
    layers.push(fillsOf(pseudo, tokens));
    // The frame's sweep, when it covers the box: a filled button under the pointer
    if (pseudo.has('background-image') && tokens.get('--frame-bg-size') === '100% 100%') {
      layers.push(coloursIn(tokens.get('--frame-bg-image') ?? '', tokens));
    }
  }
  return layers.filter((layer) => layer.length > 0);
}

/** An element in a state: every rule whose class, modifiers and pseudo-classes the state includes. */
function resolve(part: Part, state: string, pointer = false): Look {
  const simple = new Set([
    ...withBase(compounds(state).at(-1) ?? []),
    ...(pointer ? [':hover'] : []),
  ]);
  const applies = ([selector]: [string, Look]) => {
    const [subject = [], ...rest] = compounds(selector);
    return selector === state || (rest.length === 0 && subject.every((name) => simple.has(name)));
  };
  return mergeLooks(
    ...[...part]
      .filter(applies)
      .sort(([one], [other]) => specificity(one) - specificity(other))
      .map(([, look]) => look)
  );
}

/** Every way the elements of a module can be drawn: from the block down to the element itself. */
function* drawings(module: string): Generator<{ name: string; element: string; chain: Look[] }> {
  const parts = partsOf(module);
  const lookOf = (compound: string[]) => {
    const part = parts.get(elementOf(compound) ?? '');
    return part ? resolve(part, compound.join('')) : newLook();
  };
  for (const [element, part] of parts) {
    const block = element.replace(/(__|::).*$/, '');
    const host = element === block ? undefined : parts.get(block);
    // The block's own modifiers colour its elements too: .cyber-toast--error .cyber-toast__title
    for (const around of host?.keys() ?? ['']) {
      for (const state of part.keys()) {
        if (EXEMPT.test(`${around} ${state}`)) continue;
        for (const pointer of part.has(`${element}:hover`) ? [false, true] : [false]) {
          const named = compounds(state).slice(0, -1).map(lookOf);
          const chain = [...named, resolve(part, state, pointer)];
          if (host) chain.unshift(resolve(host, around));
          yield { name: `${around} ${state}${pointer ? ' hovered' : ''}`.trim(), element, chain };
        }
      }
    }
  }
}

/** Ink and stacks that fall short, as readable lines. */
function failures(module: string): string[] {
  const found: string[] = [];
  for (const { name, element, chain } of drawings(module)) {
    const own = chain.at(-1)?.own ?? new Map<string, string>();
    // No text there: a line, or a label folded away
    if (own.get('font-size') === '0' || /^[0-4]px$/.test(own.get('height') ?? '')) continue;
    const ink = chain.map((look) => look.own.get('color')).findLast(Boolean);
    if (!ink || /transparent|currentcolor|inherit/i.test(ink)) continue;
    const least = GRAPHIC.test(element) ? AA_GRAPHIC : AA_TEXT;
    for (const [theme, themed] of themes) {
      const tokens = merge(themed, ...chain.map((look) => look.own));
      const surfaces = (element in LIES_ON ? [LIES_ON[element] ?? ''] : SURFACES).map((one) => [
        one,
      ]);
      const painted = (looks: Look[]) =>
        looks
          .flatMap((look) => layersOf(look, tokens))
          .reduce<string[][]>(
            (below, layer) => below.flatMap((stack) => layer.map((fill) => [...stack, fill])),
            surfaces
          );
      // A page may give the block another surface, or use the element without it
      const alone = CHOSEN.test(name) ? painted(chain.slice(-1)) : [];
      const stacks = [...painted(chain), ...alone];
      const worst = Math.min(...stacks.map((stack) => contrast(ink, stack, tokens)));
      if (worst < least) found.push(`${name} (${theme}): ${worst.toFixed(2)}`);
    }
  }
  return found;
}

/** What outlines a control: its border, or the stroke of the cut-corner frame. */
function edgeOf({ own, ...look }: Look, tokens: Declarations): string | undefined {
  const drawn = [own, look['::before']].map(
    (style) => style.get('border-color') ?? style.get('border')
  );
  for (const value of drawn) {
    const [colour] = coloursIn(value ?? '', tokens);
    if (colour) return colour;
  }
  return undefined;
}

describe('the edge of a control', () => {
  const CONTROLS: [module: string, elements: string[]][] = [
    ['components/buttons', ['.cyber-btn']],
    [
      'components/inputs',
      [
        ...['.cyber-input', '.cyber-textarea', '.cyber-select', '.cyber-input-group'],
        ...['.cyber-checkbox__box', '.cyber-radio__dot'],
      ],
    ],
    ['components/switch', ['.cyber-switch__track']],
    ['components/file', ['.cyber-file::file-selector-button', '.cyber-file-zone']],
    ['components/segmented', ['.cyber-segmented']],
    ['components/chip', ['.cyber-chip']],
    ['components/tabs', ['.cyber-tab']],
    ['components/pagination', ['.cyber-pagination__link']],
    ['components/rating', ['.cyber-rating__item']],
    ['components/dropdown', ['.cyber-dropdown__trigger']],
    ['components/nav', ['.cyber-nav__toggle']],
    ['components/modal', ['.cyber-modal__close']],
  ];

  // WCAG 1.4.11: 3:1 against what is outside, and against the fill, unless the fill itself stands
  // out from the page and is the shape people see
  it.each(CONTROLS)('%s stands out from both sides of it on every surface', (module, elements) => {
    const faint: string[] = [];
    const seen = new Set<string>();
    for (const { name, element, chain } of drawings(module)) {
      if (!elements.includes(element)) continue;
      const look = chain.at(-1) ?? newLook();
      for (const [theme, themed] of themes) {
        const tokens = merge(themed, ...chain.map(({ own }) => own));
        const edge = edgeOf(look, tokens);
        if (!edge) continue;
        seen.add(element);
        const fills = layersOf(look, tokens).map((layer) => layer.at(-1) ?? 'transparent');
        for (const surface of SURFACES) {
          const inside = [surface, ...fills];
          const shape = contrastOf(inside, [surface], tokens);
          const ratios = [[surface], inside].map((side) =>
            Math.max(shape, contrastOf([...inside, edge], side, tokens))
          );
          const worst = Math.min(...ratios);
          if (worst < AA_GRAPHIC)
            faint.push(`${name} (${theme}) on ${surface}: ${worst.toFixed(2)}`);
        }
      }
    }
    expect(faint).toEqual([]);
    expect([...seen].sort()).toEqual([...elements].sort());
  });
});

/** Whether an element, the last of `path`, matches: `path` is the element inside its ancestors. */
function matches(selector: string, path: string[][], hovered: boolean): boolean {
  const [subject = [], ...outer] = compounds(selector).reverse();
  const own = path.at(-1) ?? [];
  const fits = subject.every((simple) => {
    const [, name, list = ''] = /^:(where|is|not)\((.*)\)$/.exec(simple) ?? [];
    if (!name) return simple === '*' || own.includes(simple) || (hovered && simple === ':hover');
    const any = list.split(/,\s*(?![^(]*\))/).some((one) => matches(one, path, hovered));
    return any === (name !== 'not');
  });
  if (!fits) return false;
  // Any ancestor will do: no rule for links uses a combinator
  let depth = path.length - 1;
  return outer.every((compound) => {
    while (depth > 0) {
      if (matches(compound.join(''), path.slice(0, depth--), hovered)) return true;
    }
    return false;
  });
}

/** The colour the cascade gives a link without a class inside the elements of `ancestors`. */
function linkColour(css: postcss.Root, ancestors: string[][], hovered: boolean): string {
  const layers = ['base', 'components'];
  let best = [-1, -1];
  let colour = '';
  css.walkDecls('color', (decl) => {
    const rule = decl.parent as postcss.Rule;
    if (conditions(rule).some((name) => name !== '@media (hover: hover)' || !hovered)) return;
    let up: postcss.Node | undefined = rule;
    while (up && !(up.type === 'atrule' && (up as postcss.AtRule).name === 'layer')) up = up.parent;
    const layer = layers.indexOf((up as postcss.AtRule | undefined)?.params ?? '');
    for (const selector of rule.selectors) {
      if (!matches(selector, [...ancestors, ['a', '[href]']], hovered)) continue;
      const weight = [layer, specificity(selector)];
      const [byLayer = 0, bySelector = 0] = weight.map((value, i) => value - (best[i] ?? 0));
      if ((byLayer || bySelector) < 0) continue;
      best = weight;
      colour = decl.value;
    }
  });
  return colour;
}

describe('text on the fills behind it', () => {
  it.each(COMPONENTS)('%s reads in every state, colour and theme', (module) => {
    expect(failures(module)).toEqual([]);
  });

  // Elements that sit inside another element, which a class name does not tell
  const code = ['--inline', '__line', '__line--highlight', '__line--added', '__line--removed'].map(
    (name) => `.cyber-code${name}`
  );
  const nested: [string, string, string[]][] = [
    ['components/terminal', '.cyber-terminal__title', ['.cyber-terminal__header']],
    ['components/sidebar', '.cyber-sidebar__badge', ['.cyber-sidebar__link[aria-current=page]']],
    [
      'components/list',
      '.cyber-list__lead',
      [
        '.cyber-list__item:is([aria-current]:not([aria-current=false], [aria-current=""]), [aria-pressed=true])',
      ],
    ],
    ...['keyword', 'string', 'number', 'comment', 'function'].map(
      (name): [string, string, string[]] => ['components/code', `.cyber-code .syntax-${name}`, code]
    ),
  ];

  it.each(nested)('%s: %s reads inside %j', (module, inner, outers) => {
    const root = postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css);
    const style = (selector: string, pseudo = '') => {
      const found: Declarations = new Map();
      root.walkRules((rule) => {
        if (conditions(rule).length > 0 || !rule.selectors.includes(selector + pseudo)) return;
        rule.walkDecls((decl) => void found.set(decl.prop, decl.value));
      });
      return found;
    };
    const block = `.${/cyber-[a-z]+/.exec(inner)?.[0] ?? ''}`;
    const modifiers = [block];
    root.walkRules((rule) => {
      if (rule.selector.startsWith(`${block}--`) && !/[ :]|--inline/.test(rule.selector)) {
        modifiers.push(rule.selector);
      }
    });
    const ink = style(inner).get('color') ?? expect.fail(`${inner} has no colour`);
    for (const outer of outers) {
      expect([...style(outer), ...style(outer, '::before')], outer).not.toEqual([]);
      for (const modifier of modifiers) {
        for (const [theme, themed] of themes) {
          const tokens = merge(themed, style(block), style(modifier), style(outer));
          const look = {
            own: style(outer),
            '::before': style(outer, '::before'),
            '::after': new Map(),
          };
          const layers = [
            fillsOf(merge(style(block), style(modifier)), tokens),
            ...layersOf(look, tokens),
          ];
          for (const surface of SURFACES) {
            for (const fill of layers.at(-1) ?? []) {
              const stack = [
                surface,
                ...layers.slice(0, -1).map((layer) => layer.at(-1) ?? surface),
                fill,
              ];
              expect(
                contrast(ink, stack, tokens),
                `${modifier} ${outer}, ${theme}`
              ).toBeGreaterThanOrEqual(AA_TEXT);
            }
          }
        }
      }
    }
  });

  describe('a plain link in a table', () => {
    const css = postcss.parse(
      sass.compileString('@use "cybercore"; @use "effects/hologram";', { loadPaths: [SCSS] }).css
    );
    const cell = [['table', '.cyber-table'], ['tbody'], ['tr'], ['td']];

    // The colour of the table and the accent of the page are chosen apart, so every link meets the
    // tint of every row in any combination
    it.each([false, true])('reads in every row of every table (hovered: %s)', (hovered) => {
      const accents = ['var(--color-accent)'];
      const rows: [string, string][] = [['a plain row', 'transparent']];
      css.walkRules(/^\.cyber-table\b/, (rule) => {
        rule.each((node) => {
          if (node.type !== 'decl') return;
          if (node.prop === '--table-accent') accents.push(node.value);
          if (node.prop === 'background' && /\btr\b[^ ]*$/.test(rule.selector)) {
            rows.push([rule.selector, node.value]);
          }
        });
      });
      expect(accents.length).toBeGreaterThan(4);
      expect(rows.length).toBeGreaterThan(5);
      const ink = linkColour(css, cell, hovered);
      const faint: string[] = [];
      for (const [theme, themed] of themes) {
        for (const accent of accents) {
          const tokens = merge(themed, new Map([['--table-accent', accent]]));
          for (const [row, fill] of rows) {
            const worst = Math.min(...SURFACES.map((one) => contrast(ink, [one, fill], tokens)));
            if (worst < AA_TEXT) faint.push(`${row}, ${accent}, ${theme}: ${worst.toFixed(2)}`);
          }
        }
      }
      expect(faint).toEqual([]);
    });

    // Measured above, on the fill of the component
    it('keeps the colour of the component it is in', () => {
      const hosts = new Set<string>();
      css.walkDecls('color', (decl) => {
        for (const selector of (decl.parent as postcss.Rule).selectors) {
          const host = /^(\.cyber-[\w-]+) a(:not\(\[class\]\))?$/.exec(selector)?.[1];
          if (host) hosts.add(host);
        }
      });
      expect([...hosts]).toEqual(expect.arrayContaining(['.cyber-badge', '.cyber-alert']));
      for (const host of hosts) {
        for (const hovered of [false, true]) {
          const alone = linkColour(css, [['span', host]], hovered);
          expect(alone, host).not.toContain('--color-link');
          expect(linkColour(css, [...cell, ['span', host]], hovered), host).toBe(alone);
        }
      }
    });
  });

  it.each(['accent', 'success', 'warning', 'danger', 'info'])(
    '--color-%s reads on its -soft fill in every theme',
    (name) => {
      for (const [theme, tokens] of themes) {
        for (const surface of SURFACES) {
          const ratio = contrast(
            `var(--color-${name})`,
            [surface, `var(--color-${name}-soft)`],
            tokens
          );
          expect(ratio, theme).toBeGreaterThanOrEqual(AA_TEXT);
        }
      }
    }
  );

  it('measures what it claims to: a tint too strong for magenta is caught', () => {
    const tokens = themes.get('magenta') ?? new Map<string, string>();
    const tint = 'color-mix(in srgb, var(--color-accent) 15%, transparent)';
    expect(contrast('var(--color-accent)', [SURFACES[1] ?? '', tint], tokens)).toBeLessThan(
      AA_TEXT
    );
  });
});
