// What the framework does to a page before any class is used: reset and element defaults.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions } from './css-selectors';
import { compileModule } from './sass';

const parse = (name: string) => postcss.parse(compileModule(`core/${name}`));

/** The declarations of the unconditional rules that list this selector. */
function declarations(root: postcss.Root, selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector) || conditions(rule).length > 0) return;
    rule.walkDecls((declaration) => void (found[declaration.prop] = declaration.value));
  });
  return found;
}

describe('html', () => {
  const html = declarations(parse('reset'), 'html');

  it('keeps the text size a reader has set in the browser', () => {
    // Every token is in rem: a size in px here would pin all of them (WCAG 1.4.4)
    expect(html['font-size']).toBe('100%');
  });

  it('is not inflated by a phone turned on its side', () => {
    expect(html['text-size-adjust']).toBe('100%');
  });
});

describe('code', () => {
  it('is one box in a <pre>, not a broken one on every line', () => {
    expect(declarations(parse('base'), 'code').border).toBeTruthy();
    expect(declarations(parse('base'), 'pre code')).toEqual({ display: 'inline-block' });
  });
});

describe('dialog', () => {
  it('is centred when nothing styles it: `*` took its margin', () => {
    const reset = parse('reset');
    expect(declarations(reset, '*').margin).toBe('0');
    // With a class it stays where it was: `cyber-modal` on a <dialog> fills the window from 0
    expect(declarations(reset, ':where(dialog:not([class]))')).toEqual({ margin: 'auto' });
    const css = reset.toString();
    expect(css.indexOf('dialog:not([class])')).toBeGreaterThan(css.indexOf('*'));
  });
});
