// The files scripts/build-artifacts.ts writes to dist/, as its command line writes them, under plain
// Node. Whether they work from an installed package is scripts/check-package.ts.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  classesOf,
  compileModules,
  componentPropertiesOf,
  type Manifest,
  readManifest,
  tokensOf,
} from '../scripts/artifacts/sources.ts';
import { describe as describeToken, designTokens, EXTENSION } from '../scripts/artifacts/tokens.ts';
import { ATTRIBUTES } from '../scripts/artifacts/vscode.ts';
import { icons } from '../src/icons';
import { outputDir, runScript } from './build-css.ts';
import { compileModule } from './sass.ts';

interface JsonToken {
  $type: string;
  $value: unknown;
  $extensions: Record<string, { property: string; css: string }>;
}

let files: Map<string, string>;
let manifest: Manifest;
let tokenNames: string[];

const file = (path: string) => files.get(path) ?? expect.fail(`${path} is not built`);
const json = <T>(path: string) => JSON.parse(file(path)) as T;

beforeAll(() => {
  const out = outputDir();
  const { status, stderr } = runScript('build-artifacts.ts', ['--out', out]);
  expect(status, stderr).toBe(0);
  files = new Map(
    readdirSync(out, { recursive: true, encoding: 'utf8' })
      .filter((path) => statSync(join(out, path)).isFile())
      .map((path) => [path, readFileSync(join(out, path), 'utf8')])
  );
  manifest = readManifest();
  tokenNames = tokensOf(compileModules(manifest.core)).map(({ name }) => name);
});

/**
 * The winning value of every declaration, keyed by at-rules, selector and property. The default in
 * `var(--z-modal, 1000)` does not count: core sets the token, and the bundle leaves the default out.
 */
function winners(sheets: string[]): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const sheet of sheets) {
    postcss.parse(sheet).walkDecls((declaration) => {
      const context: string[] = [];
      let node = declaration.parent;
      const selectors = node?.type === 'rule' ? node.selectors : [''];
      while (node && node.type !== 'root') {
        if (node.type === 'atrule') {
          const { name, params } = node as postcss.AtRule;
          context.unshift(`@${name} ${params}`);
        }
        node = node.parent;
      }
      for (const selector of selectors) {
        const key = [...context, selector, declaration.prop].join(' | ');
        const value = declaration.value.replace(
          /var\((--[\w-]+),[^()'"]+\)/g,
          (whole, name: string) => (tokenNames.includes(name) ? `var(${name})` : whole)
        );
        declarations.set(key, `${value}${declaration.important ? '!' : ''}`);
      }
    });
  }
  return declarations;
}

describe('per-module CSS', () => {
  const modulePath = (path: string) => `modules/${path}.min.css`;

  it('has core and one file per module, each opening with the layer order', () => {
    const built = [...files.keys()].filter((path) => path.startsWith('modules/'));
    expect(built.sort()).toEqual(
      ['modules/core.min.css', ...manifest.modules.map(modulePath)].sort()
    );
    for (const path of built) {
      const first = postcss.parse(file(path)).first as postcss.AtRule;
      expect(`@${first.name} ${first.params}`, path).toBe(
        '@layer reset, base, theme, components, utilities'
      );
      expect(first.nodes, path).toBeUndefined();
    }
  });

  it('is plain ASCII, so files can be joined or inlined', () => {
    for (const [path, text] of files) {
      if (path.endsWith('.min.css'))
        expect(text.match(/[\u0080-\u{10FFFF}]/gu) ?? [], path).toEqual([]);
    }
  });

  it('needs no keyframes from a module other than core', () => {
    const keyframes = (css: string) =>
      [...css.matchAll(/@keyframes ([\w-]+)/g)].map((match) => match[1] ?? '');
    const all = new Set(keyframes(file('cybercore.full.min.css')));
    for (const path of manifest.modules) {
      const css = file(modulePath(path));
      const own = [...keyframes(css), ...keyframes(file('modules/core.min.css'))];
      const used = [...css.matchAll(/animation(?:-name)?:([^;}]+)/g)]
        .flatMap((match) => match[1]?.match(/[\w-]+/g) ?? [])
        .filter((word) => all.has(word));
      expect(
        used.filter((name) => !own.includes(name)),
        path
      ).toEqual([]);
    }
  });

  it('gives every rule the value the full bundle gives it, whatever the load order', () => {
    const paths = ['modules/core.min.css', ...manifest.modules.map(modulePath)];
    const bundle = winners([file('cybercore.full.min.css')]);
    const conflicts = (sheets: string[]) => {
      const loaded = winners(sheets);
      return [...new Set([...bundle.keys(), ...loaded.keys()])]
        .filter((key) => bundle.get(key) !== loaded.get(key))
        .map((key) => `${key}: ${bundle.get(key)} in the bundle, ${loaded.get(key)} here`);
    };
    expect(conflicts(paths.map(file)), 'manifest order').toEqual([]);
    // Two modules that set one property on one selector to different values fail here: which one
    // wins would depend on the order of the page's <link> tags.
    expect(conflicts(paths.map(file).reverse()), 'reverse order').toEqual([]);
  });
});

describe('tokens.json', () => {
  let typed: Map<string, JsonToken>;
  let byPath: Map<string, JsonToken>;

  beforeAll(() => {
    byPath = new Map();
    const walk = (node: Record<string, unknown>, path: string[]) => {
      for (const [key, child] of Object.entries(node)) {
        if (key.startsWith('$')) continue;
        const group = child as Record<string, unknown>;
        if ('$value' in group) byPath.set([...path, key].join('.'), child as JsonToken);
        else walk(group, [...path, key]);
      }
    };
    walk(json('tokens.json'), []);
    typed = new Map([...byPath.values()].map((token) => [extension(token).property, token]));
  });

  const extension = (token: JsonToken) =>
    token.$extensions[EXTENSION] ?? expect.fail('a token has no Cybercore extension');
  const value = (name: string) => typed.get(name)?.$value;

  it('holds every token once, and names the ones the format has no type for', () => {
    const { $extensions } = json<{ $extensions: Record<string, { untyped: object }> }>(
      'tokens.json'
    );
    const untyped = Object.keys($extensions[EXTENSION]?.untyped ?? {});
    // Four corner radii in one value. A new name here means scripts/artifacts/tokens.ts cannot
    // read the token's value yet.
    expect(untyped).toEqual(['--radius-cyber']);
    expect([...typed.keys(), ...untyped].sort()).toEqual([...tokenNames].sort());
    expect(byPath.size).toBe(typed.size);
  });

  it('points every alias at a token of the same type', () => {
    const aliases = [...byPath.values()].filter((token) => typeof token.$value === 'string');
    expect(aliases.length).toBeGreaterThan(20);
    for (const alias of aliases) {
      const target = byPath.get(String(alias.$value).slice(1, -1));
      expect(target?.$type, extension(alias).property).toBe(alias.$type);
    }
  });

  it('resolves color-mix() to the colour a browser paints', () => {
    // Read back from Chromium with getImageData.
    expect(value('--cyber-cyan-100')).toMatchObject({ colorSpace: 'srgb', hex: '#e1fdff' });
    expect(value('--cyber-magenta-900')).toMatchObject({ hex: '#2e020d' });
    expect(value('--color-bg-overlay')).toMatchObject({ hex: '#010204', alpha: 0.8 });
  });

  it('keeps what a fluid or em value loses', () => {
    expect(value('--space-md')).toEqual({ value: 1.88, unit: 'rem' });
    expect(extension(typed.get('--space-md')!).css).toMatch(/^clamp\(1\.5rem, /);
    expect(value('--tracking-wide')).toBe(0.05);
    expect(extension(typed.get('--tracking-wide')!).css).toBe('0.05em');
  });

  it('resolves a length that another token scales', () => {
    const [, clip] = designTokens([
      { name: '--cut-scale', css: '1' },
      { name: '--clip-xs', css: 'calc(4px * var(--cut-scale))' },
    ]);
    expect(clip?.typed).toMatchObject({ type: 'dimension', value: { value: 4, unit: 'px' } });
  });

  it('gives up on a one-word value it does not know, instead of never ending', () => {
    const [token] = designTokens([{ name: '--mystery', css: 'somewhere' }]);
    expect(token?.typed).toBeNull();
  });

  it('refuses a font stack that reads another token: a family has to be a name', () => {
    const stack = { name: '--font-second', css: '"Orbitron", var(--font-display)' };
    expect(() => designTokens([stack])).toThrow(/--font-second.*var\(--font-display\)/);
  });

  it('types a bare zero like the rest of its scale', () => {
    expect(value('--radius-none')).toEqual({ value: 0, unit: 'px' });
    expect(value('--z-base')).toBe(0);
  });

  it('describes every token', () => {
    // Add the scale to SCALES in scripts/artifacts/tokens.ts.
    expect(tokenNames.filter((name) => describeToken(name) === undefined)).toEqual([]);
  });
});

describe('type unions', () => {
  const members = (path: string, type: string) => {
    const union = new RegExp(`export type ${type} =([^;]*);`).exec(file(path))?.[1] ?? '';
    return [...union.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  };

  it('name every class, split by whether the default bundle has it', () => {
    const bundled = classesOf(compileModule('cybercore'));
    const all = classesOf(file('cybercore.full.min.css'));
    expect(members('classes.d.ts', 'CyberBundleClass')).toEqual(bundled);
    expect(members('classes.d.ts', 'CyberExtraClass')).toEqual(
      all.filter((name) => !bundled.includes(name))
    );
  });

  it('name the classes without the prefix, too', () => {
    const all = new Set<string>();
    postcss.parse(file('cybercore.full.min.css')).walkRules(({ selector }) => {
      for (const [, name = ''] of selector.matchAll(/\.([a-z][\w-]*)/gi)) all.add(name);
    });
    expect(all).toContain('syntax-keyword');
    expect(
      [
        ...members('classes.d.ts', 'CyberBundleClass'),
        ...members('classes.d.ts', 'CyberExtraClass'),
      ].sort()
    ).toEqual([...all].sort());
  });

  it('name every token', () => {
    expect(members('tokens.d.ts', 'CyberToken')).toEqual(tokenNames);
  });
});

describe('the component properties in llms.txt', () => {
  it('have the ones a component only reads, with a default in the var()', () => {
    const tokens = new Set(tokenNames);
    const missing: string[] = [];
    for (const path of manifest.modules) {
      const css = compileModule(path);
      const listed = componentPropertiesOf(css, tokens);
      expect(listed.filter((name) => tokens.has(name))).toEqual([]);
      for (const [, name = ''] of css.matchAll(/var\((--[\w-]+)/g)) {
        if (!tokens.has(name) && !listed.includes(name)) missing.push(`${path} ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('VS Code custom data', () => {
  interface Entry {
    name: string;
    description: { kind: string; value: string };
    values?: { name: string }[];
    valueSet?: string;
  }

  it('describes every token with its value', () => {
    const { properties } = json<{ properties: Entry[] }>('vscode/css-custom-data.json');
    expect(properties.map(({ name }) => name)).toEqual(tokenNames);
    const text = properties.find(({ name }) => name === '--cyber-cyan-100')?.description.value;
    expect(text).toContain('color-mix(in oklab, var(--cyber-cyan-500) 20%, white)');
    expect(text).toContain('#e1fdff');
  });

  it('offers the values of the theming attributes', () => {
    const { globalAttributes } = json<{ globalAttributes: Entry[] }>(
      'vscode/html-custom-data.json'
    );
    // An attribute the theme layer reads needs a line in ATTRIBUTES, scripts/artifacts/vscode.ts.
    expect(globalAttributes.map(({ name }) => name).sort()).toEqual(Object.keys(ATTRIBUTES).sort());
    const attribute = (name: string) => globalAttributes.find((entry) => entry.name === name);
    const values = (name: string) => attribute(name)?.values?.map((value) => value.name);
    expect(values('data-theme')).toEqual(expect.arrayContaining(['cyan', 'magenta', 'acid']));
    expect(values('data-contrast')).toEqual(['high']);
    expect(values('data-motion')).toEqual(['reduce']);
    expect(attribute('data-glow')).toMatchObject({ valueSet: 'v' });
  });
});

describe('tailwind.css', () => {
  // Namespaces both libraries use: https://tailwindcss.com/docs/theme#theme-variable-namespaces
  const SHARED =
    /^--(font|text|leading|tracking|radius|ease|shadow|spacing|container|breakpoint|blur|animate|aspect|perspective)-/;

  it('maps theme variables to tokens that exist, without emitting them', () => {
    const theme = postcss
      .parse(file('tailwind.css'))
      .nodes.filter((node) => node.type !== 'comment');
    expect(theme).toHaveLength(1);
    // Without `reference`, Tailwind writes `--text-xs: var(--text-xs)` on :root: a cycle.
    expect(theme[0]).toMatchObject({ name: 'theme', params: 'inline reference' });
    postcss.parse(file('tailwind.css')).walkDecls((declaration) => {
      expect(tokenNames).toContain(/^var\((--[\w-]+)\)$/.exec(declaration.value)?.[1]);
    });
  });

  it('takes over every name Tailwind also defines, so its defaults never replace a token', () => {
    const variables = new Map<string, string>();
    postcss.parse(file('tailwind.css')).walkDecls(({ prop, value }) => {
      variables.set(prop, value);
    });
    for (const name of tokenNames.filter((token) => SHARED.test(token))) {
      expect(variables.get(name), name).toBe(`var(${name})`);
    }
    expect(variables.get('--color-cyber-cyan-500')).toBe('var(--cyber-cyan-500)');
    expect(variables.get('--color-cyber-accent')).toBe('var(--color-accent)');
  });
});

describe('icons', () => {
  // Without a size of its own an inline <svg> is as wide as its parent, or 0 in a flex row
  it('has one symbol and one file per icon, drawn like the icon itself', () => {
    const sprite = file('icons.svg');
    const names = Object.keys(icons);
    expect(sprite.match(/<symbol /g)).toHaveLength(names.length);
    for (const name of names) {
      const own = file(`icons/${name}.svg`).trim();
      const [, attributes = '', content = ''] =
        /^<svg xmlns="[^"]+" width="24" height="24"([^>]*)>(.*)<\/svg>$/.exec(own) ?? [];
      // A <use> inherits no stroke or viewBox from the sprite, so the symbol has to carry them.
      expect(attributes, name).toMatch(/ viewBox="0 0 24 24" (fill|stroke)=/);
      expect(sprite).toContain(`<symbol id="cyber-icon-${name}"${attributes}>${content}</symbol>`);
    }
  });
});
