import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compileModule } from './sass';

const css = compileModule('components/gauge');

/** The declarations of the rules that list this selector, outside any media query or in the named one. */
function declarations(selector: string, media = ''): Record<string, string> {
  const found: Record<string, string> = {};
  postcss.parse(css).walkRules((rule) => {
    const parent = rule.parent?.type === 'atrule' ? (rule.parent as postcss.AtRule) : undefined;
    const query = parent && parent.name !== 'layer' ? `${parent.name} ${parent.params}` : '';
    if (!rule.selectors.includes(selector) || !(media ? query.includes(media) : query === ''))
      return;
    rule.walkDecls((declaration) => {
      found[declaration.prop] = declaration.value;
    });
  });
  return found;
}

describe('cyber-gauge', () => {
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-gauge')).toMatchObject({ '--gauge-color': 'var(--color-accent)' });
  });

  it.each(['magenta', 'yellow', 'green'])('%s changes the accent and nothing else', (colour) => {
    expect(declarations(`.cyber-gauge--${colour}`)).toEqual({
      '--gauge-color': `var(--cyber-${colour}-500)`,
    });
  });

  it.each([
    ['three quarters', '.cyber-gauge', 270],
    ['half', '.cyber-gauge--half', 180],
    ['full', '.cyber-gauge--full', 360],
  ])(
    '%s: starts and ends on the edge of a cell, with a tick at every tenth',
    (_, selector, arc) => {
      const own = declarations(selector);
      expect(own['--gauge-arc']).toBe(`${arc}deg`);
      // A cell of the dial is 9deg, counted from the top
      expect(declarations('.cyber-gauge::before')['mask']).toContain('transparent 0 9deg');
      expect(Number.parseFloat(own['--gauge-start'] ?? '') % 9).toBeCloseTo(0);
      expect(arc % 9).toBe(0);
      expect(own['--gauge-ticks']).toContain(`transparent 0 ${arc / 10}deg`);
    }
  );

  it('sweeps to a new value where the browser can animate a registered property', () => {
    let registered: Record<string, string> = {};
    postcss.parse(css).walkAtRules('property', (rule) => {
      expect(rule.params).toBe('--gauge-lit');
      registered = Object.fromEntries(
        rule.nodes?.flatMap((node) => (node.type === 'decl' ? [[node.prop, node.value]] : [])) ?? []
      );
    });
    // Inherited, or ::before would never see it
    expect(registered).toEqual({ syntax: '"<number>"', inherits: 'true', 'initial-value': '0' });
    expect(declarations('.cyber-gauge')).toMatchObject({
      '--gauge-lit': 'var(--gauge-value, 0)',
      transition: '--gauge-lit var(--duration-slower) var(--ease-out-expo)',
    });
  });

  it('has no zones until the page sets where they begin', () => {
    const own = declarations('.cyber-gauge');
    // The danger zone begins where the warning ends, so on its own it takes the place of both
    expect(own['--gauge-warning-at']).toContain('var(--gauge-warning, var(--gauge-danger, 101))');
    expect(own['--gauge-danger-at']).toContain('var(--gauge-danger, 101)');
  });

  it('is never wider than the screen, however large the text is', () => {
    for (const [selector, size] of [
      ['.cyber-gauge', '11rem'],
      ['.cyber-gauge--lg', '16rem'],
    ] as const) {
      // Half the screen at least: 5rem can be all of it
      expect(declarations(selector)['--gauge-size'], selector).toBe(
        `min(${size}, max(50vw, 100vw - 5rem))`
      );
    }
  });

  it('paints the dial in system colours when colours are forced', () => {
    // Every grey it is drawn with gets one: the scale is the only sign of how far the dial goes
    const { '--gauge-color': _, ...forced } = declarations('.cyber-gauge::after', 'forced-colors');
    const greys = ['::before', '::after'].flatMap(
      (part) =>
        declarations(`.cyber-gauge${part}`)['background']?.match(/--cyber-chrome-\d+/g) ?? []
    );
    expect(greys).toHaveLength(2);
    expect(Object.keys(forced)).toEqual(expect.arrayContaining(greys));
    for (const part of ['::before', '::after']) {
      expect(declarations(`.cyber-gauge${part}`, 'forced-colors')).toMatchObject({
        '--gauge-color': 'Highlight',
        'forced-color-adjust': 'none',
      });
    }
  });
});
