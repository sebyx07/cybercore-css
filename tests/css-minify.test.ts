// What postcss.config.js does to the minified build beyond cssnano: the browser list it prefixes
// for, and the two rewrites of its own, which must not change what a browser computes.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postcss from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildCss, outputDir } from './build-css';

const OUT = outputDir();
const CONFIG = pathToFileURL(join(__dirname, '../postcss.config.js')).href;

/** Runs a snippet through the production PostCSS configuration. */
function optimize(name: string, css: string): string {
  const dir = join(OUT, name);
  mkdirSync(dir);
  writeFileSync(join(dir, 'cybercore.min.css'), css);
  buildCss(dir, 'optimize');
  return readFileSync(join(dir, 'cybercore.min.css'), 'utf8').trim();
}

describe('browser targets', () => {
  it('are the versions the README promises', async () => {
    const readme = readFileSync(join(__dirname, '../README.md'), 'utf8');
    const promised = [
      ...readme.matchAll(/^\| (Chrome and Edge|Firefox|Safari) +\| ([\d.]+)\+/gm),
    ].flatMap(([, name, version]) =>
      name === 'Chrome and Edge'
        ? [`chrome >= ${version}`, `edge >= ${version}`]
        : name === 'Safari'
          ? [`safari >= ${version}`, `ios_saf >= ${version}`]
          : [`firefox >= ${version}`]
    );
    const { BROWSERS } = (await import(CONFIG)) as { BROWSERS: string[] };
    expect([...BROWSERS].sort()).toEqual(promised.sort());
  });

  it('get the prefixes they need, and no others', () => {
    const css = optimize(
      'prefixes',
      '.a { backdrop-filter: blur(2px); mask: none; user-select: none; tab-size: 2; object-fit: cover; }'
    );
    // Safari before 18, Chrome before 120, every Safari
    expect(css).toContain('-webkit-backdrop-filter:');
    expect(css).toContain('-webkit-mask:');
    expect(css).toContain('-webkit-user-select:');
    expect(css).not.toMatch(/-(moz|ms|o)-/);
  });
});

describe('the artifact build', () => {
  it('minifies, also when the configuration was loaded for development before', () => {
    const url = (path: string) => JSON.stringify(pathToFileURL(join(__dirname, '..', path)).href);
    const script = `
      await import(${url('postcss.config.js')});
      const { buildCss } = await import(${url('scripts/artifacts/css.ts')});
      const files = await buildCss({ core: ['core/layers'], modules: ['components/breadcrumb'], sassOnly: [] });
      process.stdout.write(files.get('modules/components/breadcrumb.min.css'));`;
    const css = execFileSync('node', ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'development' },
    });
    expect(css).toContain('--breadcrumb-accent:var(');
  });
});

describe('cascade layers', () => {
  it('joins neighbouring blocks of one layer and keeps the rule order', () => {
    expect(
      optimize(
        'layers',
        '@layer a, b; @layer a { .x { color: red; } } @layer a { .y { color: blue; } .x { color: tan; } }'
      )
    ).toBe('@layer a, b;@layer a{.x{color:red}.y{color:blue}.x{color:tan}}');
  });

  it('never moves a block across another layer or an unlayered rule', () => {
    const css =
      '@layer a{.x{color:red}}@layer b{.x{color:blue}}@layer a{.x{color:tan}}.x{top:0}@layer a{.y{color:red}}';
    expect(optimize('interleaved', css)).toBe(css);
  });

  it('keeps layers without a name apart: each one is a layer of its own', () => {
    const css = '@layer{.x.y{color:red}}@layer{.x{color:blue}}';
    expect(optimize('anonymous', css)).toBe(css);
  });
});

describe('spellings cssnano leaves', () => {
  it('get their short form, which means the same', () => {
    const css = optimize(
      'spellings',
      `.a { width: calc(2px * var(--x)); transition: color var(--t) ease, top 1s ease-in; }
       .b { background: transparent; }
       .d::after { content: "2 * 2"; } .e { transition: ease var(--t); }`
    );
    expect(css).toContain('.a{width:calc(2px*var(--x));transition:color var(--t),top 1s ease-in}');
    expect(css).toContain('.b{background:none}');
    expect(css).toContain('content:"2 * 2"');
  });
});

describe('the default in a var()', () => {
  const uses =
    '@layer c { .x { z-index: var(--z, 5); color: var(--c, var(--d)); top: var(--own, 1px); } }';

  it('goes where the same sheet holds the token: it could never be used', () => {
    expect(
      optimize('defaults', `@layer t { :root, [data-t] { --z: 7; --c: red; } } ${uses}`)
    ).toContain('.x{z-index:var(--z);color:var(--c,var(--d));top:var(--own,1px)}');
  });

  it('stays in the sheet of one module, which may be loaded without the tokens', () => {
    expect(optimize('defaults-alone', uses)).toContain('z-index:var(--z,5)');
    const sometimes = '@layer t { @media print { :root { --z: 7; } } .y { --z: 7; } }';
    expect(optimize('defaults-print', `${sometimes} ${uses}`)).toContain('z-index:var(--z,5)');
  });
});

describe('custom property values', () => {
  let values: Map<string, string>;

  beforeAll(() => {
    const css = optimize(
      'values',
      `:root {
        --mix: color-mix(in oklab, var(--b) 20%, #fff);
        --fluid: clamp(0.25rem, 0.23rem + 0.09vw, 10.05rem);
        --minus: calc(100% - 0.5px);
        --font: "Exo 2", system-ui;
        --text: "0.5, a";
        --quoted: "a\\"  b, 0.5";
        --file: url("a)  b, 0.5");
        --icon: url("data:image/svg+xml,%3Csvg d='M0 0, 0.5 0.5'/%3E");
        --pair: 0 0.5rem;
        --faded: color-mix(in srgb, var(--b) 9%, transparent);
        --nested: color-mix(in srgb, var(--b, var(--c, red)) 9%, transparent);
        --word: "(a, transparent)";
        --anim: var(--override, transparent);
        --hex: A\\42  C;
        --hex-comma: \\42  , C;
        --escaped: a\\,  b;
        --empty: ;
      }`
    );
    values = new Map();
    postcss.parse(css).walkDecls((decl) => void values.set(decl.prop, decl.value));
  });

  it('lose the spaces and zeros that mean nothing', () => {
    expect(values.get('--mix')).toBe('color-mix(in oklab,var(--b) 20%,#fff)');
    expect(values.get('--fluid')).toBe('clamp(.25rem,.23rem + .09vw,10.05rem)');
    expect(values.get('--pair')).toBe('0 .5rem');
    expect(values.get('--faded')).toBe('color-mix(in srgb,var(--b) 9%,#0000)');
    expect(values.get('--nested')).toBe('color-mix(in srgb,var(--b,var(--c,red)) 9%,#0000)');
  });

  it('keep the space that ends an escape apart from the one behind it', () => {
    // \42 and a space are the letter B: with the second space gone, "AB C" became "ABC"
    expect(values.get('--hex')).toBe('A\\42  C');
    expect(values.get('--hex-comma')).toBe('\\42 ,C');
    expect(values.get('--escaped')).toBe('a\\, b');
  });

  it('keep the word transparent where it may be a name and no colour', () => {
    expect(values.get('--anim')).toBe('var(--override,transparent)');
  });

  it('keep the spaces calc() needs, strings and data URIs', () => {
    expect(values.get('--minus')).toBe('calc(100% - .5px)');
    expect(values.get('--font')).toBe('"Exo 2",system-ui');
    expect(values.get('--text')).toBe('"0.5, a"');
    expect(values.get('--word')).toBe('"(a, transparent)"');
    expect(values.get('--quoted')).toBe(`'a"  b, 0.5'`);
    expect(values.get('--file')).toBe('url("a)  b, 0.5")');
    expect(values.get('--icon')).toBe(`url("data:image/svg+xml,%3Csvg d='M0 0, 0.5 0.5'/%3E")`);
    expect(values.has('--empty')).toBe(true);
  });
});
