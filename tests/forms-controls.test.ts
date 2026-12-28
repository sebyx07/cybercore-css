// Form controls: what a control still shows when a colour, a script or the room for it is missing.
// Each partial is compiled on its own and its rules are read back with the at-rules around them.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions } from './css-selectors';
import { compileModule } from './sass';

const FORCED = '@media (forced-colors: active)';
const MAGENTA = 'var(--cyber-magenta-500)';
const MARKS =
  ':is(.cyber-checkbox__box, .cyber-checkbox__dot, .cyber-radio__box, .cyber-radio__dot)';

const rootOf = (name: string) => postcss.parse(compileModule(`components/${name}`));
const roots = Object.fromEntries(
  ['inputs', 'switch', 'file', 'rating', 'buttons', 'chip'].map((name) => [name, rootOf(name)])
);

/** What `selector` gets inside exactly these at-rules, merged in source order. */
function style(module: string, selector: string, ...inside: string[]): Record<string, string> {
  const found: Record<string, string> = {};
  roots[module]?.walkRules((rule) => {
    if (!rule.selectors.some((one) => one.replace(/\s+/g, ' ') === selector)) return;
    if (conditions(rule).join(' ') !== inside.join(' ')) return;
    rule.each((node) => {
      if (node.type === 'decl') found[node.prop] = node.value;
    });
  });
  return found;
}

describe('forced colours', () => {
  it('outline a text control only while it has focus', () => {
    // A transparent outline is painted there: on every control, all of them look focused
    for (const control of ['.cyber-input', '.cyber-textarea', '.cyber-select']) {
      expect(style('inputs', control).outline, control).toBeUndefined();
      expect(style('inputs', `${control}:focus-visible`).outline).toBe('2px solid transparent');
    }
  });

  it.each([
    ['inputs', '--input-line', '[aria-invalid=true].cyber-input', '.cyber-input'],
    ['inputs', '--input-line', '.cyber-textarea:user-invalid', '.cyber-textarea'],
    ['inputs', '--input-line', '.cyber-select--error', '.cyber-select'],
    ['inputs', '--input-line', '.cyber-input-group:has(:user-invalid)', '.cyber-input-group'],
    ['inputs', '--input-line', `input[aria-invalid=true] ~ ${MARKS}`, '.cyber-checkbox__box'],
    ['inputs', '--input-line', `input:user-invalid ~ ${MARKS}`, '.cyber-radio__dot'],
    ['file', '--file-line', '.cyber-file:user-invalid', '.cyber-file::file-selector-button'],
  ])('%s: %s keeps %s apart without its colour', (module, line, invalid, box) => {
    expect(style(module, invalid)[line]).toBe('dashed');
    expect(style(module, box, FORCED)['border-style']).toBe(`var(${line}, solid)`);
  });
});

describe('an input group', () => {
  // The group draws the frame, so it has to say what the control in it can no longer show
  const group = (part: string) => style('inputs', `.cyber-input-group${part}`);

  it('shows the state of its control', () => {
    expect(group(':has([aria-invalid=true])')['--input-accent']).toBe(MAGENTA);
    expect(group(':has(:user-invalid)')['--input-accent']).toBe(MAGENTA);
    expect(
      group(':has(.cyber-input--error, .cyber-textarea--error, .cyber-select--error)')[
        '--input-accent'
      ]
    ).toBe(MAGENTA);
    for (const [state, hue] of [
      ['success', 'green'],
      ['warning', 'yellow'],
    ]) {
      const controls = ['input', 'textarea', 'select'].map((name) => `.cyber-${name}--${state}`);
      expect(group(`:has(${controls.join(', ')})`)['--input-accent'], state).toBe(
        `var(--cyber-${hue}-500)`
      );
    }
    expect(group(':has(> [readonly])')['border-inline-start-style']).toBe('dashed');
    expect(group(':has(> :is(input, select, textarea):disabled)')['--input-accent']).toBe(
      'var(--cyber-chrome-600)'
    );
  });

  it('takes a textarea as well', () => {
    expect(group(' .cyber-textarea').border).toBe('0');
  });

  it('wraps when its addons leave no room to type in', () => {
    expect(style('inputs', '.cyber-input-group')['flex-wrap']).toBe('wrap');
    expect(group(' .cyber-input').flex).toMatch(/^1 1 [\d.]+em$/);
  });
});

describe('text that does not fit', () => {
  it('stays one text around a link or a code in a hint', () => {
    for (const part of ['hint', 'error', 'success']) {
      expect(style('inputs', `.cyber-field__${part}`).display, part).toBe('block');
      // An icon someone put there stays beside the text
      expect(style('inputs', `.cyber-field__${part}:has(> svg)`).display, part).toBe('flex');
    }
  });

  it('breaks a long word in the label of a choice instead of widening the page', () => {
    for (const label of ['.cyber-checkbox__label', '.cyber-radio__label']) {
      expect(style('inputs', label)['min-width'], label).toBe('0');
    }
    expect(style('switch', '.cyber-switch__label')['min-width']).toBe('0');
    // A <fieldset> is never narrower than its longest word unless told so
    expect(style('rating', '.cyber-rating')['min-width']).toBe('0');
  });

  it('ends a long choice of a select with an ellipsis', () => {
    expect(style('inputs', '.cyber-select')['text-overflow']).toBe('ellipsis');
  });
});

describe('validation by the browser', () => {
  it('reaches checkbox, radio and file as it reaches a text input', () => {
    expect(style('inputs', `input:user-invalid ~ ${MARKS}`)['--check-color']).toBe(MAGENTA);
    expect(style('file', '.cyber-file:user-invalid')['--file-color']).toBe('var(--color-danger)');
  });
});

describe('autofill', () => {
  it('keeps the surface and the ink of the control', () => {
    // The browser's own colours are !important there; only a shadow inside the box covers them
    const filled = style('inputs', '.cyber-input:autofill');
    expect(filled['box-shadow']).toMatch(/^inset 0 0 0 \S+ var\(--input-bg\)/);
    expect(filled['-webkit-text-fill-color']).toBe('var(--color-text-primary)');
    // Focus paints with a shadow too, and must not lose it
    expect(style('inputs', '.cyber-input:autofill:focus-visible')['box-shadow']).toMatch(
      /^inset .*, 0 0 0 1px var\(--input-accent\)/
    );
  });
});

describe('range', () => {
  it('fills the track up to the thumb without a script', () => {
    expect(style('inputs', '.cyber-range')['--range-value']).toBe('0%');
    expect(style('inputs', '.cyber-range')['overflow-x']).toBe('clip');
    const thumb = '::-webkit-slider-thumb';
    expect(style('inputs', `.cyber-range${thumb}`)['border-image-source']).toContain(
      'to right, var(--range-color) 50%'
    );
    expect(style('inputs', `.cyber-range:dir(rtl)${thumb}`)['border-image-source']).toContain(
      'to left'
    );
  });
});

describe('a mark for each option of a range', () => {
  it('puts every second label in a row of its own where the scale is short for its text', () => {
    expect(style('inputs', '.cyber-range__scale')['container-type']).toBe('inline-size');
    const second = '.cyber-range__scale option:nth-child(even)::after';
    const lower = style('inputs', second, '@container (width < 14rem)');
    expect(lower['margin-block-end']).toMatch(/em$/);
  });

  it('stands where the value is: the options have no width, the list ends with the thumb', () => {
    expect(style('inputs', '.cyber-range__scale')['padding-inline']).toBe('0.375rem');
    expect(style('inputs', '.cyber-range::-webkit-slider-thumb').width).toBe('0.75rem');
    // Firefox gives an <option> a minimum width
    expect(style('inputs', '.cyber-range__scale option')).toMatchObject({
      width: '0',
      'min-width': '0',
    });
    // A border, not a background: forced colours keep it. Not ::before: Firefox has the label there.
    const tick = style('inputs', '.cyber-range__scale option::after');
    expect(tick['border-inline-start']).toContain('var(--color-border-strong)');
  });
});

describe('select with a list of its own', () => {
  const SUPPORTS = '@supports (appearance: base-select)';
  const picker = (part: string, ...inside: string[]) =>
    style('inputs', `.cyber-select--picker${part}`, ...inside, SUPPORTS);

  it('changes nothing in a browser that cannot draw one', () => {
    const outside: string[] = [];
    roots.inputs?.walkRules(/--picker|select__hint|::picker|::checkmark/, (rule) => {
      if (!conditions(rule).includes(SUPPORTS)) outside.push(rule.selector);
    });
    expect(outside).toEqual([]);
  });

  it('asks for the list on the select and on the list, and keeps it in forced colours', () => {
    expect(picker('').appearance).toBe('base-select');
    expect(picker('::picker(select)').appearance).toBe('base-select');
    // The rule above gives every select the system look there. This one comes later.
    const order: string[] = [];
    roots.inputs?.walkDecls('appearance', (decl) => {
      const { selector } = decl.parent as postcss.Rule;
      if (/^\.cyber-select(--picker)?\b(?!:)/.test(selector)) order.push(decl.value);
    });
    expect(order).toEqual(['none', 'auto', 'base-select']);
  });

  it('shows the focused and the chosen option without colour', () => {
    expect(picker(' option:focus-visible').outline).toContain('solid var(--input-accent)');
    expect(picker(' option::checkmark').content).toBe('">"/""');
  });

  it('fades in and out', () => {
    expect(picker('::picker(select)')['transition-behavior']).toBe('allow-discrete');
    expect(picker('::picker(select)').opacity).toBe('0%');
    expect(picker(':open::picker(select)').opacity).toBe('100%');
    expect(picker(':open::picker(select)', '@starting-style ').opacity).toBe('0%');
  });
});

describe('one-time code', () => {
  const code = style('inputs', '.cyber-input--code');

  it('gives every character the pitch of a cell and room for the caret after the last', () => {
    expect(code['letter-spacing']).toBe('calc(var(--input-pitch) - 1ch)');
    expect(code['padding-inline']).toBe('calc((var(--input-cell) - 1ch) / 2) 0');
    // More than the cells: half a cell, less than half a character of which is the start padding
    expect(code.width).toBe('calc(var(--input-pitch) * (var(--input-cells) + 0.43))');
    expect(code.direction).toBe('ltr');
  });

  it('gets narrower cells where the field is narrow, so that no character is cut off', () => {
    const field = '.cyber-field:has(> .cyber-input--code)';
    expect(style('inputs', field)['container-type']).toBe('inline-size');
    expect(style('inputs', `${field} > .cyber-input--code`)['--input-room']).toBe('100cqi');
    const row = `${field}.cyber-field--row > .cyber-input--code`;
    expect(style('inputs', row, '@container (width >= 28rem)')['--input-room']).toMatch(/ \/ 2$/);
    // All cells and the caret fit in the room: it is shared by more than the width takes
    const shared = /^calc\(\(var\(--input-room\)\) \/ \(var\(--input-cells\) \+ ([\d.]+)\)\)$/;
    expect(Number(shared.exec(code['--input-share'] ?? '')?.[1])).toBeGreaterThan(0.43);
    expect(code['--input-pitch']).toBe('min(2.2em, var(--input-share))');
    // A character is 0.6em wide, and never wider than its cell
    const size = /^min\(var\(--input-height\) \/ 2, var\(--input-share\) \* ([\d.]+)\)$/;
    expect(Number(size.exec(code['font-size'] ?? '')?.[1]) * 0.6).toBeCloseTo(0.86, 1);
  });

  it('is cut into cells by a mask, which a browser that fills the code in leaves alone', () => {
    expect(code.mask).toMatch(/\/ ?var\(--input-pitch\) 100%/);
    expect(code['mask-composite']).toBe('intersect');
    expect(Object.keys(code).filter((prop) => prop.startsWith('background'))).toEqual([]);
  });

  it('shows focus inside the cells, where the mask cannot cut it off', () => {
    const focused = '.cyber-input--code:focus-visible';
    expect(style('inputs', focused)['box-shadow']).toBe('inset 0 -2px var(--input-accent)');
    expect(style('inputs', focused, FORCED)['border-bottom-width']).toBe('4px');
    // Filled in by the browser: the shadow that covers its colour has to show the focus as well
    const fill = style('inputs', focused)['background-color'];
    expect(style('inputs', `${focused}:autofill`)['box-shadow']).toBe(
      `inset 0 -2px var(--input-accent), inset 0 0 0 100vmax ${fill}`
    );
  });
});

describe('textarea that grows', () => {
  it('is the ordinary one in a browser that cannot', () => {
    const grow = '.cyber-textarea--grow';
    expect(style('inputs', grow)).toEqual({});
    const grown = style('inputs', grow, '@supports (field-sizing: content)');
    expect(grown['field-sizing']).toBe('content');
    expect(grown['max-height']).toBe('50dvh');
  });
});

describe('field in a row', () => {
  it('has two columns or one by the room there is, without a query', () => {
    const row = style('inputs', '.cyber-field--row');
    expect(row['grid-template-columns']).toBe(
      'repeat(auto-fit, minmax(min(100%, max(14rem, 34%)), 1fr))'
    );
    expect(style('inputs', '.cyber-field--row:has(> .cyber-switch)')['grid-template-columns']).toBe(
      '1fr auto'
    );
  });
});

describe('text that the reader made large', () => {
  // `em` in a media query is the font size set in the browser. A phone of 320px at the usual 16px
  // is 20em wide: below that the text is large, and up to there nothing may look different.
  const LARGE = '@media (width < 20em)';

  it('folds a button and breaks a word that is wider than the button', () => {
    const button = style('buttons', '.cyber-btn', LARGE);
    expect(button).toEqual({ 'max-width': '100%', 'white-space': 'normal' });
    // In a flex box the bare text never gets narrower than its longest word
    expect(style('buttons', '.cyber-btn:not(:has(*))', LARGE)).toEqual({
      display: 'inline-grid',
      'grid-template-columns': '100%',
    });
    expect(style('buttons', '.cyber-btn')['white-space']).toBe('nowrap');
  });

  it('puts attached buttons below each other where they do not fit in a row', () => {
    const group = '.cyber-btn-group--attached';
    expect(style('buttons', group, LARGE)['flex-wrap']).toBe('wrap');
    expect(style('buttons', group)['flex-wrap']).toBe('nowrap');
  });

  it('keeps a chip on the screen, and its letters together in a table', () => {
    expect(style('chip', '.cyber-chip', LARGE)['max-width']).toBe('calc(100% - 8px)');
    expect(style('chip', '.cyber-chip:not(:has(*))', LARGE).display).toBe('inline-grid');
    expect(style('chip', '.cyber-chip:has(*):not(td *)', LARGE)['overflow-wrap']).toBe('anywhere');
  });
});

describe('a full-width button', () => {
  it('folds a label that is wider than the button', () => {
    expect(style('buttons', '.cyber-btn--block')['white-space']).toBe('normal');
  });
});
