// A grid adds a column for an item that spans more than it has: the row under it then ends in a
// sliver as wide as a word. The number of columns is worked out here, from the CSS, for every width.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions } from './css-selectors';
import { compileModule } from './sass';

const root = postcss.parse(compileModule('utilities/grid'));

/** Whether the media query around a node, if any, holds in a window this wide. */
function holds(node: postcss.Node, width: number): boolean {
  return conditions(node).every((query) => {
    const [, sign, limit] = /\(width (>=|<) ([\d.]+)px\)/.exec(query) ?? expect.fail(query);
    return sign === '<' ? width < Number(limit) : width >= Number(limit);
  });
}

/** The value of `prop` that wins for a selector in a window this wide. */
function value(selector: string, prop: string, width: number): string | undefined {
  let found: string | undefined;
  root.walkDecls(prop, (decl) => {
    const rule = decl.parent as postcss.Rule;
    if (rule.selectors.includes(selector) && holds(rule, width)) found = decl.value;
  });
  return found;
}

/** How many columns a grid has in a box this wide. */
function columns(grid: string, width: number, box: number, gap: number): number {
  const template = value(grid, 'grid-template-columns', width) ?? expect.fail(grid);
  const fixed = /^repeat\((\d), /.exec(template)?.[1];
  if (fixed) return Number(fixed);
  const least = Number(/, ([\d.]+)px\)/.exec(template)?.[1]);
  return Math.max(1, Math.floor((box + gap) / (Math.min(box, least) + gap)));
}

const GRIDS = ['2', '3', '4', 'auto-sm', 'auto-md', 'auto-lg'].map(
  (name) => `.cyber-grid--${name}`
);

describe.each(GRIDS)('%s', (grid) => {
  it.each([2, 3])('has room for an item that spans %i columns, at every width', (span) => {
    if (grid === '.cyber-grid--2' && span === 3) return; // more than it ever has
    const item = `.cyber-col-span-${span}`;
    const wrong: string[] = [];
    for (let width = 320; width <= 1400; width += 10) {
      // The grid fills the page but for its padding; --space-md grows from 24px to 30px
      const has = columns(grid, width, width - 32, width < 640 ? 24.5 : 28);
      const whole = value(`${grid} > ${item}`, 'grid-column', width) === '1/-1';
      if (whole ? has > span : has < span) wrong.push(`${width}: ${has} columns`);
    }
    expect(wrong).toEqual([]);
  });
});
