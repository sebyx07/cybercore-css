// The theme builder's engine (demo/src/lib/theme-config.ts) against the real framework tokens:
// what a shared link may do, that a theme survives its own URL, and that the contrast it reports
// is the contrast the exported CSS has.
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { themeSource } from '../demo/src/data/site-data';
import { PRESETS } from '../demo/src/data/theme-presets';
import { contrast, formatRatio, mixOklab, parseHex, toHex } from '../demo/src/lib/color';
import {
  accentNames,
  applyFix,
  checkContrast,
  DEFAULT_CONFIG,
  parseTheme,
  serializeTheme,
  themeCss,
  themeFontsHref,
} from '../demo/src/lib/theme-config';
import { readCybercoreMeta } from '../demo/vite/cybercore-meta';

import type { LinearRgb } from '../demo/src/lib/color';

const meta = readCybercoreMeta(resolve(import.meta.dirname, '..'), () => {});
const source = themeSource(meta);
const parse = (query: string) => parseTheme(new URLSearchParams(query), source);

function rgb(hex: string): LinearRgb {
  const color = parseHex(hex);
  if (!color) throw new Error(`not a colour: ${hex}`);
  return color;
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
    expect(themeFontsHref(DEFAULT_CONFIG)).toBeNull();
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

  it('asks Google Fonts only for families the framework does not name', () => {
    expect(themeFontsHref(parse('display=orbitron&body=system').config)).toBeNull();
    expect(themeFontsHref(parse('display=oxanium&mono=ibm-plex-mono').config)).toBe(
      'https://fonts.googleapis.com/css2?family=Oxanium:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap'
    );
  });
});

describe('contrast', () => {
  it.each(PRESETS)('preset $name is a valid link and passes AA', ({ query }) => {
    const { config, rejected } = parse(query);
    expect(rejected).toEqual([]);
    // Every parameter does something: one that repeats a default would be dropped here.
    expect(Object.fromEntries(new URLSearchParams(serializeTheme(config)))).toEqual(
      Object.fromEntries(new URLSearchParams(query))
    );
    expect(checkContrast(config, source).filter((check) => !check.pass)).toEqual([]);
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
