// Decorative effects: what they must never do. Overlays that swallow clicks, loops that ignore
// reduced motion, flashes, and scroll-driven content that stays hidden where the browser cannot
// drive it. Covers the effects from beam to crt; print rules are at the end.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { contrast, resolveColour, tokensFor } from './css-color';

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

describe('beam', () => {
  it('has an angle where @property is not known (Firefox before 128)', () => {
    let light = '';
    modules.beam.walkDecls('background', (decl) => void (light = decl.value));
    let initial = '';
    modules.beam.walkDecls('initial-value', (decl) => void (initial = decl.value));
    expect(light).toContain(`from var(--beam-angle, ${initial})`);
  });
});

describe('grid floor', () => {
  it('holds the haze at the horizon still while the floor moves', () => {
    // A mask on the plane travels with it, and jumps back with every loop
    const moving = '.cyber-grid-floor::before';
    modules['grid-floor'].walkRules(moving, (rule) => {
      if (valueOf(rule, 'animation')) expect(valueOf(rule, 'mask')).toBeUndefined();
    });
    const haze: string[] = [];
    modules['grid-floor'].walkRules('.cyber-grid-floor::after', (rule) => {
      const background = valueOf(rule, 'background');
      if (!background || conditions(rule).length > 0) return;
      expect(valueOf(rule, 'animation')).toBeUndefined();
      haze.push(background);
    });
    // Opaque over the first cell: that is the part of the plane the loop takes away
    expect(haze.join()).toContain('var(--grid-floor-cell)');
  });
});

describe('hologram', () => {
  // `mix-blend-mode: color` (Compositing and Blending 1, "SetLum"), on the CSS sRGB channels
  const lum = ([r = 0, g = 0, b = 0]: number[]) => 0.3 * r + 0.59 * g + 0.11 * b;
  const tint = (under: number[], hue: number[]) => {
    const target = lum(under);
    const moved = hue.map((channel) => channel + target - lum(hue));
    const [low, high] = [Math.min(...moved), Math.max(...moved)];
    if (low < 0) return moved.map((c) => target + ((c - target) * target) / (target - low));
    if (high > 1) return moved.map((c) => target + ((c - target) * (1 - target)) / (high - target));
    return moved;
  };
  const hex = (colour: number[]) =>
    `#${colour
      .map((c) =>
        Math.round(c * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')}`;

  it('keeps its default text at 4.5:1 under the tint, over the light of the emitter', () => {
    const css = sass.compile(join(SCSS, 'cybercore.scss')).css;
    const themes = [
      ...new Set([...css.matchAll(/\[data-theme=(\w+)\] \{/g)].map((m) => m[1] ?? '')),
    ];
    const declared = new Map<string, string>();
    modules.hologram.walkRules('.cyber-hologram', (rule) => {
      if (conditions(rule).length === 0) rule.walkDecls((d) => void declared.set(d.prop, d.value));
    });
    const ink = declared.get('color') ?? expect.fail('no text colour of its own');
    const glow = Number(
      /var\(--hologram-color\) (\d+)%/.exec(declared.get('background') ?? '')?.[1]
    );
    expect(glow).toBeGreaterThan(0);
    for (const theme of themes) {
      const tokens = tokensFor(css, [':root', `[data-theme=${theme}]`]);
      const rgb = (value: string) => resolveColour(value, tokens).slice(0, 3);
      for (const hue of [
        '--color-accent',
        '--cyber-magenta-500',
        '--cyber-yellow-500',
        '--cyber-green-500',
      ]) {
        const light = `color-mix(in srgb, var(${hue}) ${glow}%, var(--color-bg-inset))`;
        const text = hex(tint(rgb(ink), rgb(`var(${hue})`)));
        const under = hex(tint(rgb(light), rgb(`var(${hue})`)));
        expect(contrast(text, [under], tokens), `${theme} ${hue}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('cuts its lines out of the pictures only: through text they show the page', () => {
    modules.hologram.walkDecls('mask', (decl) => {
      if (!decl.value.includes('repeating')) return;
      expect((decl.parent as postcss.Rule).selector).toMatch(/:where\(img, svg, video, canvas\)$/);
    });
  });

  it('is plain text in forced colours and high contrast', () => {
    const plain = new Set<string>();
    modules.hologram.walkDecls('mask', (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (decl.value === 'none') for (const name of conditions(rule)) plain.add(name);
    });
    expect([...plain].join()).toMatch(/forced-colors: active/);
    expect([...plain].join()).toMatch(/prefers-contrast: more/);
  });
});

describe('reveal', () => {
  it('hides nothing outside of a scroll-driven animation', () => {
    modules.reveal.walkDecls('opacity', (decl) => {
      expect(conditions(decl)).toEqual(['@keyframes cyber-reveal']);
    });
    // Keyboard focus may land in a block that has hardly come into view: then it is there at once
    modules.reveal.walkRules('.cyber-reveal:not(:focus-within)', (rule) => {
      expect(conditions(rule)).toEqual([
        '@supports (animation-timeline: view())',
        '@media screen and (prefers-reduced-motion: no-preference)',
      ]);
      // The shorthand resets the timeline, so the timeline has to come after it
      const props = rule.nodes.flatMap((node) => (node.type === 'decl' ? [node.prop] : []));
      expect(props.indexOf('animation-timeline')).toBeGreaterThan(props.indexOf('animation'));
    });
    const animated: string[] = [];
    modules.reveal.walkDecls('animation', (decl) => {
      if (decl.value !== 'none') animated.push((decl.parent as postcss.Rule).selector);
    });
    expect(animated).toEqual(['.cyber-reveal:not(:focus-within)']);
  });
});

describe('marquee', () => {
  it('pauses on hover and on focus inside', () => {
    const paused: string[] = [];
    modules.marquee.walkRules((rule) => {
      if (valueOf(rule, 'animation-play-state') === 'paused') paused.push(...rule.selectors);
    });
    expect(paused).toEqual(['.cyber-marquee__track:hover', '.cyber-marquee__track:focus-within']);
  });

  it('stands still when the box is checked, laid out as under reduced motion: nothing stays cut off', () => {
    const rules = (host: string, element: string, media: string[]) => {
      const found: string[] = [];
      modules.marquee.walkRules((rule) => {
        if (conditions(rule).join() !== media.join()) return;
        for (const selector of rule.selectors) {
          if (selector.startsWith(host + element)) {
            found.push(`${selector.slice(host.length)} {${rule.nodes.join('; ')}}`);
          }
        }
      });
      return found;
    };
    for (const element of ['.cyber-marquee__track', '.cyber-marquee__group']) {
      const reduced = rules('', element, [REDUCED]);
      expect(reduced.length).toBeGreaterThan(0);
      expect(rules('.cyber-marquee:has(:checked) ', element, [])).toEqual(reduced);
    }
  });

  it('breaks a word that is wider than the marquee when it stands still', () => {
    // `break-word`, from the page, is no help: the group would still be as wide as the word
    const broken: string[] = [];
    modules.marquee.walkDecls('overflow-wrap', (decl) => {
      expect(decl.value).toBe('anywhere');
      broken.push(...conditions(decl), ...(decl.parent as postcss.Rule).selectors);
    });
    expect(broken).toEqual([
      REDUCED,
      '.cyber-marquee__group',
      '.cyber-marquee__group:is([data-motion=reduce], [data-motion=reduce] *)',
      '@media print',
      '.cyber-marquee__group',
      '.cyber-marquee:has(:checked) .cyber-marquee__group',
    ]);
  });

  it('fills the marquee with two copies of a short list', () => {
    const declared = (selector: string, prop: string) => {
      const found: string[] = [];
      modules.marquee.walkRules(selector, (rule) => {
        if (conditions(rule).length === 0) found.push(valueOf(rule, prop) ?? '');
      });
      return found.find(Boolean);
    };
    // Each half is as wide as the marquee, and the free room goes between the items
    expect(declared('.cyber-marquee__track', 'min-width')).toBe('200%');
    expect(declared('.cyber-marquee__group', 'flex')).toBe('1 0 auto');
    expect(declared('.cyber-marquee__group', 'justify-content')).toBe('space-around');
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
      '@media print',
      '.cyber-marquee__group[aria-hidden=true]',
      '.cyber-marquee:has(:checked) .cyber-marquee__group[aria-hidden=true]',
    ]);
  });
});

describe('typing', () => {
  it('lets a line that does not fit wrap instead of leaving the page', () => {
    modules.typing.walkDecls('white-space', (decl) => {
      throw new Error(`${decl.toString()}: on a phone the end of the line is out of reach`);
    });
  });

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
      if (!rule.selectors.some((selector) => selector.endsWith(' *'))) return;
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
      if (conditions(rule).some((name) => name.startsWith('@media print'))) {
        const gone =
          valueOf(rule, 'background') ?? valueOf(rule, 'display') ?? valueOf(rule, 'mask');
        printed.set(rule.selector, gone);
      }
    });
    expect([...new Set(printed.values())]).toEqual(['none']);
    expect(printed.size).toBeGreaterThan(1);
  });
});
