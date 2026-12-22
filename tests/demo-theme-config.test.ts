// The theme builder's engine (demo/src/lib/theme-config.ts) against the real framework tokens:
// what a shared link may do, that a theme survives its own URL, and that the contrast it reports
// is the contrast the exported CSS has.
import { join, resolve } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { themeSource } from '../demo/src/data/site-data';
import { PRESETS } from '../demo/src/data/theme-presets';
import { contrast, formatRatio, mixOklab, mixSrgb, parseHex, toHex } from '../demo/src/lib/color';
import {
  accentNames,
  applyFix,
  checkContrast,
  DEFAULT_CONFIG,
  ownTints,
  parseTheme,
  serializeTheme,
  SURFACES,
  themeCss,
  themeFontsHref,
} from '../demo/src/lib/theme-config';
import { FONTS_HREF } from '../demo/src/site';
import { readCybercoreMeta } from '../demo/vite/cybercore-meta';
import { SCSS } from '../scripts/artifacts/sources';

import type { LinearRgb } from '../demo/src/lib/color';

const meta = readCybercoreMeta(resolve(import.meta.dirname, '..'), () => {});
const source = themeSource(meta);
const parse = (query: string) => parseTheme(new URLSearchParams(query), source);

function rgb(hex: string): LinearRgb {
  const color = parseHex(hex);
  if (!color) throw new Error(`not a colour: ${hex}`);
  return color;
}

/** Every value a component gives a property of one of its parts. */
function declared(module: string, part: string, prop: string): string[] {
  const values: string[] = [];
  const { css } = sass.compile(join(SCSS, `components/_${module}.scss`));
  postcss.parse(css).walkRules((rule) => {
    if (!rule.selectors.includes(part)) return;
    rule.walkDecls(prop, (decl) => void values.push(decl.value));
  });
  return values;
}

describe('colour maths', () => {
  // Painted by Chromium: color-mix(in oklab, <first> <share>%, <second>).
  it.each([
    ['#00f0ff', 60, '#ffffff', '#9bf7ff'],
    ['#ff2a6d', 62, '#000000', '#861136'],
    ['#a35cff', 80, '#ffffff', '#b481ff'],
    ['#fcee0a', 30, '#000000', '#2d2a00'],
  ])('mixes %s %i%% into %s like the browser', (first, share, second, expected) => {
    const mixed = toHex(mixOklab(rgb(first), rgb(second), share / 100));
    const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    const distance = channels(mixed).map((value, index) =>
      Math.abs(value - (channels(expected)[index] ?? NaN))
    );
    expect(Math.max(...distance), `${mixed} vs ${expected}`).toBeLessThanOrEqual(1);
  });

  // Painted by Chromium: color-mix(in srgb, <first> <share>%, <second>).
  it.each([
    ['#ff2a6d', 14, '#0d0e14', '#2f1220'],
    ['#00f0ff', 12, '#0a0b10', '#09262d'],
    ['#7e86a0', 32, '#5c647a', '#676f86'],
  ])('mixes %s %i%% into %s in sRGB like the browser', (first, share, second, expected) => {
    expect(toHex(mixSrgb(rgb(first), rgb(second), share / 100))).toBe(expected);
  });

  it('measures WCAG contrast and never rounds a failure up', () => {
    expect(contrast(rgb('#000'), rgb('#fff'))).toBeCloseTo(21, 5);
    expect(contrast(rgb('#767676'), rgb('#ffffff'))).toBeCloseTo(4.54, 2);
    expect(formatRatio(4.499)).toBe('4.49:1');
  });
});

describe('a theme from a link', () => {
  it('refuses everything that is not on a list, a six-digit colour or in range', () => {
    const hostile = {
      accent: '"><script>alert(1)</script>',
      cyan: 'red;}body{display:none',
      magenta: '#ff0000',
      yellow: 'fff',
      surface: '__proto__',
      density: 'constructor',
      glow: '1e9',
      cut: '-1',
      radius: '99',
      display: 'toString',
      body: 'url(//evil.example)',
      mono: '',
    };
    const { config, rejected } = parseTheme(new URLSearchParams(hostile), source);
    expect(rejected.sort()).toEqual(Object.keys(hostile).sort());
    expect(config).toEqual(DEFAULT_CONFIG);
    expect(themeCss(config, source)).toBe('');
  });

  it('ignores parameters it does not know', () => {
    expect(parse('utm_source=x&__proto__=y')).toEqual({ config: DEFAULT_CONFIG, rejected: [] });
  });

  it('comes back unchanged from its own URL', () => {
    const query =
      'accent=ff8800&surface=ember&density=compact&glow=0.4&cut=1.5&radius=3&magenta=ff5577&display=oxanium&mono=share-tech-mono';
    const { config, rejected } = parse(query);
    expect(rejected).toEqual([]);
    expect(parse(serializeTheme(config)).config).toEqual(config);
  });

  it('forgets a hue that is set to the value the framework already has', () => {
    const own = source.tokens['--cyber-cyan-500']?.slice(1) ?? '';
    expect(serializeTheme(parse(`cyan=${own.toUpperCase()}`).config)).toBe('');
  });
});

describe('the exported CSS', () => {
  it('is empty for the default theme, which passes AA', () => {
    expect(themeCss(DEFAULT_CONFIG, source)).toBe('');
    expect(checkContrast(DEFAULT_CONFIG, source).filter((check) => !check.pass)).toEqual([]);
  });

  it('restates the hand-tuned steps of a changed hue, and only those', () => {
    const css = themeCss(parse('cyan=8844ff').config, source);
    expect(css).toContain('--cyber-cyan-500: #8844ff;');
    // 300 is a literal in the framework and would stay cyan. 200 is mixed from the anchor already.
    expect(css).toContain(
      '--cyber-cyan-300: color-mix(in oklab, var(--cyber-cyan-500) 60%, white);'
    );
    expect(css).not.toContain('--cyber-cyan-200');
  });

  it('scales every corner cut with one token', () => {
    expect(themeCss(parse('cut=2').config, source)).toBe(':root {\n  --cut-scale: 2;\n}');
    expect(meta.tokens.find(({ name }) => name === '--cut-scale')?.value).toBe('1');
  });

  // Cybercore names its families and loads none: a page with only its stylesheet shows system fonts.
  it('loads every family the theme uses, once', () => {
    expect(themeFontsHref(DEFAULT_CONFIG)).toBe(FONTS_HREF);
    const familiesOf = (query: string) =>
      new URL(themeFontsHref(parse(query).config)).searchParams
        .getAll('family')
        .map((family) => family.replace(/:.*/, ''))
        .sort();
    expect(familiesOf('display=orbitron&body=system')).toEqual(['JetBrains Mono', 'Orbitron']);
    expect(familiesOf('body=rajdhani&mono=ibm-plex-mono')).toEqual([
      'IBM Plex Mono',
      'Orbitron',
      'Rajdhani',
    ]);
  });
});

describe('contrast', () => {
  // The builder is only right as long as these are the fills that the components have.
  it.each([
    ['badge', 'badges', '.cyber-badge', '--badge-bg', 'var(--badge-color)'],
    [
      'pressedTool',
      'toolbar',
      '.cyber-toolbar__button[aria-pressed=true]',
      'background',
      'var(--toolbar-accent, var(--color-accent))',
    ],
    [
      'selectedTab',
      'tabs',
      '.cyber-tabs--pills .cyber-tab[aria-selected=true]',
      '--frame-bg',
      'var(--tab-color)',
    ],
  ] as const)(
    'measures text on the %s tint of components/%s',
    (tint, module, part, prop, color) => {
      expect(declared(module, part, prop)).toEqual([ownTints(color)[tint]]);
    }
  );

  it('fails a colour that is readable everywhere but on a selected tab', () => {
    const info = rgb('#0888f0');
    const surface = (step: number) => rgb(source.tokens[`--cyber-void-${step}`] ?? '');
    expect(contrast(info, mixSrgb(info, surface(500), 0.14))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(info, surface(200))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(info, mixSrgb(info, surface(400), 0.12))).toBeLessThan(4.5);
    const failing = checkContrast(parse('cyan=0888f0').config, source).filter(({ pass }) => !pass);
    expect(failing.map(({ foreground }) => foreground)).toContain('#0888f0');
  });

  it('fails a colour that is readable on panels and not on its own tint', () => {
    const danger = rgb('#f5286a');
    const surface = (step: number) => rgb(source.tokens[`--cyber-void-${step}`] ?? '');
    expect(contrast(danger, surface(400))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(danger, mixSrgb(danger, surface(500), 0.14))).toBeLessThan(4.5);
    const failing = checkContrast(parse('magenta=f5286a').config, source).filter(
      (check) => !check.pass
    );
    expect(failing.map((check) => check.foreground)).toEqual(['#f5286a']);
  });

  // --color-accent-light is lighter, and only the ring of what has no colour of its own.
  it('measures the focus ring in the colour a button draws it in', () => {
    const outline = declared('buttons', '.cyber-btn:focus-visible', 'outline');
    expect(outline).toEqual(['var(--focus-ring-width, 2px) solid var(--btn-color)']);
    expect(declared('buttons', '.cyber-btn', '--btn-color')).toEqual(['var(--color-accent)']);
    const ring = checkContrast(parse('accent=333333').config, source).find(
      ({ label }) => label === 'Focus ring'
    );
    expect(ring).toMatchObject({ foreground: '#333333', pass: false });
  });

  it('measures control borders on the fill of the control too', () => {
    const border = checkContrast(DEFAULT_CONFIG, source).find(
      ({ label }) => label === 'Control borders'
    );
    expect(border?.background).toBe(source.tokens['--cyber-void-300']);
  });

  it.each(PRESETS)('preset $name is a valid link and passes AA', ({ query }) => {
    const { config, rejected } = parse(query);
    expect(rejected).toEqual([]);
    // Every parameter does something: one that repeats a default would be dropped here.
    expect(Object.fromEntries(new URLSearchParams(serializeTheme(config)))).toEqual(
      Object.fromEntries(new URLSearchParams(query))
    );
    expect(checkContrast(config, source).filter((check) => !check.pass)).toEqual([]);
  });

  it.each(Object.keys(SURFACES))('surface %s passes AA', (surface) => {
    const checks = checkContrast(parse(`surface=${surface}`).config, source);
    expect(checks.filter((check) => !check.pass)).toEqual([]);
  });

  it('knows every accent the framework ships', () => {
    for (const accent of accentNames(source)) {
      const failing = checkContrast(parse(`accent=${accent}`).config, source).filter(
        (check) => !check.pass
      );
      expect(failing, accent).toEqual([]);
    }
  });

  it.each(['magenta=5a0020', 'accent=202060', 'accent=magenta&magenta=300010', 'green=003311'])(
    'fails %s, and one suggested fix repairs that colour',
    (query) => {
      const { config } = parse(query);
      const failed = checkContrast(config, source).find((check) => !check.pass);
      expect(failed?.fix).toBeTruthy();
      if (!failed?.fix) return;
      const repaired = checkContrast(applyFix(config, source, failed.fix), source);
      expect(repaired.filter((check) => !check.pass)).toEqual([]);
    }
  );
});
