// One compiled module, read the way a page reads it: which declarations a selector ends up with,
// under which conditions, and which of two selectors wins.
import postcss from 'postcss';

import { conditions, specificity } from './css-selectors';
import { compileModule } from './sass';

export interface Module {
  root: postcss.Root;
  /**
   * The declarations of every rule that lists exactly this selector, merged in source order. Without
   * `when`, rules under a condition do not count; with it, only those whose conditions contain it.
   */
  style: (selector: string, when?: string) => Record<string, string>;
  /** Whether the first selector beats the second on an element that both match. */
  beats: (selector: string, other: string) => boolean;
}

export function component(name: string): Module {
  const root = postcss.parse(compileModule(`components/${name}`));

  const listing = (selector: string) => {
    const found: postcss.Rule[] = [];
    root.walkRules((rule) => {
      if (rule.selectors.includes(selector)) found.push(rule);
    });
    return found;
  };

  return {
    root,
    style: (selector, when) => {
      const merged: Record<string, string> = {};
      for (const rule of listing(selector)) {
        const asked = conditions(rule).join(' ');
        if (when ? !asked.includes(when) : asked) continue;
        rule.each((node) => {
          if (node.type === 'decl') merged[node.prop] = node.value;
        });
      }
      return merged;
    },
    beats: (selector, other) => {
      const always = (rule: postcss.Rule) =>
        conditions(rule).every((name) => name === '@media (hover: hover)');
      const [start, before] = [selector, other].map((one) => {
        const found = listing(one).filter(always).at(-1)?.source?.start;
        if (!found) throw new Error(`${name} has no rule for ${one}`);
        return found.offset;
      });
      const gap = specificity(selector) - specificity(other);
      return gap === 0 ? Number(start) > Number(before) : gap > 0;
    },
  };
}
