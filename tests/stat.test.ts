import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compounds, specificity } from './css-selectors';
import { compileModule } from './sass';

const css = compileModule('components/stat');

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

describe('cyber-stat', () => {
  it('leaves the readout that shipped in 1.0 alone: every rule names a new class', () => {
    const SHIPPED =
      /^\.cyber-stat(__(value|label|delta(--(up|down))?)|--(start|magenta|yellow|green))?$/;
    const restyled: string[] = [];
    postcss.parse(css).walkRules((rule) => {
      for (const selector of rule.selectors) {
        const names = compounds(selector)
          .flat()
          .filter((simple) => simple.startsWith('.cyber-'));
        if (names.every((name) => SHIPPED.test(name))) restyled.push(selector);
      }
    });
    expect(restyled).toEqual([]);
  });

  it('wins over the readout whichever of the two stylesheets loads last', () => {
    // components/hud sets the same properties with one class
    for (const selector of [
      '.cyber-stat.cyber-stat--tile',
      '.cyber-stat--tile .cyber-stat__label',
      '.cyber-stat--tile .cyber-stat__value',
      '.cyber-stat--sm .cyber-stat__value',
      '.cyber-stat--lg .cyber-stat__value',
      '.cyber-stat__delta.cyber-stat__delta--good',
      '.cyber-stat__delta.cyber-stat__delta--bad',
    ]) {
      expect(declarations(selector), selector).not.toEqual({});
      expect(specificity(selector), selector).toBeGreaterThan(specificity('.cyber-stat'));
    }
  });

  it('tells good from bad by colour only: the arrow of the direction stays', () => {
    for (const verdict of ['good', 'bad']) {
      const selector = `.cyber-stat__delta.cyber-stat__delta--${verdict}`;
      expect(Object.keys(declarations(selector))).toEqual(['color']);
      expect(css).not.toContain(`${selector}::before`);
    }
  });

  it('lays a group out by its own width, and no column is wider than the group', () => {
    expect(declarations('.cyber-stat-group')['grid-template-columns']).toBe(
      'repeat(auto-fit, minmax(min(100%, var(--stat-min, 13rem)), 1fr))'
    );
  });

  it('breaks a long word of the label inside the plate, and leaves the icon its size', () => {
    expect(declarations('.cyber-stat--tile .cyber-stat__label')).toMatchObject({
      'overflow-wrap': 'anywhere',
    });
    expect(declarations('.cyber-stat--tile .cyber-stat__label > svg')).toEqual({ flex: 'none' });
  });

  it('draws a sparkline that keeps its line width when it is stretched', () => {
    expect(declarations('.cyber-stat__chart polyline')).toMatchObject({
      fill: 'none',
      stroke: 'currentcolor',
      'vector-effect': 'non-scaling-stroke',
    });
  });
});
