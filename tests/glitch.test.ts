// Glitch text is the text plus two coloured copies of it. The copies are decoration: they sit under
// the text, whatever its colour and whatever box it stands in, and nobody reads or hears them.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions } from './css-selectors';
import { compileModule } from './sass';

const parse = (path: string) => postcss.parse(compileModule(path));
const glitch = parse('effects/glitch');

/** Every value a selector gets for `prop`, in source order, from rules in this at-rule (default: none). */
function values(root: postcss.Root, selector: string, prop: string, condition = ''): string[] {
  const found: string[] = [];
  root.walkDecls(prop, (decl) => {
    const rule = decl.parent as postcss.Rule;
    if (rule.type === 'rule' && rule.selectors.includes(selector)) {
      if (conditions(rule).join() === condition) found.push(decl.value);
    }
  });
  return found;
}

describe.each(['.cyber-glitch', '.cyber-heading'])('%s', (host) => {
  const copies = [`${host}::before`, `${host}::after`];

  it('keeps its copies under the text: over it, magenta turns cyan text white', () => {
    for (const copy of copies) expect(values(glitch, copy, 'z-index')).toEqual(['-1']);
  });

  it('keeps its copies in front of the box it stands in', () => {
    expect(values(glitch, host, 'isolation')).toEqual(['isolate']);
  });

  it('is announced once: the copies have an empty text alternative', () => {
    for (const copy of copies) {
      // The first is for browsers that do not know the alternative and drop the second
      expect(values(glitch, copy, 'content')).toEqual(['attr(data-text)', 'attr(data-text)/""']);
    }
  });

  it('is plain text in forced colours, where the copies have the colour of the text', () => {
    const forced = '@media (forced-colors: active)';
    for (const copy of copies) expect(values(glitch, copy, 'display', forced)).toEqual(['none']);
  });

  it('prints as plain text', () => {
    const print = parse('themes/print');
    for (const copy of copies) {
      expect(values(print, copy, 'display', '@media print')).toEqual(['none']);
    }
  });
});

describe('.cyber-glitch--hover', () => {
  it('does not run on after a tap, which a phone takes for a hover', () => {
    const hovered: string[] = [];
    glitch.walkDecls('animation', (decl) => {
      const rule = decl.parent as postcss.Rule;
      if (decl.value !== 'none' && rule.selector.includes(':hover')) {
        hovered.push(conditions(rule).join());
      }
    });
    expect(hovered).toEqual(['@media (hover: hover)', '@media (hover: hover)']);
  });
});
