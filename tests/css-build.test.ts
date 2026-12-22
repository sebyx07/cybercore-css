import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { parse, type AtRule, type Rule } from 'postcss';

import { buildCss, outputDir } from './build-css';

const DIST_DIR = outputDir();

describe('CSS Build', () => {
  it('should compile SCSS to CSS without errors', () => {
    expect(() => {
      buildCss(DIST_DIR, 'expanded');
    }).not.toThrow();
  });

  it('should create cybercore.css in dist folder', () => {
    const cssPath = join(DIST_DIR, 'cybercore.css');
    expect(existsSync(cssPath)).toBe(true);
  });

  it('should create non-empty CSS output', () => {
    const cssPath = join(DIST_DIR, 'cybercore.css');
    const css = readFileSync(cssPath, 'utf-8');
    expect(css.length).toBeGreaterThan(0);
  });

  it('should compile minified CSS without errors', () => {
    expect(() => {
      buildCss(DIST_DIR, 'minified');
    }).not.toThrow();
  });

  // Sass marks compressed output that is not ASCII with a byte order mark. Pasted into a <style>,
  // the mark becomes part of the first rule, which is dropped, and the tokens with it.
  it('writes plain ASCII, so the file also works inlined or joined to another', () => {
    const minified = readFileSync(join(DIST_DIR, 'cybercore.min.css'), 'utf-8');
    expect(minified.match(/[\u0080-\u{10FFFF}]/gu) ?? []).toEqual([]);
    expect(minified.startsWith('@layer ')).toBe(true);
  });

  it('escapes characters without merging them into the text that follows', () => {
    const dir = join(DIST_DIR, 'escapes');
    mkdirSync(dir);
    writeFileSync(
      join(dir, 'cybercore.min.css'),
      '.a::before{content:"→"}.b::before{content:"→b"}.c::before{content:"× 2"}.d::before{content:"sKk"}'
    );
    buildCss(dir, 'optimize');
    const css = readFileSync(join(dir, 'cybercore.min.css'), 'utf-8');
    expect(css).toContain('.a:before{content:"\\2192"}');
    expect(css).toContain('.b:before{content:"\\2192 b"}');
    expect(css).toContain('.c:before{content:"\\d7  2"}');
    expect(css).toContain('.d:before{content:"sKk"}');
  });

  it('optimizes production CSS while preserving layers and values', () => {
    const input = `@charset "UTF-8";
      /*! remove this comment */
      @layer components {
        .example { margin: 1rem 2em; z-index: 123; user-select: none; color: #ffffff; }
      }`;
    const dir = join(DIST_DIR, 'optimize');
    mkdirSync(dir);
    writeFileSync(join(dir, 'cybercore.min.css'), input);
    buildCss(dir, 'optimize', { BROWSERSLIST: 'Safari 15.4' });
    const css = readFileSync(join(dir, 'cybercore.min.css'), 'utf-8');

    const layer = parse(css).nodes.find(
      (node): node is AtRule =>
        node.type === 'atrule' && node.name === 'layer' && node.params === 'components'
    );
    const rule = layer?.nodes?.find(
      (node): node is Rule => node.type === 'rule' && node.selector === '.example'
    );

    expect(css).toContain('@charset "UTF-8"');
    expect(css).not.toContain('remove this comment');
    expect(rule).toBeDefined();
    expect(css).toContain('1rem');
    expect(css).toContain('2em');
    expect(css).toMatch(/z-index:\s*123/);
    expect(
      rule?.nodes.some(
        (node) =>
          node.type === 'decl' && node.prop === '-webkit-user-select' && node.value === 'none'
      )
    ).toBe(true);
    expect(css).not.toContain('#ffffff');
  });

  it('should create cybercore.min.css in dist folder', () => {
    const minCssPath = join(DIST_DIR, 'cybercore.min.css');
    expect(existsSync(minCssPath)).toBe(true);
  });

  it('should produce smaller minified output', () => {
    const cssPath = join(DIST_DIR, 'cybercore.css');
    const minCssPath = join(DIST_DIR, 'cybercore.min.css');

    const css = readFileSync(cssPath, 'utf-8');
    const minCss = readFileSync(minCssPath, 'utf-8');

    expect(minCss.length).toBeLessThan(css.length);
  });

  it('should not contain SCSS syntax in output', () => {
    const cssPath = join(DIST_DIR, 'cybercore.css');
    const css = readFileSync(cssPath, 'utf-8');

    // SCSS-specific syntax that shouldn't appear in compiled CSS
    expect(css).not.toMatch(/\$[a-zA-Z]/); // SCSS variables
    expect(css).not.toMatch(/@use\s/); // @use statements
    expect(css).not.toMatch(/@forward\s/); // @forward statements
    expect(css).not.toMatch(/@include\s/); // @include statements
    expect(css).not.toMatch(/@mixin\s/); // @mixin statements
  });

  it('should contain valid CSS structure', () => {
    const cssPath = join(DIST_DIR, 'cybercore.css');
    const css = readFileSync(cssPath, 'utf-8');

    // Should contain CSS layer declarations
    expect(css).toMatch(/@layer/);
    // Should have balanced braces (basic validation)
    const openBraces = (css.match(/{/g) || []).length;
    const closeBraces = (css.match(/}/g) || []).length;
    expect(openBraces).toBe(closeBraces);
  });
});
