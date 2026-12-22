// bin/new (scripts/new-module.ts): what it scaffolds is registered everywhere a module must be, in
// the right order, and compiles; what it refuses leaves no trace. Runs on a copy of the sources.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = join(__dirname, '../scripts/new-module.ts');
const FILES = [
  'src/scss/abstracts/_manifest.scss',
  'src/scss/cybercore.scss',
  'src/scss/components/_index.scss',
  'src/scss/effects/_index.scss',
  'src/scss/utilities/_index.scss',
  'demo/src/data/components.ts',
  'demo/src/data/effects.ts',
  'demo/src/data/utilities.ts',
];

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function checkout() {
  const root = mkdtempSync(join(tmpdir(), 'cybercore-new-'));
  dirs.push(root);
  cpSync('src/scss', join(root, 'src/scss'), { recursive: true });
  cpSync('demo/src/data', join(root, 'demo/src/data'), { recursive: true });
  mkdirSync(join(root, 'tests'));
  const read = (file: string) => readFileSync(join(root, file), 'utf8');
  return {
    root,
    run: (...args: string[]) =>
      spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: 'utf8' }),
    read,
    /** Every file the scaffolder may edit, as one string. */
    all: () => FILES.map(read).join('\n'),
    /** The modules a file names, in order. */
    modules: (file: string) => [...read(file).matchAll(/"([\w/-]+)"[,;]?$/gm)].map((m) => m[1]),
    compile: (file: string) => sass.compile(join(root, file)).css,
  };
}

/** The entry of `list` that follows `item`. */
const next = (list: (string | undefined)[], item: string) => list[list.indexOf(item) + 1];

describe('bin/new', () => {
  it.each([
    ['component', 'components', 'COMPONENT_DOCS'],
    ['effect', 'effects', 'EFFECT_DOCS'],
    ['utility', 'utilities', 'UTILITY_DOCS'],
  ])('registers a new %s last in its group, and in the bundle', (kind, group, docs) => {
    const { run, read, compile, modules } = checkout();
    const { status, stderr } = run(kind, 'zero-day');
    expect(status, stderr).toBe(0);

    expect(modules(`src/scss/${group}/_index.scss`).at(-1)).toBe('zero-day');
    const inGroup = (file: string) => modules(file).filter((m) => m?.startsWith(`${group}/`));
    expect(inGroup('src/scss/cybercore.scss').at(-1)).toBe(`${group}/zero-day`);
    expect(compile(`src/scss/${group}/_zero-day.scss`)).toContain('.cyber-zero-day');
    expect(compile('src/scss/cybercore.scss')).toContain('.cyber-zero-day');
    expect(read('tests/zero-day.test.ts')).toContain("describe('cyber-zero-day'");
    expect(read(`demo/src/data/${group}.ts`)).toMatch(
      new RegExp(`export const ${docs}: ModuleDoc\\[\\] = \\[[^\\]]*\\bzeroDayDoc,?\\s*\\];`)
    );
  });

  it('puts it where --after says, in all three registrations', () => {
    const { run, modules } = checkout();
    expect(run('component', 'zero-day', '--after', 'cards').status).toBe(0);
    expect(next(modules('src/scss/components/_index.scss'), 'cards')).toBe('zero-day');
    for (const file of ['src/scss/abstracts/_manifest.scss', 'src/scss/cybercore.scss']) {
      expect(next(modules(file), 'components/cards')).toBe('components/zero-day');
    }
  });

  it('gives every name its own identifier in the demo data', () => {
    const { run, read } = checkout();
    // Valid names that differ only in their hyphens.
    for (const name of ['sample2', 'sample-2', 'sam-ple2', 'sam-ple-2']) {
      expect(run('component', name).status).toBe(0);
    }
    const data = read('demo/src/data/components.ts');
    const identifiers = [...data.matchAll(/^const (sam\w*): ModuleDoc/gm)].map((match) => match[1]);
    expect(identifiers).toHaveLength(4);
    expect(new Set(identifiers).size).toBe(4);
  });

  it('stops a new effect for data-motion on an ancestor and on the effect itself', () => {
    const { run, compile } = checkout();
    expect(run('effect', 'zero-day').status).toBe(0);
    const stopped: string[] = [];
    const effect = postcss.parse(compile('src/scss/effects/_zero-day.scss'));
    effect.walkDecls('animation', (declaration) => {
      if (declaration.value !== 'none') return;
      stopped.push(...(declaration.parent as postcss.Rule).selectors);
    });
    expect(stopped).toContain('[data-motion=reduce] .cyber-zero-day::after');
    expect(stopped).toContain('.cyber-zero-day[data-motion=reduce]::after');
  });

  // Root writes to read-only files.
  it.skipIf(process.getuid?.() === 0)('leaves nothing behind when a write fails', () => {
    const { root, run, all } = checkout();
    const before = all();
    const locked = join(root, 'demo/src/data/components.ts'); // the last one written
    chmodSync(locked, 0o444);
    const failed = run('component', 'zero-day');
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('✗ bin/new:');
    expect(failed.stderr).toContain('demo/src/data/components.ts');
    expect(all()).toBe(before);
    expect(existsSync(join(root, 'src/scss/components/_zero-day.scss'))).toBe(false);
    expect(existsSync(join(root, 'tests/zero-day.test.ts'))).toBe(false);

    chmodSync(locked, 0o644);
    expect(run('component', 'zero-day').status).toBe(0);
  });

  it('leaves a dangling link where a new file would go alone', () => {
    const { root, run, all } = checkout();
    const link = join(root, 'tests/zero-day.test.ts');
    symlinkSync('missing/zero-day.test.ts', link);
    const before = all();
    expect(run('component', 'zero-day').status).toBe(1);
    expect(readlinkSync(link)).toBe('missing/zero-day.test.ts');
    expect(all()).toBe(before);
  });

  it('keeps a --sass-only module out of the bundle', () => {
    const { run, compile, read } = checkout();
    expect(run('utility', 'zero-day', '--sass-only').status).toBe(0);
    expect(compile('src/scss/cybercore.scss')).not.toContain('.cyber-zero-day');
    expect(read('src/scss/abstracts/_manifest.scss')).toMatch(
      /\$sass-only: \([^)]*"utilities\/zero-day"/
    );
  });

  it.each([
    ['a module that exists', 1, ['component', 'buttons']],
    ['a test file that exists', 1, ['utility', 'zero-day']],
    ['an unknown --after', 1, ['component', 'zero-day', '--after', 'nope']],
    ['an unknown kind', 2, ['widget', 'zero-day']],
    ['a name that is not kebab-case', 2, ['component', 'ZeroDay']],
    ['a name with the prefix', 2, ['component', 'cyber-zero-day']],
    ['a missing name', 2, ['component']],
  ])('refuses %s and writes nothing', (reason, code, args) => {
    const { run, all } = checkout();
    if (reason === 'a test file that exists') run('component', 'zero-day');
    const before = all();
    const { status, stderr } = run(...args);
    expect(status).toBe(code);
    expect(stderr).toContain('✗ bin/new:');
    expect(all()).toBe(before);
  });
});
