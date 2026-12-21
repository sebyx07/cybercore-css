import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parse, type AtRule, type Rule } from 'postcss';

const ROOT_DIR = join(__dirname, '..');
const DIST_DIR = join(ROOT_DIR, 'dist');

describe('CSS Build', () => {
  beforeAll(() => {
    // Clean dist directory before tests
    try {
      execSync('rm -rf dist', { cwd: ROOT_DIR });
    } catch {
      // Ignore if dist doesn't exist
    }
  });

  it('should compile SCSS to CSS without errors', () => {
    expect(() => {
      execSync('npm run build:css:expanded', {
        cwd: ROOT_DIR,
        stdio: 'pipe',
      });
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
      execSync('npm run build:css:minified', {
        cwd: ROOT_DIR,
        stdio: 'pipe',
      });
    }).not.toThrow();
  });

  it('optimizes production CSS while preserving layers and values', () => {
    const input = `@charset "UTF-8";
      /*! remove this comment */
      @layer components {
        .example { margin: 1rem 2em; z-index: 123; user-select: none; color: #ffffff; }
      }`;
    const css = execSync('npx postcss --no-map --env production', {
      cwd: ROOT_DIR,
      input,
      encoding: 'utf-8',
      env: { ...process.env, BROWSERSLIST: 'Safari 15.4' },
    });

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
