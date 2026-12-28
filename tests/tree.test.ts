import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compileModule } from './sass';

const css = compileModule('components/tree');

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

describe('cyber-tree', () => {
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-tree')).toMatchObject({ '--tree-color': 'var(--color-accent)' });
  });

  it.each(['magenta', 'yellow', 'green'])('%s changes the accent and nothing else', (colour) => {
    expect(declarations(`.cyber-tree--${colour}`)).toEqual({
      '--tree-color': `var(--cyber-${colour}-500)`,
    });
  });

  const CURRENT = '[aria-current]:not([aria-current=false], [aria-current=""])';

  it('lights the trace that leads to the current row, and only that', () => {
    // The turn of every branch around it, and the line past the branches before those
    for (const selector of [
      `.cyber-tree ul > li:has(${CURRENT})::after`,
      `.cyber-tree ul > li:has(~ li ${CURRENT})::before`,
    ]) {
      expect(declarations(selector), selector).toMatchObject({
        'border-color': 'var(--tree-color, var(--color-accent))',
      });
    }
  });

  it('draws traces with borders, which forced colours keep', () => {
    expect(declarations('.cyber-tree ul > li::before')['border-inline-start']).toMatch(
      /^1px solid/
    );
    expect(declarations('.cyber-tree ul > li::after')['border-bottom']).toMatch(/^1px solid/);
    expect(declarations('.cyber-tree ul > li:last-child::before')).toEqual({ display: 'none' });
  });

  it('marks the current row by shape as well: a filled pad, and a bar in forced colours', () => {
    expect(declarations('.cyber-tree__row::before')['border']).toMatch(/^1px solid/);
    expect(declarations(`.cyber-tree__row${CURRENT}::before`)['border']).toMatch(
      /^0\.1875rem solid/
    );
    expect(
      declarations(`.cyber-tree__row${CURRENT}`, 'forced-colors')['border-inline-start']
    ).toContain('Highlight');
  });

  it('turns the chevron of an open branch, and points a closed one along the text', () => {
    expect(declarations('[open] > .cyber-tree__row:is(summary)::before')).toEqual({
      rotate: '90deg',
    });
    expect(declarations('.cyber-tree__row:is(summary):dir(rtl)::before')).toEqual({
      rotate: '180deg',
    });
  });

  it('wraps a long name inside its row, and what is at the end of it goes below first', () => {
    expect(declarations('.cyber-tree__row')).toMatchObject({ 'flex-wrap': 'wrap' });
    expect(declarations('.cyber-tree__label')).toMatchObject({
      // Not `anywhere`: with that the smallest width of a name is one letter
      flex: '1 1 min-content',
      'min-width': '0',
      'overflow-wrap': 'break-word',
    });
  });

  it('centres an icon of any size on the first line, and no row grows for it', () => {
    const icon = declarations('.cyber-tree__row > svg');
    expect(icon['translate']).toBe('0 calc(0.7em - 50%)');
    expect(Number.parseFloat(icon['margin-block-end'] ?? '')).toBeLessThan(0);
  });

  it('pulls the focus ring inside the row, where no neighbour covers it', () => {
    expect(declarations('.cyber-tree__row:focus-visible')).toMatchObject({
      'outline-offset': '-2px',
    });
  });
});
