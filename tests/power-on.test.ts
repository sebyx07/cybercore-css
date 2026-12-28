import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions, specificity } from './css-selectors';
import { compileModule } from './sass';

const parse = (path: string) => postcss.parse(compileModule(path));
const root = parse('effects/power-on');

/** The declarations of the rules that list this selector, inside these at-rules (default: none). */
function declarations(selector: string, inside = ''): Record<string, string> {
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector) || conditions(rule).join() !== inside) return;
    rule.walkDecls((declaration) => void (found[declaration.prop] = declaration.value));
  });
  return found;
}

/** The values of `prop` in a set of keyframes, in order, as numbers. */
function frames(name: string, prop: string, read: RegExp): number[] {
  const found: number[] = [];
  root.walkAtRules('keyframes', (keyframes) => {
    if (keyframes.params !== name) return;
    keyframes.walkDecls(prop, ({ value }) => {
      for (const match of value.matchAll(read)) found.push(Number(match[1]));
    });
  });
  return found;
}

const OPEN = '.cyber-power-on:is([open], :popover-open)';
// A dialog that is a popover, too, has no [open] when it was opened as one
const CLOSED =
  '.cyber-power-on:is(dialog:not([open], [popover]), [popover]:not([open], :popover-open))';

describe('cyber-power-on', () => {
  it('changes nothing on a page that does not use it', () => {
    root.walkRules((rule) => {
      if (conditions(rule).some((name) => name.startsWith('@keyframes'))) return;
      for (const selector of rule.selectors) expect(selector).toContain('.cyber-power-on');
    });
  });

  it('leaves the box as it is when it has played', () => {
    // A fill after the end would keep a filter on the box, and with it a stacking context
    expect(declarations('.cyber-power-on').animation?.match(/\) \w+(?=,|$)/g)).toEqual([
      ') backwards',
      ') backwards',
    ]);
    expect(frames('cyber-power-on', 'scale', /([\d.]+)$/g).at(-1)).toBe(1);
    expect(frames('cyber-power-on-bloom', 'filter', /brightness\(([\d.]+)\)/g).at(-1)).toBe(1);
  });

  it('never grows over its box, which would give a scroller a scrollbar', () => {
    const scales = frames('cyber-power-on', 'scale', /([\d.]+)/g);
    expect(scales.length).toBeGreaterThan(4);
    for (const scale of scales) expect(scale).toBeLessThanOrEqual(1);
  });

  it('flashes once: from its first frame on it only gets darker', () => {
    const light = frames('cyber-power-on-bloom', 'filter', /brightness\(([\d.]+)\)/g);
    expect(light).toEqual([...light].sort((a, b) => b - a));
  });

  it('plays on an open dialog, which has an animation of its own', () => {
    let own = 0;
    parse('components/modal').walkDecls('animation', (declaration) => {
      const { selector } = declaration.parent as postcss.Rule;
      if (selector === '.cyber-dialog[open]') own = specificity(selector);
    });
    expect(own).toBeGreaterThan(0);
    expect(specificity(OPEN)).toBeGreaterThanOrEqual(own);
    expect(declarations(OPEN).animation).toContain('cyber-power-on');
  });

  it('collapses as a dialog or popover closes, with the page usable again', () => {
    expect(declarations(CLOSED)).toMatchObject({ 'pointer-events': 'none' });
    expect(declarations(CLOSED).animation).toMatch(/^cyber-power-off var\(--duration-normal\)/);
    // Added to the opacity of the box, the fade would never get below it: only the light is added
    expect(declarations(CLOSED)['animation-composition']).toBe('replace, add');
    expect(frames('cyber-power-off', 'opacity', /([\d.]+)%/g)).toEqual([100, 100, 0]);
    expect(frames('cyber-power-off-bloom', 'opacity', /([\d.]+)%/g)).toEqual([]);
    expect(frames('cyber-power-off-bloom', 'filter', /brightness\(([\d.]+)\)/g)).toEqual([
      1, 2, 20,
    ]);
    // Without `overlay` it would leave the top layer at once, and fade behind the page
    const hold = declarations(
      ':where(.cyber-power-on:is(dialog, [popover]))',
      '@supports (overlay: auto)'
    );
    expect(hold.transition).toMatch(/display var\(--duration-normal\), overlay/);
    expect(hold['transition-behavior']).toBe('allow-discrete');
  });

  it('counts its siblings only where the browser can: elsewhere all start together', () => {
    const count = '@supports (animation-delay: calc(sibling-index() * 1ms))';
    expect(declarations('.cyber-power-on--stagger', count)).toEqual({
      '--power-on-index': 'calc(sibling-index() - 1)',
    });
    expect(declarations('.cyber-power-on')['animation-delay']).toContain('var(--power-on-index)');
  });

  it('waits for the scroll only where the browser can wake it up again', () => {
    root.walkDecls('animation-trigger', (declaration) => {
      expect(conditions(declaration)).toEqual([
        '@supports (animation-trigger: --cyber-power-on play-once)',
      ]);
    });
  });

  it('is simply there under reduced motion, from the media query and from data-motion', () => {
    for (const state of ['.cyber-power-on', OPEN, CLOSED]) {
      const attribute = `${state}:is([data-motion=reduce], [data-motion=reduce] *)`;
      expect(declarations(state, '@media (prefers-reduced-motion: reduce)')).toEqual({
        animation: 'none',
      });
      expect(declarations(attribute)).toEqual({ animation: 'none' });
    }
  });
});
