// Reduced motion and high contrast can be asked for in three ways: by the system (a media query),
// or with data-motion="reduce" / data-contrast="high" on an ancestor or on the element itself. This
// file resolves the cascade of every module for all three, so a rule that stops the wrong element,
// loses to a more specific one or misses one of the ways fails here.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { readManifest, SCSS } from '../scripts/artifacts/sources.ts';
import { compounds, conditions, specificity, withBase } from './css-selectors';

const { core: CORE, modules: MODULES } = readManifest();
const compile = (module: string) =>
  postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css);

const ATTRIBUTE_FORM = /^:is\(\[(data-\w+=\w+)\](\[data-\w+\])?, ?\[\1\]\2 \*\)$/;

// The page and everything in it
const ROOT_FORM = /^:is\(:root:root, ?:root:root \*\)$/;

type Way = 'system' | 'ancestor' | 'element';

/** Whether `selector` matches the element (and pseudo-element) that `subject` was written for. */
function matches(selector: string, subject: string, attribute: string, way: Way): boolean {
  const around = compounds(subject).map(withBase);
  const element = around.at(-1) ?? [];
  const blocks = around.flat().flatMap((name) => /^(\.[\w-]+?)__/.exec(name)?.[1] ?? []);
  const ancestors = [':root', ...around.slice(0, -1).flat(), ...blocks];
  const has =
    (where: string[], here: Way) =>
    (simple: string): boolean => {
      if (ATTRIBUTE_FORM.exec(simple)?.[1] === attribute) return way !== 'system';
      if (simple === `[${attribute}]` || simple === `[${attribute.split('=')[0]}]`) {
        return way === here;
      }
      if (ROOT_FORM.test(simple)) return true;
      const [, list] = /^:(?:is|where)\(([^()]*)\)$/.exec(simple) ?? [];
      if (list) return list.split(/,\s*/).some((name) => where.includes(name));
      return simple === '*' || where.includes(simple);
    };
  const all = compounds(selector);
  if (element.includes(':root') && all.length > 1) return false; // nothing is around <html>
  const last = all.at(-1) ?? [];
  const pseudo = (simple: string[]) => simple.find((name) => name.startsWith('::'));
  return (
    pseudo(last) === pseudo(element) &&
    last.every(has(element, 'element')) &&
    all.slice(0, -1).every((compound) => compound.every(has(ancestors, 'ancestor')))
  );
}

/** The value of `prop` that wins on the element `subject` was written for. */
function winner(root: postcss.Root, prop: string, subject: string, way: Way): string | undefined {
  let best = -1;
  let value: string | undefined;
  root.walkDecls(prop, (decl) => {
    const rule = decl.parent as postcss.Rule;
    const asked = conditions(rule).filter((name) => /reduced-motion|print/.test(name));
    if (asked.includes('@media print')) return;
    if (asked.length > 0 && asked.some((name) => name.includes('reduce)') !== (way === 'system')))
      return;
    for (const selector of rule.selectors) {
      if (!matches(selector, subject, 'data-motion=reduce', way)) continue;
      if (specificity(selector) >= best) [best, value] = [specificity(selector), decl.value];
    }
  });
  return value;
}

describe.each([...MODULES, 'core/reset'])('%s', (module) => {
  const root = compile(module);

  it('stops its own animations, whichever way reduced motion is asked for', () => {
    // A loader may fade instead of moving, so that "working" still shows
    const fades = new Set<string>();
    root.walkAtRules('keyframes', (frames) => {
      const props = new Set<string>();
      frames.walkDecls((decl) => void props.add(decl.prop));
      if ([...props].join() === 'opacity') fades.add(frames.params);
    });
    const allowed = (value = '') =>
      value === 'none' || (fades.has(value.split(' ')[0] ?? '') && value.includes('breathe'));

    const moving: string[] = [];
    root.walkDecls('animation', (decl) => {
      // Timed by a duration token: instant already
      if (decl.value === 'none' || decl.value.includes('--duration-')) return;
      const rule = decl.parent as postcss.Rule;
      if (conditions(rule).some((name) => name.includes('reduce)'))) return;
      for (const subject of rule.selectors) {
        if (subject.includes('data-motion')) continue;
        for (const way of ['system', 'ancestor', 'element'] as const) {
          const value = winner(root, 'animation', subject, way);
          if (value !== undefined && !allowed(value)) moving.push(`${subject}, ${way}: ${value}`);
        }
      }
    });
    expect(moving).toEqual([]);
  });

  it('times its transitions with the duration tokens, which are 0 under reduced motion', () => {
    root.walkDecls(/^transition(-duration)?$/, (decl) => {
      const rule = decl.parent as postcss.Rule;
      // cyber-duration-300 and friends: one rule at the end of the module stops them
      if (module === 'utilities/transitions' && /^\.cyber-duration-\d/.test(rule.selector)) return;
      expect(decl.value, rule.selector).not.toMatch(/(?<![\w-])(?!0m?s)[\d.]+m?s\b/);
    });
  });

  it('scrolls in one step', () => {
    const smooth: string[] = [];
    root.walkDecls('scroll-behavior', (decl) => {
      if (decl.value !== 'smooth') return;
      for (const subject of (decl.parent as postcss.Rule).selectors) {
        for (const way of ['system', 'ancestor', 'element'] as const) {
          const value = winner(root, 'scroll-behavior', subject, way);
          if (value === 'smooth') smooth.push(`${subject}, ${way}`);
        }
      }
    });
    expect(smooth).toEqual([]);
  });

  it('raises contrast for data-contrast="high" exactly as for the system setting', () => {
    const system = new Map<string, string>();
    const attribute = new Map<string, string>();
    root.walkRules((rule) => {
      const declarations = rule.nodes.map(String).join('; ');
      for (const selector of rule.selectors) {
        if (conditions(rule).some((name) => name.includes('prefers-contrast'))) {
          system.set(selector, declarations);
        } else if (selector.includes('data-contrast=high')) {
          const [form = ''] =
            /:is\(\[data-contrast=high\], \[data-contrast=high\] \*\)/.exec(selector) ?? [];
          attribute.set(selector.replace(form, ''), declarations);
        }
      }
    });
    expect(Object.fromEntries(attribute)).toEqual(Object.fromEntries(system));
  });
});

describe('themes/motion', () => {
  // Every sheet, in the order of the full bundle, then the utilities once more: a page may load one
  // on demand, after the bundle.
  const layers = new Map<string, postcss.Rule[]>();
  const all = [...CORE, ...MODULES, ...MODULES.filter((name) => name.startsWith('utilities/'))];
  for (const module of all) {
    compile(module).walkAtRules('layer', (layer) => {
      layer.walkRules((rule) => {
        if (!rule.some((node) => node.type === 'decl' && node.prop.startsWith('transition')))
          return;
        layers.set(layer.params, [...(layers.get(layer.params) ?? []), rule]);
      });
    });
  }

  /** The time an element ends up with; `page` where it reads a duration token. */
  function time(prop: 'transition-duration' | 'transition-delay', subject: string, way: Way) {
    for (const layer of ['utilities', 'components', 'theme', 'base', 'reset']) {
      const best = { weight: -1, value: '' };
      for (const rule of layers.get(layer) ?? []) {
        const asked = conditions(rule);
        const reduced = asked.includes('@media (prefers-reduced-motion: reduce)');
        if (asked.length > (reduced ? 1 : 0) || (reduced && way !== 'system')) continue;
        for (const selector of rule.selectors) {
          if (!matches(selector, subject, 'data-motion=reduce', way)) continue;
          rule.walkDecls(/^transition/, (decl) => {
            if (decl.prop !== prop && decl.prop !== 'transition') return;
            // No shorthand here sets a delay, so it resets one
            const value = decl.prop !== prop && prop === 'transition-delay' ? '0s' : decl.value;
            if (specificity(selector) >= best.weight) {
              Object.assign(best, { weight: specificity(selector), value });
            }
          });
        }
      }
      if (best.value) return /var\(--duration/.test(best.value) ? 'page' : best.value;
    }
    return '0s';
  }

  const duration = (subject: string, way: Way) => time('transition-duration', subject, way);

  // The tokens are 0ms in the theme layer. A page that sets them itself does it unlayered, which
  // outranks that: then these rules have to stop the transitions, the ones of utilities included.
  it('keeps transitions instant when a page sets the duration tokens itself', () => {
    const subjects = new Set<string>();
    for (const rules of layers.values()) {
      for (const rule of rules) {
        for (const selector of rule.selectors) {
          if (/\.cyber-/.test(selector) && !/data-motion|:where\(/.test(selector))
            subjects.add(selector);
        }
      }
    }
    expect(subjects.size).toBeGreaterThan(80);
    const moving: string[] = [];
    for (const subject of subjects) {
      for (const way of ['system', 'ancestor', 'element'] as const) {
        const value = duration(subject, way);
        if (!/^(0s|0\.01ms|20ms|none)$/.test(value)) moving.push(`${subject}, ${way}: ${value}`);
        const delay = time('transition-delay', subject, way);
        if (delay !== '0s') moving.push(`${subject}, ${way}: waits ${delay}`);
      }
    }
    expect(moving).toEqual([]);
  });

  it('stops the transitions of <html> as well, which `:root *` does not match', () => {
    for (const subject of [':root.cyber-transition-colors', ':root.cyber-transition::before']) {
      for (const way of ['system', 'element'] as const) {
        expect(duration(subject, way), `${subject}, ${way}`).toBe('0s');
      }
    }
  });

  it('sets no delay in a shorthand, where the test above would miss it', () => {
    for (const rule of [...layers.values()].flat()) {
      rule.walkDecls('transition', ({ value }) => {
        for (const one of value.split(/,\s*(?![^()]*\))/)) {
          expect(
            one.match(/var\(--(duration|transition)|(?<![\w-])[\d.]+m?s\b/g) ?? []
          ).not.toHaveLength(2);
        }
      });
    }
  });

  // Browsers before Chrome 117, Firefox 129 and Safari 17.4 do not know the word, and drop the
  // whole shorthand for it: the fade as well
  it.each(MODULES)('%s: asks for a discrete transition in a declaration of its own', (module) => {
    compile(module).walkDecls(/^transition/, ({ prop, value }) => {
      if (value.includes('allow-discrete')) expect(prop).toBe('transition-behavior');
    });
  });

  it('still fires transitionend where pages wait for it to remove what closed', () => {
    for (const way of ['system', 'ancestor', 'element'] as const) {
      for (const waiting of ['.cyber-modal', '.cyber-modal__dialog', '.cyber-dropdown__menu']) {
        expect(duration(waiting, way), `${waiting}, ${way}`).toBe('0.01ms');
      }
      // Over a frame: Chrome cancels a shorter one, because the host changes its z-index with it
      for (const bubble of ['.cyber-tooltip__content', '.cyber-tooltip[data-tooltip]::after']) {
        expect(duration(bubble, way), `${bubble}, ${way}`).toBe('20ms');
      }
    }
  });
});
