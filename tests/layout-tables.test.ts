// Tables: cells that stay put, the state of a row, rows that open, and rows as blocks.
import type postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { specificity } from './css-selectors';
import { component } from './layout-css';

const table = component('tables');
const { style, beats } = table;

const CHECKED = '.cyber-table--selectable tr:has(> :first-child input:checked)';
const OPEN = 'tr:not(:has(> * > .cyber-table__toggle[open])) + .cyber-table__detail';

describe('the state of a row', () => {
  // Stripes and the pointer: they colour a row whatever it is
  const passing: string[] = [];
  table.root.walkDecls('background', (decl) => {
    const { selectors } = decl.parent as postcss.Rule;
    passing.push(...selectors.filter((one) => /\btr\b/.test(one) && /striped|:hover/.test(one)));
  });

  // On every second row of a striped table the stripe won: no selection, no highlight
  it.each([
    '.cyber-table tr.row-highlight',
    '.cyber-table tr.row-selected',
    '.cyber-table tr[aria-selected=true]',
    CHECKED,
  ])('%s shows on a stripe and under the pointer', (state) => {
    expect(passing.length).toBeGreaterThan(2);
    for (const other of passing) expect(beats(state, other), other).toBe(true);
  });

  it('a row that is selected and highlighted looks selected', () => {
    expect(beats('.cyber-table tr.row-selected', '.cyber-table tr.row-highlight')).toBe(true);
  });

  it('draws the bar of a highlighted row on the leading edge', () => {
    const bar = style('.cyber-table tr.row-highlight > :first-child')['box-shadow'];
    expect(bar).toBe('inset var(--table-bar, 3px) 0 0 var(--table-accent)');
    expect(style('.cyber-table:dir(rtl)')['--table-bar']).toBe('-3px');
  });

  it('outlines highlighted and selected rows in forced colours, which drop the tint', () => {
    for (const row of ['.cyber-table tr.row-highlight', '.cyber-table tr.row-selected', CHECKED]) {
      expect(style(row, 'forced-colors')['outline'], row).toBe('2px solid Highlight');
    }
  });

  it('a checked box selects a row only where the table asks for it', () => {
    const selectors: string[] = [];
    table.root.walkRules((rule) => void selectors.push(...rule.selectors));
    const checked = selectors.filter((one) => one.includes(':checked'));
    expect(checked.length).toBeGreaterThan(0);
    for (const one of checked) expect(one).toContain('.cyber-table--selectable');
  });
});

describe('sort arrows', () => {
  it('stay triangles in forced colours, which paint clear borders like any other', () => {
    expect(style('.cyber-table thead th[aria-sort]::after')['forced-color-adjust']).toBe('none');
  });
});

describe('cells that stay put', () => {
  // A cell in a table with collapsed borders leaves its border behind when it sticks
  it.each(['sticky', 'pinned'])('--%s: every cell has borders of its own', (variant) => {
    expect(style(`.cyber-table--${variant}`)['border-collapse']).toBe('separate');
  });

  it('are opaque: the rows that pass below do not show through', () => {
    const tinted: string[] = [];
    table.root.walkDecls('--table-head', (decl) => {
      if (decl.value.includes('transparent')) tinted.push(decl.parent?.toString() ?? '');
    });
    expect(tinted).toHaveLength(1);
    expect(tinted[0]).toContain(':not(.cyber-table--sticky, .cyber-table--pinned)');
    expect(style('.cyber-table--pinned')['--table-surface']).toBe('var(--color-bg-secondary)');
    // The colour of the row, whatever its state
    const first = '.cyber-table--pinned tbody :where(tr:not(.cyber-table__detail)) > :first-child';
    expect(style(first)['background']).toBe('inherit');
    table.root.walkRules(/\btr\b/, (rule) => {
      rule.each((node) => {
        if (node.type !== 'decl' || node.prop !== 'background') return;
        const mixed = node.value.replace('var(--table-surface, transparent)', '');
        expect(mixed, rule.selector).not.toContain('transparent');
      });
    });
  });

  it('leave room for the control that takes the focus', () => {
    // Down the page a margin on the controls: it also works for a header that sticks to the page,
    // and a button in the header moves nothing. Sideways Chrome takes only the padding.
    const controls = ':where(a, button, input, select, textarea, summary, [tabindex])';
    expect(style(`.cyber-table--sticky tbody ${controls}`)).toEqual({
      'scroll-margin-block-start': 'calc(var(--table-top, 0px) + 3.5rem)',
    });
    expect(style('.cyber-table-wrapper:has(> .cyber-table--pinned)')).toEqual({
      'scroll-padding-inline-start': 'var(--table-pin, 8rem)',
    });
  });

  it('the corner lies over the header, and the header over the first column', () => {
    const z = (selector: string) => Number(style(selector)['z-index']);
    const corner = z('.cyber-table--pinned thead tr > :first-child');
    const header = z('.cyber-table--sticky thead th');
    expect(corner).toBeGreaterThan(header);
    // Not the cell of an opened row: as wide as the table it has nowhere to stick, and it
    // would lose its own background and get the line of the column
    const first = '.cyber-table--pinned :where(tr:not(.cyber-table__detail)) > :first-child';
    expect(style(first)['position']).toBe('sticky');
    expect(header).toBeGreaterThan(z(first));
    expect(beats('.cyber-table--pinned thead tr > :first-child', first)).toBe(true);
    expect(style('.cyber-table--pinned tr > :first-child')).toEqual({});
    expect(style('.cyber-table--sticky thead th')['top']).toBe('var(--table-top, 0)');
  });
});

it('the column of the boxes is as narrow as a box, and an opened row is not', () => {
  const cell = '.cyber-table--selectable :where(tr:not(.cyber-table__detail)) > :first-child';
  expect(style(cell)).toEqual({ width: '1px', 'white-space': 'nowrap' });
  // Blocks take the whole row again
  const block = '.cyber-table--stacked tr:not(.cyber-table__detail) > *';
  expect(style(block, 'cyber-table')).toMatchObject({ width: 'auto', 'white-space': 'normal' });
  expect(specificity(block)).toBeGreaterThanOrEqual(specificity(cell));
});

describe('rows that open', () => {
  it('hide the row after them until their <details> is open', () => {
    expect(style(OPEN)['display']).toBe('none');
    // Also where rows are blocks
    const blocks = '.cyber-table--stacked :is(thead, tbody, tfoot, tr, caption)';
    expect(style(blocks, 'cyber-table')['display']).toBe('block');
    expect(specificity(OPEN)).toBeGreaterThan(specificity(blocks));
  });

  it('show the ring of their button', () => {
    expect(style('.cyber-table__toggle summary:focus-visible')['outline']).toContain('solid');
  });
});

describe('--stacked', () => {
  const NARROW = '@container cyber-table (width < 36rem)';

  it('puts the label of a cell beside its value, and says it once', () => {
    const contents: string[] = [];
    table.root.walkRules('.cyber-table--stacked [data-label]::before', (rule) => {
      rule.walkDecls('content', (decl) => void contents.push(decl.value));
    });
    // The first for browsers that do not know the second, which is silent
    expect(contents).toEqual(['attr(data-label)', 'attr(data-label)/""']);
  });

  it('keeps the column headers for screen readers, and in sight those that hold a control', () => {
    const clipped: string[] = [];
    table.root.walkDecls('clip-path', (decl) => {
      const rule = decl.parent as postcss.Rule;
      expect(decl.value).toBe('inset(50%)');
      expect(style(rule.selector, NARROW)).toMatchObject({ position: 'absolute' });
      expect(style(rule.selector, NARROW)).not.toHaveProperty('display');
      clipped.push(...rule.selectors);
    });
    // The keyboard still gets to a button to sort by, or a box that selects every row
    expect(clipped).toEqual([
      '.cyber-table--stacked :is(thead, thead th):not(:has(a, button, input, select))',
    ]);
  });

  it('is measured only where a table asks for it: a container has no width of its own', () => {
    const holders: string[] = [];
    table.root.walkDecls('container', (decl) => {
      holders.push((decl.parent as { selector?: string } | undefined)?.selector ?? '');
    });
    expect(holders).toEqual(['.cyber-table-wrapper:has(> .cyber-table--stacked)']);
  });
});

it('a table that scrolls folds on paper, and is as long as it is', () => {
  expect(style('.cyber-table-wrapper', '@media print')['overflow-wrap']).toBe('anywhere');
  // The print theme takes this away; it could not take a height from a style attribute
  expect(style('.cyber-table-wrapper')['max-height']).toBe('var(--table-height, none)');
});
