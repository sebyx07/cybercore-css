// Accent themes, judged by the colours they compute to. A theme that ships unreadable text, an
// invisible focus ring or a control edge nobody can see fails here.
import { join } from 'node:path';

import * as sass from 'sass';
import { beforeAll, describe, expect, it } from 'vitest';

import { contrast, resolveColour, tokensFor } from './css-color';

const SCSS = join(__dirname, '../src/scss');
const AA_TEXT = 4.5;
const AA_BOUNDARY = 3;

const css = sass.compile(join(SCSS, 'cybercore.scss')).css;
const themes = [
  ...new Set([...css.matchAll(/^\s*\[data-theme=([\w-]+)\] \{$/gm)].map((match) => match[1] ?? '')),
];
const tokensOf = (theme: string) => tokensFor(css, [':root', `[data-theme=${theme}]`]);

const SURFACES = ['primary', 'secondary', 'tertiary', 'elevated'].map(
  (name) => `var(--color-bg-${name})`
);

it('ships the documented accents', () => {
  expect(themes).toEqual(['cyan', 'magenta', 'acid', 'amber', 'violet', 'ice', 'scarlet']);
});

describe('palette', () => {
  const tokens = tokensFor(css, [':root']);
  const hues = [...tokens.keys()].flatMap((name) => /^--cyber-(\w+)-500$/.exec(name)?.[1] ?? []);
  // Contrast against black rises with luminance alone
  const light = (hue: string, step: number) =>
    contrast(`var(--cyber-${hue}-${step})`, ['black'], tokens);

  it('covers every hue', () => {
    expect(hues).toHaveLength(9);
  });

  it.each(hues)('%s gets darker with every step from 100 to 900', (hue) => {
    const steps = [100, 200, 300, 400, 500, 600, 700, 800, 900].filter(
      // On purpose: cyan-400 is a softer cyan for text, not a step of the scale. 300 and 500 are
      // only 0.009 of luminance apart, so a step between them would be neon again.
      (step) => !(hue === 'cyan' && step === 400)
    );
    for (const [i, step] of steps.entries()) {
      const next = steps[i + 1];
      if (next) expect(light(hue, step), `${step} over ${next}`).toBeGreaterThan(light(hue, next));
    }
  });
});

describe.each(themes)('theme %s', (theme) => {
  let tokens: Map<string, string>;
  const ratio = (ink: string, ...stack: string[]) => contrast(ink, stack, tokens);

  beforeAll(() => {
    tokens = tokensOf(theme);
  });

  it.each(SURFACES)('accent text and links read on %s', (surface) => {
    expect(ratio('var(--color-accent)', surface)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(ratio('var(--color-link-hover)', surface)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(SURFACES)('text of every kind reads on %s', (surface) => {
    const inks = ['primary', 'secondary', 'muted', 'placeholder'].map((name) => `text-${name}`);
    for (const ink of [...inks, 'success', 'warning', 'danger', 'info', 'link', 'link-hover']) {
      expect(ratio(`var(--color-${ink})`, surface), ink).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it.each(SURFACES)('text reads on the soft fill of its own colour, laid on %s', (surface) => {
    for (const ink of ['accent', 'success', 'warning', 'danger', 'info']) {
      expect(
        ratio(`var(--color-${ink})`, surface, `var(--color-${ink}-soft)`),
        ink
      ).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it('text reads on an accent fill, and body text on a selection', () => {
    expect(ratio('var(--color-text-on-accent)', 'var(--color-accent)')).toBeGreaterThanOrEqual(
      AA_TEXT
    );
    expect(
      ratio('var(--color-text-primary)', 'var(--color-bg-primary)', 'var(--color-selection-bg)')
    ).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(SURFACES)('control edges and the focus ring stand out on %s', (surface) => {
    expect(ratio('var(--color-border-accent)', surface)).toBeGreaterThanOrEqual(AA_BOUNDARY);
    expect(ratio('var(--focus-ring-color)', surface)).toBeGreaterThanOrEqual(AA_BOUNDARY);
  });

  it('keeps the ring distinguishable from an accent fill it surrounds', () => {
    // The ring sits 3px outside the control, so what separates the two is the page between them
    expect(ratio('var(--color-accent)', 'var(--color-bg-primary)')).toBeGreaterThanOrEqual(
      AA_BOUNDARY
    );
    expect(Number.parseFloat(tokens.get('--focus-ring-offset') ?? '0')).toBeGreaterThan(0);
  });
});

it('every theme has an accent of its own', () => {
  // Distance in sRGB: two themes closer than this look like the same one
  const accents = themes.map((theme) => resolveColour('var(--color-accent)', tokensOf(theme)));
  accents.forEach((a, i) => {
    accents.slice(i + 1).forEach((b, j) => {
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      expect(distance, `${themes[i]} / ${themes[i + 1 + j]}`).toBeGreaterThan(0.15);
    });
  });
});
