// One override has to reach everything it is documented to reach: an accent theme every accent
// colour, a font token every use of the font, an effect token the effect, --cut-scale every corner.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { readManifest, SCSS } from '../scripts/artifacts/sources.ts';
import { contrast, splitArgs, tokensFor } from './css-color';

const { modules: MODULES } = readManifest();
const PAINTED = MODULES.filter((name) => !name.startsWith('utilities/'));
const compile = (module: string) =>
  postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css);
const core = sass.compileString('@use "core";', { loadPaths: [SCSS] }).css;

/** The raw colours a value ends in, with every custom property followed to its definition. */
function leaves(value: string, tokens: Map<string, string>): string[] {
  const names = [...value.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1] ?? '');
  const raw = value.match(/#[\da-f]{3,8}\b/gi) ?? [];
  // A literal behind a token that exists is never used
  const used = names.length > 0 ? raw.filter((hex) => !value.includes(`, ${hex})`)) : raw;
  return [...used, ...names.flatMap((name) => leaves(tokens.get(name) ?? '', tokens))];
}

describe('accent themes', () => {
  const tokens = tokensFor(core, [':root', '[data-theme=scarlet]']);
  const cyan = new Set(
    [...tokens].filter(([name]) => name.startsWith('--cyber-cyan-')).map(([, value]) => value)
  );
  /** Cyan by name, by meaning or by design. Everything else that is cyan follows the accent. */
  const CYAN_ON_PURPOSE = [
    /--cyan(?![\w-])/, // colour modifiers
    /spinner--(magenta|yellow|green)/, // the second ring, in contrast to the named hue
    /alert--info|terminal__line--info/, // information, whatever the theme
    /\.syntax-/, // a syntax palette
    /neon-border|card--holo/, // rainbows of every hue
    /^\.cyber-glitch$/, // a colour split: always cyan against magenta
  ];

  it.each(PAINTED)('reach every accent colour of %s', (module) => {
    const stuck: string[] = [];
    compile(module).walkDecls((decl) => {
      const rule = decl.parent as postcss.Rule;
      const where = rule.type === 'rule' ? rule.selector : '';
      if (CYAN_ON_PURPOSE.some((pattern) => pattern.test(where))) return;
      if (leaves(decl.value, tokens).some((colour) => cyan.has(colour))) {
        stuck.push(`${where} { ${decl.prop}: ${decl.value} }`);
      }
    });
    expect(stuck).toEqual([]);
  });
});

describe('fonts', () => {
  it.each(MODULES)('%s names no font itself, so a font token reaches it', (module) => {
    compile(module).walkDecls('font-family', ({ value, parent }) => {
      expect(value, parent?.toString().split('{')[0]).toMatch(
        /^(inherit|var\(--font-(display|orbitron|body|mono)\))$/
      );
    });
  });
});

describe('--cyber-cyan-800', () => {
  it('follows an override of --cyber-cyan-500, and lies between its neighbours without one', () => {
    const tokens = tokensFor(core, [':root']);
    expect(tokens.get('--cyber-cyan-800')).toContain('var(--cyber-cyan-500)');
    const onBlack = (step: number) => contrast(`var(--cyber-cyan-${step})`, ['#000'], tokens);
    expect(onBlack(800)).toBeLessThan(onBlack(700));
    expect(onBlack(800)).toBeGreaterThan(onBlack(900));
  });
});

describe('the font tokens', () => {
  // A page may point any of them at another. If ours did as well, the two would form a cycle, and
  // the browser drops both
  it.each(['display', 'orbitron', 'body', 'mono'])('--font-%s reads no other token', (name) => {
    expect(tokensFor(core, [':root']).get(`--font-${name}`)).toMatch(
      /^[^()]+, (sans-serif|monospace)$/
    );
  });
});

describe('effect tokens', () => {
  const tokens = tokensFor(core, [':root']);
  const opacity = (module: string, selector: string, setting?: string) => {
    let value = '';
    compile(module).walkRules(selector, (rule) => {
      rule.walkDecls('opacity', (decl) => void (value = decl.value));
    });
    const [, name = '', factor = ''] =
      /^calc\(var\((--[\w-]+), [\d.]+\) \* ([\d.]+)\)$/.exec(value) ?? [];
    return Number(setting ?? tokens.get(name)) * Number(factor);
  };

  it.each([
    ['--scanline-opacity', 'effects/scanlines', '.cyber-scanlines::after', 1],
    ['--noise-opacity', 'effects/noise', '.cyber-noise::before', 0.15],
  ])(
    '%s sets how strong the overlay is, and its default changes nothing',
    (_, module, selector, look) => {
      expect(opacity(module, selector)).toBeCloseTo(look, 5);
      expect(opacity(module, selector, '0')).toBe(0); // high contrast sets both to 0
    }
  );

  it('the flicker trembles around the strength that is set, it does not blank the lines', () => {
    const steps: number[] = [];
    compile('effects/scanlines').walkAtRules('keyframes', (frames) => {
      if (!frames.params.includes('flicker')) return;
      frames.walkDecls('opacity', ({ value }) => {
        steps.push(
          Number(/\* ([\d.]+)\)$/.exec(value)?.[1]) * Number(tokens.get('--scanline-opacity'))
        );
      });
    });
    expect(steps.length).toBeGreaterThan(0);
    for (const step of steps) expect(step).toBeGreaterThan(0.8);
  });
});

describe('--glow-intensity', () => {
  const PARENTHESES = /\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g;

  // Light all around a shape: a coloured shadow without offset. Dark ones make text readable or
  // lift a panel, and a shadow without blur is a line.
  it.each(MODULES)('%s: scales every glow, so 0 turns it off', (module) => {
    const fixed: string[] = [];
    compile(module).walkDecls(/^(box-shadow|text-shadow|filter|--[\w-]+-glow)$/, (decl) => {
      const shadows =
        decl.prop === 'filter' ? decl.value.split('drop-shadow(').slice(1) : splitArgs(decl.value);
      for (const shadow of shadows) {
        const words = shadow.replace(PARENTHESES, '()').split(/\s+/);
        const [x, y, blur = '0'] = words.filter((word) => word !== 'inset');
        if (x !== '0' || y !== '0' || !/[1-9(]/.test(blur)) continue;
        if (/--cyber-void-|rgba?\(0,? 0,? 0/.test(shadow)) continue;
        if (!shadow.includes('--glow-intensity')) fixed.push(`${decl.prop}: ${shadow}`);
      }
    });
    expect(fixed).toEqual([]);
  });
});

describe('--cut-scale', () => {
  it('is 1, and scales every --clip-* token', () => {
    const tokens = tokensFor(core, [':root']);
    expect(tokens.get('--cut-scale')).toBe('1');
    const clips = [...tokens].filter(([name]) => name.startsWith('--clip-'));
    expect(clips).toHaveLength(5);
    for (const [name, value] of clips) {
      expect(value, name).toMatch(/^calc\(\d+px \* var\(--cut-scale\)\)$/);
    }
  });

  const SCALED = /[\d.]+(px|rem|%) \* var\(--cut-scale, 1\)/g;

  it('scales the default cut of every component, and leaves a cut a page sets alone', () => {
    const cuts: string[] = [];
    const stuck: string[] = [];
    for (const module of PAINTED) {
      compile(module).walkDecls(({ prop, value, parent }) => {
        const shape = value.includes('polygon(');
        // The one corner that is painted instead of cut: a triangle in a gradient
        const fold = /^background/.test(prop) && value.includes('linear-gradient(225deg');
        if (!shape && !fold && !/^--[\w-]+-cut$/.test(prop)) return;
        if (prop.startsWith('--') && value.startsWith('var(')) return; // another variable's cut
        // Stripes, not a corner
        if (value.includes('repeating-linear-gradient')) return;
        cuts.push(`${module} ${prop}`);
        const rest = value
          .replace(SCALED, 'cut')
          .replace(/var\(--[\w-]*(cut|edge)(, [\d.]+px)?\)/g, 'cut')
          .replace(/\d+deg/g, '');
        // What is left may only name the corners of the box
        if (/(?<![\w.%])(?!0\b|100%)[\d.]+(px|rem|%)?/.test(rest)) {
          stuck.push(`${module} ${parent?.toString().split('{')[0]?.trim()} { ${prop}: ${value} }`);
        }
      });
    }
    expect(stuck).toEqual([]);
    expect(cuts.length).toBeGreaterThan(15);
    // Scaled inside the frame, a page's own `--btn-cut: 4px` would change as well, and a plain 0
    // would be no length
    const { css } = sass.compileString('@use "components/kit"; .x { @include kit.cut-frame; }', {
      loadPaths: [SCSS],
    });
    expect(css).not.toContain('--cut-scale');
  });
});
