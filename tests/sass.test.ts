// tests/sass.ts: the CSS it kept is never served for sources that changed since. Runs on a copy.
import { appendFileSync, cpSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { ROOT } from './sass.ts';

import type * as Sass from './sass.ts';

const TABS = 'src/scss/components/_tabs.scss';
/** Until the files just written are old enough to be kept. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

let root: string;
let compile: typeof Sass.compile;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'cybercore-sass-'));
  for (const path of [
    'src/scss',
    'scripts/artifacts/sources.ts',
    'tests/sass.ts',
    'package.json',
  ]) {
    cpSync(join(ROOT, path), join(root, path), { recursive: true });
  }
  symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'));
  ({ compile } = (await import(join(root, 'tests/sass.ts'))) as typeof Sass);
  await settle();
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it('compiles again when a file that a sheet was made from changes', async () => {
  const before = compile('@use "components/tabs";');
  expect(compile('@use "components/tabs";')).toBe(before);
  appendFileSync(join(root, TABS), '\n@layer components { .cyber-tabs--probe { top: 0; } }\n');
  expect(before).not.toContain('--probe');
  expect(compile('@use "components/tabs";')).toContain('.cyber-tabs--probe');
  // The first result came from a file edited a moment ago, and the next one must see this edit too.
  await settle();
  appendFileSync(join(root, TABS), '\n@layer components { .cyber-tabs--second { top: 0; } }\n');
  expect(compile('@use "components/tabs";')).toContain('.cyber-tabs--second');
});

it('sees an edit in what a module loads, and a new file', async () => {
  const source = '@use "sass:meta"; @use "components/kit"; a { b: meta.inspect(1px); }';
  compile(source);
  appendFileSync(
    join(root, 'src/scss/components/_kit.scss'),
    '\n@layer components { i { top: 0; } }\n'
  );
  expect(compile(source)).toContain('i {');
  await settle();
  compile(source);
  writeFileSync(join(root, 'src/scss/components/kit.scss'), '');
  expect(() => compile(source)).toThrow(/ambiguous|not clear which file/i);
});

it('fails on a Sass warning', () => {
  expect(() => compile('@warn "careful"; a { b: c; }')).toThrow('careful');
});
