// Content and readouts: code, terminal, progress, skeleton, spinner, cards, empty states.
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';
import { component } from './layout-css';
import { compileModule } from './sass';

const core = compileModule('core');

describe('cut frame', () => {
  // Browsers paint a border on whole pixels and clip at the exact edge: on a box that ends in the
  // middle of a pixel, Firefox and Safari cut the hairline off.
  it('clips outside the box, except along the two cut corners', () => {
    const clip = component('cards').style('.cyber-card::before')['clip-path'] ?? '';
    const cut = 'var(--frame-cut, 12px)';
    expect(clip.slice('polygon('.length, -1).replaceAll(cut, 'CUT').split(', ')).toEqual([
      'calc(0% - CUT) calc(0% - CUT)',
      'calc(100% - CUT - CUT) calc(0% - CUT)',
      'calc(100% + CUT) calc(CUT + CUT)',
      'calc(100% + CUT) calc(100% + CUT)',
      'calc(CUT + CUT) calc(100% + CUT)',
      'calc(0% - CUT) calc(100% - CUT - CUT)',
    ]);
  });
});

describe('code', () => {
  const code = component('code');

  it('a diff keeps the column of the sign on every line, so the code lines up', () => {
    const diff = '.cyber-code:has(.cyber-code__line--added, .cyber-code__line--removed)';
    const width = (value = '') => value.replaceAll('"', '').length;
    const signs = ['.cyber-code__line--added', '.cyber-code__line--removed'];
    for (const sign of signs) {
      expect(width(code.style(diff)['--code-sign'])).toBe(width(code.style(sign)['--code-sign']));
    }
  });

  it('starts counting at --code-start', () => {
    expect(code.style('.cyber-code__body')['counter-reset']).toBe(
      'cyber-line calc(var(--code-start, 1) - 1)'
    );
  });

  it('--wrap folds a line, and goes on beside its number, not under it', () => {
    expect(code.style('.cyber-code--wrap code')).toMatchObject({
      'min-width': '0',
      'white-space': 'pre-wrap',
      'overflow-wrap': 'anywhere',
    });
    const line = '.cyber-code--wrap.cyber-code--numbered .cyber-code__line';
    const number = code.style('.cyber-code--numbered .cyber-code__line::before')['min-width'];
    expect(code.style(line)['text-indent']).toBe(`-${number}`);
    expect(code.style(`${line}::before`)['text-indent']).toBe('0');
  });

  it('text without lines of its own keeps clear of the frame', () => {
    const plain = '.cyber-code__body code:not(:has(.cyber-code__line))';
    expect(code.style(plain)['padding-inline']).toBe(
      code.style('.cyber-code__line')['padding-inline']
    );
  });
});

// Firefox lets an inset shadow through on the other sides of a box between two pixels
describe('a bar along one edge is no inset shadow', () => {
  it.each([
    ['code', '.cyber-code__line--highlight'],
    ['toolbar', '.cyber-toolbar__button[aria-pressed=true]'],
  ])('%s', (name, selector) => {
    const bar = component(name).style(selector);
    expect(bar).not.toHaveProperty('box-shadow');
    expect(`${bar['background']} ${bar['background-image'] ?? ''}`).toContain('linear-gradient(');
  });
});

describe('terminal', () => {
  // `rm -rf /` read `/ rm -rf` on a right-to-left page
  it.each(['.cyber-terminal__body', '.cyber-terminal__input', '.cyber-terminal-ascii'])(
    '%s reads left to right on every page',
    (selector) => {
      expect(component('terminal').style(selector)['direction']).toBe('ltr');
    }
  );
});

describe('progress', () => {
  const progress = component('progress');

  it('the ring stands at its value in Firefox, which takes no calculated number here', () => {
    const offset = progress.style('.cyber-progress-circle__bar')['stroke-dashoffset'];
    expect(offset).toBe('calc((100 - var(--progress-value, 0)) * 2.512px)');
  });

  it('the indeterminate bar stays in sight in right-to-left text', () => {
    // Its way is measured from the left: from the right it was out of sight half of the time
    const bar = '.cyber-progress--indeterminate .cyber-progress__bar';
    expect(progress.style(bar)['inset']).toBe('0 auto auto 0');
    expect(progress.style(`${bar}:dir(rtl)`)['animation-direction']).toBe('reverse');
  });

  it('a native <progress> is drawn in both engines, with a rule for each', () => {
    for (const part of ['::-webkit-progress-value', '::-moz-progress-bar']) {
      const rules: string[] = [];
      progress.root.walkRules((rule) => {
        if (rule.selector.endsWith(`.cyber-progress:is(progress)${part}`)) {
          rules.push(rule.selector);
        }
      });
      expect(rules, part).toHaveLength(1);
      expect(progress.style(`.cyber-progress:is(progress)${part}`)['background']).toContain(
        '--progress-color'
      );
    }
  });
});

describe('skeleton', () => {
  const skeleton = component('skeleton');

  it('stands out from the page and from a card without the sweep', () => {
    // The fill was the very colour of a card: a static or a pulsing one could not be seen there
    const base = skeleton.style('.cyber-skeleton')['--skeleton-base'] ?? '';
    const tokens = tokensFor(core, [':root']);
    for (const surface of ['var(--color-bg-primary)', 'var(--color-bg-secondary)']) {
      expect(contrast(base, [surface], tokens), surface).toBeGreaterThan(1.1);
    }
  });

  it('lines without a gap between them do not run into one block, and no box moves', () => {
    // Stacked in a plain <div> they touched. Painted smaller than the line, they stand apart in a
    // block, a flex column and a table row alike; a margin would push the cells of a row out of line.
    for (const line of ['text', 'title']) {
      const style = skeleton.style(`.cyber-skeleton--${line}`);
      expect(style['clip-path'], line).toMatch(/^inset\(1[5-9]% 0 round /);
      expect(style, line).not.toHaveProperty('margin-block-start');
    }
    expect(skeleton.style('.cyber-skeleton--text')['height']).toBe('1em');
    // What is drawn outside the box is not cut off: the glow, the outline in forced colours
    expect(skeleton.style('.cyber-skeleton--glow')['clip-path']).toBe('none');
    expect(skeleton.style('.cyber-skeleton', 'forced-colors')['clip-path']).toBe('none');
  });

  it('--lines: the short last line stands in the padding, clear of the full ones', () => {
    const lines = skeleton.style('.cyber-skeleton--lines');
    expect(lines['height']).toBe('calc(var(--skeleton-lines, 3) * 1.6em - 0.6em)');
    expect(lines['padding-bottom']).toBe('1em');
    expect(lines['mask']).toMatch(/60% calc\(1em - 1px\) no-repeat border-box, .* content-box$/);
    // The next full line would begin exactly where they are cut off: rounding let a hairline of it in
    expect(lines['mask']).toContain('linear-gradient(transparent 1px, #000 0 1em, transparent 0)');
  });

  it('--chart: one layer draws each bar, so no edge of it is rounded twice', () => {
    const mask = skeleton.style('.cyber-skeleton--chart')['mask'] ?? '';
    const layers = [...mask.matchAll(/#000 (?:0 )?([\d.]+)%, transparent 0\) 0 100%\/([\d.]+)% /g)];
    const starts = [...mask.matchAll(/90deg, (?:transparent ([\d.]+)%, )?#000/g)];
    const bars = layers.flatMap(([, end, pitch], index) =>
      Array.from({ length: 100 / Number(pitch) }, (_, tile) =>
        [Number(starts[index]?.[1] ?? 0), Number(end)].map(
          (edge) => ((tile + edge / 100) * Number(pitch)) / 12.5
        )
      )
    );
    expect(bars.sort(([a = 0], [b = 0]) => a - b)).toEqual(
      Array.from({ length: 8 }, (_, column) => [column, column + 0.75])
    );
  });

  it('shapes cut out by a mask are plain boxes in forced colours', () => {
    expect(skeleton.style('.cyber-skeleton', 'forced-colors')['mask']).toBe('none');
    expect(skeleton.style('.cyber-skeleton--chart')).toHaveProperty('mask');
  });
});

describe('text that the reader made large', () => {
  it('folds a badge and a status that are wider than their row', () => {
    for (const [name, selector] of [
      ['badges', '.cyber-badge'],
      ['nav', '.cyber-status'],
    ] as const) {
      expect(component(name).style(selector)['white-space']).toBe('nowrap');
      expect(component(name).style(selector, 'width < 20em')['white-space']).toBe('normal');
    }
  });
});

describe('forced colours', () => {
  it('leave every spinner turning: rings with a gap, dots and bars', () => {
    const spinner = component('spinner');
    for (const one of ['.cyber-spinner', '.cyber-spinner-dots', '.cyber-spinner-bars']) {
      const forced = spinner.style(one, 'forced-colors');
      expect(forced['forced-color-adjust'], one).toBe('none');
      // Its colours are kept then, so all of them have to be system colours
      const colours = Object.keys(spinner.style(one)).filter((name) => name.includes('-color'));
      expect(colours.length, one).toBeGreaterThan(0);
      for (const name of colours) expect(forced[name], `${one} ${name}`).toBe('CanvasText');
    }
  });

  it('a native <progress> takes the page and the text colour for its track, light or dark', () => {
    expect(component('progress').style('progress.cyber-progress', 'forced-colors')).toEqual({
      '--progress-color': 'Highlight',
      'background-color': 'Canvas',
      'border-color': 'CanvasText',
      'forced-color-adjust': 'none',
    });
  });

  it('tell the chosen card from the others by the width of its edge', () => {
    for (const chosen of ['--active', '[aria-current=true]', '[aria-selected=true]']) {
      expect(component('cards').style(`.cyber-card${chosen}`, 'forced-colors')).toEqual({
        '--frame-border-color': 'Highlight',
        '--frame-border-width': '3px',
      });
    }
  });
});

describe('boxes in boxes', () => {
  it('a card tells what it holds which colour is behind it', () => {
    const card = component('cards').style('.cyber-card');
    for (const name of ['--hud-label-bg', '--divider-bg', '--empty-bg']) {
      expect(card[name], name).toBe('var(--card-bg)');
    }
  });

  it('a word wider than a card, an empty state or a column breaks', () => {
    expect(component('cards').style('.cyber-card__header > *')['max-width']).toBe('100%');
    expect(component('empty').style('.cyber-empty > *')['max-width']).toBe('100%');
    expect(component('empty').style('.cyber-empty > p')['max-width']).toBe('min(44ch, 100%)');
    expect(component('dl').style('.cyber-dl--stacked')['overflow-wrap']).toBe('anywhere');
  });
});
