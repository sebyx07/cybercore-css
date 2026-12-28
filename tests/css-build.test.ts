// scripts/build-css.ts: its command line, and the two files it writes. What postcss.config.js does to
// the minified one is css-minify.test.ts; what is in them, css-output.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { parse, type AtRule, type Rule } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

import { minify } from '../scripts/artifacts/css.ts';
import { outputDir, runScript } from './build-css.ts';
import { compileModule, SCSS } from './sass.ts';

const OUT = outputDir();
let css: string;
let min: string;

beforeAll(() => {
  const { status, stderr } = runScript('build-css.ts', ['--out', OUT]);
  expect(status, stderr).toBe(0);
  css = readFileSync(join(OUT, 'cybercore.css'), 'utf8');
  min = readFileSync(join(OUT, 'cybercore.min.css'), 'utf8');
});

describe('the build', () => {
  it('writes both files and the source map, and nothing else', () => {
    expect(readdirSync(OUT).sort()).toEqual([
      'cybercore.css',
      'cybercore.css.map',
      'cybercore.min.css',
    ]);
  });

  it('writes the CSS that the other tests read', () => {
    const read = `${compileModule('cybercore')}\n\n/*# sourceMappingURL=cybercore.css.map */\n`;
    // Not toBe(read): a failure would print both files.
    expect(css === read).toBe(true);
  });

  it('maps the readable file to the sources, from where it was written', () => {
    const { sources, file } = JSON.parse(readFileSync(join(OUT, 'cybercore.css.map'), 'utf8')) as {
      sources: string[];
      file: string;
    };
    expect(file).toBe('cybercore.css');
    const files = sources.map((source) => resolve(dirname(join(OUT, file)), source));
    expect(files).toContain(join(SCSS, 'components/_buttons.scss'));
  });

  it('refuses a target it does not know', () => {
    const { status, stderr } = runScript('build-css.ts', ['--out', OUT, 'minified', 'typo']);
    expect(status).toBe(2);
    expect(stderr).toContain('unknown target typo');
  });
});

describe('cybercore.css', () => {
  it('has no SCSS syntax left', () => {
    expect(css).not.toMatch(/\$[a-zA-Z]/);
    expect(css).not.toMatch(/@(use|forward|include|mixin)\s/);
  });

  it('has layers and balanced braces', () => {
    expect(css).toMatch(/@layer/);
    expect(css.match(/{/g)).toHaveLength((css.match(/}/g) ?? []).length);
  });
});

describe('cybercore.min.css', () => {
  it('is smaller', () => {
    expect(min.length).toBeGreaterThan(0);
    expect(min.length).toBeLessThan(css.length);
  });

  // Sass marks compressed output that is not ASCII with a byte order mark. Pasted into a <style>,
  // the mark becomes part of the first rule, which is dropped, and the tokens with it.
  it('is plain ASCII, so the file also works inlined or joined to another', () => {
    expect(min.match(/[\u0080-\u{10FFFF}]/gu) ?? []).toEqual([]);
    expect(min.startsWith('@layer ')).toBe(true);
  });

  it('escapes characters without merging them into the text that follows', async () => {
    const escaped = await minify(
      '.a::before{content:"→"}.b::before{content:"→b"}.c::before{content:"× 2"}.d::before{content:"sKk"}'
    );
    expect(escaped).toContain('.a:before{content:"\\2192"}');
    expect(escaped).toContain('.b:before{content:"\\2192 b"}');
    expect(escaped).toContain('.c:before{content:"\\d7  2"}');
    expect(escaped).toContain('.d:before{content:"sKk"}');
  });

  it('keeps layers and values', async () => {
    const optimized = await minify(`@charset "UTF-8";
      /*! remove this comment */
      @layer components {
        .example { margin: 1rem 2em; z-index: 123; user-select: none; color: #ffffff; }
      }`);

    const layer = parse(optimized).nodes.find(
      (node): node is AtRule =>
        node.type === 'atrule' && node.name === 'layer' && node.params === 'components'
    );
    const rule = layer?.nodes?.find(
      (node): node is Rule => node.type === 'rule' && node.selector === '.example'
    );

    expect(optimized).toContain('@charset "UTF-8"');
    expect(optimized).not.toContain('remove this comment');
    expect(rule).toBeDefined();
    expect(optimized).toContain('1rem');
    expect(optimized).toContain('2em');
    expect(optimized).toMatch(/z-index:\s*123/);
    expect(
      rule?.nodes.some(
        (node) =>
          node.type === 'decl' && node.prop === '-webkit-user-select' && node.value === 'none'
      )
    ).toBe(true);
    expect(optimized).not.toContain('#ffffff');
  });
});
