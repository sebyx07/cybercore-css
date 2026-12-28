import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions, specificity } from './css-selectors';
import { compileModule } from './sass';

const css = compileModule('effects/scroll-progress');
const root = postcss.parse(css);

const SUPPORTED = '@supports (animation-timeline: scroll())';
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

describe('cyber-scroll-progress', () => {
  it('changes nothing on a page that does not use it', () => {
    root.walkRules((rule) => {
      if (conditions(rule).some((name) => name.startsWith('@keyframes'))) return;
      for (const selector of rule.selectors)
        expect(selector).toMatch(/\.cyber-(scroll-progress|to-top)/);
    });
  });

  it('is not there where the browser cannot drive it: a bar that stands still would lie', () => {
    expect(declarations('.cyber-scroll-progress').display).toBe('none');
    expect(declarations('.cyber-scroll-progress', SUPPORTED).display).toBe('block');
    // The rail is a line down the side: that reads without moving
    expect(declarations('.cyber-scroll-progress--rail').display).toBe('block');
  });

  it('takes no room and no clicks', () => {
    expect(declarations('.cyber-scroll-progress')).toMatchObject({
      position: 'fixed',
      'pointer-events': 'none',
    });
    expect(declarations('.cyber-scroll-progress--rail').position).toBe('absolute');
    expect(declarations('.cyber-to-top').position).toBe('fixed');
  });

  it('names its timelines after the shorthand, which resets them', () => {
    let timelines = 0;
    root.walkDecls('animation-timeline', (declaration) => {
      timelines++;
      const props = (declaration.parent as postcss.Rule).nodes.map((node) =>
        node.type === 'decl' ? node.prop : ''
      );
      expect(props.indexOf('animation')).toBeGreaterThanOrEqual(0);
      expect(props.indexOf('animation')).toBeLessThan(props.indexOf('animation-timeline'));
      expect(props.indexOf('animation')).toBeLessThan(props.indexOf('animation-range'));
    });
    expect(timelines).toBe(2);
  });

  it('gives way when the parent of a rail is placed by a class of its own', () => {
    const parents: string[] = [];
    root.walkRules(/:has\(/, (rule) => void parents.push(...rule.selectors));
    expect(parents).toHaveLength(2);
    for (const selector of parents) expect(specificity(selector)).toBe(0);
  });

  it('runs from the right in right-to-left text', () => {
    expect(declarations('.cyber-scroll-progress:dir(rtl)')).toEqual({ scale: '-1 1' });
  });

  it('is gone under reduced motion and on paper, and the rail is lit', () => {
    const bar = '.cyber-scroll-progress:not(.cyber-scroll-progress--rail)';
    const forced = ':is([data-motion=reduce], [data-motion=reduce] *)';
    expect(declarations(bar, REDUCED)).toEqual({ display: 'none' });
    expect(declarations(bar + forced)).toEqual({ display: 'none' });
    expect(declarations('.cyber-scroll-progress::before', REDUCED)).toEqual({ animation: 'none' });
    expect(declarations(`.cyber-scroll-progress${forced}::before`)).toEqual({ animation: 'none' });
    expect(declarations('.cyber-scroll-progress', '@media print')).toEqual({ display: 'none' });
  });
});

describe('cyber-to-top', () => {
  it('is hidden by its animation only, so a browser without one still has the link', () => {
    for (const prop of ['visibility', 'opacity']) {
      root.walkDecls(prop, (declaration) => {
        expect(conditions(declaration)[0]).toMatch(/^@keyframes cyber-(scroll-progress|to-top)/);
      });
    }
    expect(declarations('.cyber-to-top').animation).toBeUndefined();
    expect(declarations('.cyber-to-top', SUPPORTED).animation).toContain('cyber-to-top-in');
    // The ring is lit unless something says how far
    expect(css).toMatch(/@property --to-top-done \{[^}]*initial-value: 100%/);
    // and where @property is not known, which leaves the variable unset
    expect(declarations('.cyber-to-top::before').background).toContain('var(--to-top-done, 100%)');
  });

  it('is fully there at the end of a page that is barely longer than the window', () => {
    // 10vh to 30vh alone: a page with less than that to scroll left it half transparent
    const range = declarations('.cyber-to-top', SUPPORTED)['animation-range'];
    expect(range).toBe('normal, min(10vh, 50%) min(30vh, 100%)');
  });

  it('shows the focus ring', () => {
    expect(declarations('.cyber-to-top:focus-visible').outline).toContain('--focus-ring-color');
  });

  it('stays, without moving, under reduced motion', () => {
    expect(declarations('.cyber-to-top', REDUCED)).toEqual({ animation: 'none' });
  });
});
