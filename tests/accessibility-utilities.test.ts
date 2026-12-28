import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compileModule } from './sass';

const root = postcss.parse(compileModule('utilities/accessibility'));

function declarations(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls((declaration) => void (found[declaration.prop] = declaration.value));
  });
  return found;
}

describe('cyber-sr-only-focusable', () => {
  // A skip link is mostly a button as well. `position: static` took the containing block from its
  // frame, which then went round the whole page; `inherit` gave it the padding of its parent.
  it.each([':focus', ':focus-within'])('gives everything back on %s that hiding took', (state) => {
    const hidden = declarations('.cyber-sr-only');
    const shown = declarations(`.cyber-sr-only-focusable${state}`);
    expect(Object.keys(hidden).length).toBeGreaterThan(5);
    expect(Object.keys(shown).sort()).toEqual(Object.keys(hidden).sort());
    for (const [prop, value] of Object.entries(shown)) expect(value, prop).toBe('revert-layer');
  });
});

describe('cyber-motion-reduce', () => {
  it('may move when reduced motion is asked for with data-motion, not only by the system', () => {
    expect(declarations('.cyber-motion-reduce')).toEqual({});
    expect(
      declarations('.cyber-motion-reduce:not([data-motion=reduce], [data-motion=reduce] *)')
    ).toEqual({ transition: 'none', animation: 'none' });
  });
});

describe('cyber-focus-visible', () => {
  it('gets thicker with the ring of everything else under high contrast', () => {
    expect(declarations('.cyber-focus-visible:focus-visible').outline).toBe(
      'var(--focus-ring-width, 2px) solid var(--color-accent)'
    );
  });
});
