// Decorative effects: what they must never do. Overlays that swallow clicks, loops that ignore
// reduced motion, flashes, and scroll-driven content that stays hidden where the browser cannot
// drive it. Covers the effects from beam to crt; print rules are at the end.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';

const SCSS = join(__dirname, '../src/scss');
const NAMES = ['beam', 'reveal', 'marquee', 'typing', 'hologram', 'grid-floor', 'crt'] as const;
type Name = (typeof NAMES)[number];

const parse = (path: string) => postcss.parse(sass.compile(join(SCSS, path)).css);
const modules = Object.fromEntries(
  NAMES.map((name) => [name, parse(`effects/_${name}.scss`)])
) as Record<Name, postcss.Root>;

/** Conditional at-rules around a node, outermost first, without `@layer`. */
function conditions(node: postcss.Node): string[] {
  const found: string[] = [];
  for (let up = node.parent as postcss.Node | undefined; up; up = up.parent) {
    if (up.type !== 'atrule' || (up as postcss.AtRule).name === 'layer') continue;
    found.unshift(`@${(up as postcss.AtRule).name} ${(up as postcss.AtRule).params}`);
  }
  return found;
}

const valueOf = (rule: postcss.Rule, prop: string) =>
  rule.nodes
    .filter((node): node is postcss.Declaration => node.type === 'decl' && node.prop === prop)
    .at(-1)?.value;

const REDUCED = '@media (prefers-reduced-motion: reduce)';

describe('motion', () => {
  it.each(NAMES)('%s never flashes more than three times a second', (name) => {
    // A keyframe that dims or hides is a flash: count them against the loop's duration
    const flashes = new Map<string, number>();
    modules[name].walkAtRules('keyframes', (frames) => {
      let count = 0;
      frames.walkDecls(/^(opacity|visibility)$/, () => void count++);
      flashes.set(frames.params, count);
    });
    modules[name].walkDecls('animation', (decl) => {
      for (const part of decl.value.split(/,(?![^(]*\))/)) {
        const keyframes = [...flashes.keys()].find((key) => part.trim().split(/\s/)[0] === key);
        if (!keyframes || !part.includes('infinite')) continue;
        const count = flashes.get(keyframes) ?? 0;
        if (count === 0) continue;
        const seconds = Number(/(?:^|\s)([\d.]+)s\b/.exec(part)?.[1]);
        expect(count / seconds, part).toBeLessThanOrEqual(3);
      }
    });
  });
});

describe('overlays', () => {
  it.each(NAMES)('%s never catches a click', (name) => {
    const caught: string[] = [];
    const passes = new Set<string>();
    const painted = new Set<string>();
    modules[name].walkRules(/::(before|after)$/, (rule) => {
      if (valueOf(rule, 'position') === 'absolute') rule.selectors.forEach((s) => painted.add(s));
      if (valueOf(rule, 'pointer-events') === 'none') rule.selectors.forEach((s) => passes.add(s));
    });
    painted.forEach((selector) => {
      if (!passes.has(selector)) caught.push(selector);
    });
    expect(caught).toEqual([]);
  });

  it('beam covers nothing where its border mask is not supported', () => {
    modules.beam.walkRules('.cyber-beam::before', (rule) => {
      if (valueOf(rule, 'background')) {
        expect(conditions(rule)).toEqual(['@supports (mask-composite: exclude)']);
      }
    });
  });
});

describe('reveal', () => {
  it('hides nothing outside of a scroll-driven animation', () => {
    modules.reveal.walkDecls('opacity', (decl) => {
      expect(conditions(decl)).toEqual(['@keyframes cyber-reveal']);
    });
    modules.reveal.walkRules('.cyber-reveal', (rule) => {
      expect(conditions(rule)).toEqual([
        '@supports (animation-timeline: view())',
        '@media screen and (prefers-reduced-motion: no-preference)',
      ]);
      // The shorthand resets the timeline, so the timeline has to come after it
      const props = rule.nodes.flatMap((node) => (node.type === 'decl' ? [node.prop] : []));
      expect(props.indexOf('animation-timeline')).toBeGreaterThan(props.indexOf('animation'));
    });
  });
});

describe('marquee', () => {
  it('pauses on hover, on focus inside and on a checked box', () => {
    const paused: string[] = [];
    modules.marquee.walkRules((rule) => {
      if (valueOf(rule, 'animation-play-state') === 'paused') paused.push(...rule.selectors);
    });
    expect(paused).toEqual([
      '.cyber-marquee__track:hover',
      '.cyber-marquee__track:focus-within',
      '.cyber-marquee:has(:checked) .cyber-marquee__track',
    ]);
  });

  it('drops the hidden copy when it stands still', () => {
    const hidden: string[] = [];
    modules.marquee.walkRules((rule) => {
      if (valueOf(rule, 'display') === 'none') hidden.push(...conditions(rule), ...rule.selectors);
    });
    expect(hidden).toEqual([
      REDUCED,
      '.cyber-marquee__group[aria-hidden=true]',
      '.cyber-marquee__group:is([data-motion=reduce], [data-motion=reduce] *)[aria-hidden=true]',
    ]);
  });
});

describe('typing', () => {
  it('uncovers the line without moving the layout', () => {
    modules.typing.walkAtRules('keyframes', (frames) => {
      frames.walkDecls((decl) => {
        expect(['clip-path', 'transform', 'opacity'], frames.params).toContain(decl.prop);
      });
    });
  });
});

describe('print', () => {
  const css = sass.compile(join(SCSS, 'cybercore.scss')).css;
  const themes = [
    ...new Set([...css.matchAll(/^\s*\[data-theme=([\w-]+)\] \{$/gm)].map((m) => m[1] ?? '')),
  ];
  const paper = 'var(--color-bg-primary)';

  it.each(themes)('data-theme="%s" prints dark ink on white', (theme) => {
    const tokens = tokensFor(css, [':root', `[data-theme=${theme}]`, '[data-theme]'], ['print']);
    for (const surface of ['primary', 'secondary', 'tertiary', 'elevated', 'inset']) {
      expect(contrast('black', [`var(--color-bg-${surface})`], tokens), surface).toBeCloseTo(21, 5);
    }
    const inks = ['accent', 'link', 'success', 'warning', 'danger', 'info', 'text-primary'];
    for (const ink of [...inks, 'text-secondary', 'text-muted']) {
      expect(contrast(`var(--color-${ink})`, [paper], tokens), ink).toBeGreaterThanOrEqual(4.5);
    }
    // Steps components name directly: inline code, terminal text, placeholders
    for (const ink of ['cyan-400', 'cyan-300', 'green-400', 'chrome-400', 'chrome-200']) {
      expect(contrast(`var(--cyber-${ink})`, [paper], tokens), ink).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      contrast('var(--color-text-on-accent)', ['var(--color-accent)'], tokens)
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('leaves room for the page to disagree: no !important', () => {
    parse('themes/_print.scss').walkDecls((decl) => {
      expect(decl.important, decl.prop).toBeFalsy();
    });
  });

  it('drops the light: shadows, filters and motion', () => {
    const sweep: Record<string, string> = {};
    parse('themes/_print.scss').walkRules((rule) => {
      if (!rule.selectors.includes('*')) return;
      expect(conditions(rule)).toEqual(['@media print']);
      rule.walkDecls((decl) => void (sweep[decl.prop] = decl.value));
    });
    expect(sweep).toEqual({
      filter: 'none',
      'box-shadow': 'none',
      'text-shadow': 'none',
      animation: 'none',
    });
  });

  it.each(['hologram', 'grid-floor', 'crt'] as const)('%s prints no backdrop', (name) => {
    const printed = new Map<string, string | undefined>();
    modules[name].walkRules((rule) => {
      if (conditions(rule).includes('@media print')) {
        printed.set(rule.selector, valueOf(rule, 'background') ?? valueOf(rule, 'display'));
      }
    });
    expect([...new Set(printed.values())]).toEqual(['none']);
    expect(printed.size).toBeGreaterThan(1);
  });
});
