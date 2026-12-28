import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions, specificity } from './css-selectors';
import { compileModule } from './sass';

const css = compileModule('effects/warp');
const root = postcss.parse(css);

const MODIFIERS = ['slice', 'wipe', 'power', 'interlace', 'cut'];
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** The declarations of the rules that list this selector, inside these at-rules (default: none). */
function declarations(selector: string, inside = ''): Record<string, string> {
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector) || conditions(rule).join() !== inside) return;
    rule.walkDecls((declaration) => void (found[declaration.prop] = declaration.value));
  });
  return found;
}

/** Where a mask changes from one colour to the other, in percent, for every step of the keyframes. */
function edges(name: string, first: string): number[][] {
  const found: number[][] = [];
  root.walkAtRules('keyframes', (keyframes) => {
    if (keyframes.params !== name) return;
    keyframes.walkDecls('mask-image', ({ value }) => {
      if (!value.includes('#000')) return;
      expect(value).toMatch(new RegExp(`^linear-gradient\\(${first} 0 `));
      found.push([...value.matchAll(/ ([\d.]+)%/g)].map((match) => Number(match[1])));
    });
  });
  return found;
}

describe('cyber-warp', () => {
  it('leaves the transitions of a page alone that does not use it', () => {
    root.walkRules((rule) => {
      if (conditions(rule).some((name) => name.startsWith('@keyframes'))) return;
      for (const selector of rule.selectors) expect(selector).toContain('.cyber-warp');
    });
    // Opting in to transitions between pages is one line of the page's own: there is no way to
    // make that rule depend on a class
    root.walkAtRules('view-transition', () => expect.fail('would opt in every page that loads it'));
  });

  it.each(MODIFIERS)('--%s hands both classes to the pictures', (modifier) => {
    expect(declarations(`.cyber-warp--${modifier}`)).toMatchObject({
      'view-transition-class': `cyber-warp cyber-warp--${modifier}`,
    });
    expect(declarations(`::view-transition-old(*.cyber-warp--${modifier})`)).not.toEqual({});
    expect(declarations(`::view-transition-new(*.cyber-warp--${modifier})`)).not.toEqual({});
  });

  it('paints behind the picture of the page, not over a page that has none', () => {
    // `--cut` and reduced motion take the root's picture away while a part of the page still moves
    expect(declarations(':root.cyber-warp::view-transition')).toEqual({});
    expect(declarations(':root.cyber-warp::view-transition-group(root)')).toEqual({
      background: 'var(--color-bg-inset)',
    });
  });

  it('names an element without weight, and leaves the root its name', () => {
    const selector = ':where(.cyber-warp:not(:root))';
    expect(declarations(selector)).toEqual({ 'view-transition-name': 'match-element' });
    expect(specificity(selector)).toBe(0);
  });

  it('takes one duration for everything, the token by default', () => {
    root.walkDecls('animation', ({ value }) => {
      if (value !== 'none') expect(value).toContain('var(--warp-duration, var(--duration-slow))');
    });
  });

  it('slices without a gap or an overlap: each band shows one of the two states', () => {
    const after = edges('cyber-warp-slice-new', 'transparent');
    expect(after.length).toBeGreaterThan(2);
    expect(edges('cyber-warp-slice-old', '#000')).toEqual(after);
    // More of the next state with every step
    const shown = after.map((step) =>
      step.reduce((sum, edge, i) => sum + (i % 2 === 0 ? -edge : edge), 0)
    );
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
  });

  it('wipes with the beam in the gap: the three move together', () => {
    const timing = ['image-pair', 'old', 'new'].map((part) =>
      declarations(`::view-transition-${part}(*.cyber-warp--wipe)`).animation?.replace(/^\S+ /, '')
    );
    expect(timing[0]).toBeTruthy();
    expect(new Set(timing).size).toBe(1);
  });

  it('cuts under reduced motion, from the media query and from data-motion', () => {
    const forced = '.cyber-warp:is([data-motion=reduce], [data-motion=reduce] *)';
    const cut = { 'view-transition-class': 'cyber-warp cyber-warp--cut' };
    expect(declarations('.cyber-warp', REDUCED)).toEqual(cut);
    expect(declarations(forced)).toEqual(cut);
    // The page, too, when only a part of it has the class: the browser fades the root by itself
    const page = ':root:is(.cyber-warp, :has(.cyber-warp))';
    for (const [selector, inside] of [
      [page, REDUCED],
      [`${page}:is([data-motion=reduce], [data-motion=reduce] *)`, ''],
      [':root.cyber-warp--cut', ''],
    ] as const) {
      expect(declarations(selector, inside)).toEqual({ 'view-transition-name': 'none' });
    }
    expect(declarations('::view-transition-old(*.cyber-warp--cut)')).toEqual({ display: 'none' });
    expect(declarations('::view-transition-new(*.cyber-warp--cut)')).toEqual({ animation: 'none' });
  });
});
