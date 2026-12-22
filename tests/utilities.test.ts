import postcss from 'postcss';
import { compile } from 'sass';
import { beforeAll, describe, expect, it } from 'vitest';

import { conditions, specificity } from './css-selectors';

// The default bundle and the two modules that both define the transition helpers.
const SOURCES = [
  'src/scss/cybercore.scss',
  'src/scss/utilities/_animation.scss',
  'src/scss/utilities/_transitions.scss',
];

const css = new Map<string, string>();

beforeAll(() => {
  for (const file of SOURCES) css.set(file, compile(file).css);
});

describe('transition utilities', () => {
  // --transition-* holds "<duration> ease". As a transition-duration that is invalid at
  // computed-value time, so the duration becomes 0s and nothing ever animates.
  it.each(SOURCES)('%s never uses a transition shorthand token as a duration', (file) => {
    expect(css.get(file)).not.toMatch(/(transition|animation)-duration:\s*var\(--transition-/);
  });

  // Both modules define .cyber-transition, and a page may load either one after the other
  it.each([
    ['transitions last', ['animation', 'transitions']],
    ['animation last', ['transitions', 'animation']],
  ])('lets the class that names a duration win, %s', (_, order) => {
    const winners = new Map<string, { weight: number; value: string }>();
    const pairs = ['', '-all', '-colors', '-opacity', '-shadow', '-transform'].flatMap((what) =>
      ['transition-fast', 'transition-slow', 'duration-700'].map((speed) => [
        `.cyber-transition${what}`,
        `.cyber-${speed}`,
      ])
    );
    for (const name of order) {
      postcss.parse(compile(`src/scss/utilities/_${name}.scss`).css).walkRules((rule) => {
        if (conditions(rule).length > 0) return;
        rule.walkDecls('transition-duration', ({ value }) => {
          for (const pair of pairs) {
            const matching = rule.selectors.filter((selector) =>
              pair.some((name) =>
                new RegExp(`^(:where\\(.*)?\\${name}(,.*\\)|\\))?$`, 's').test(selector)
              )
            );
            const weight = Math.max(-1, ...matching.map(specificity));
            if (weight >= (winners.get(pair.join(' '))?.weight ?? 0)) {
              winners.set(pair.join(' '), { weight, value });
            }
          }
        });
      });
    }
    const speeds = { fast: 'var(--duration-fast)', slow: 'var(--duration-slow)', 700: '700ms' };
    for (const [pair, { value }] of winners) {
      expect(value, pair).toBe(speeds[/\w+$/.exec(pair)?.[0] as keyof typeof speeds]);
    }
    expect(winners.size).toBe(pairs.length);
  });
});
