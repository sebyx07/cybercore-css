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
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import * as sass from 'sass';
import { afterEach, describe, expect, it } from 'vitest';

import { Refusal, run as scaffold } from '../scripts/new-module.ts';

const SCRIPT = join(__dirname, '../scripts/new-module.ts');
const BUN = spawnSync('bun', ['-p', 'process.execPath'], { encoding: 'utf8' }).stdout.trim();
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
    /** As the command line runs it: exit status, and what it prints when it refuses. */
    run: (...args: string[]) => {
      try {
        scaffold(args, root);
        return { status: 0, stderr: '' };
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        return { status: error.code, stderr: error.message };
      }
    },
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
    expect(run('component', 'sample2', 'sample-2', 'sam-ple2', 'sam-ple-2').status).toBe(0);
    const data = read('demo/src/data/components.ts');
    const identifiers = [...data.matchAll(/^const (sam\w*): ModuleDoc/gm)].map((match) => match[1]);
    expect(identifiers).toHaveLength(4);
    expect(new Set(identifiers).size).toBe(4);
  });

  it('takes several names, in the order given, and all or none of them', () => {
    const { root, run, modules, all } = checkout();
    const before = all();
    expect(run('component', 'zero-day', 'buttons').status).toBe(1);
    expect(run('component', 'zero-day', 'zero-day').status).toBe(1);
    expect(all() === before).toBe(true);
    expect(existsSync(join(root, 'src/scss/components/_zero-day.scss'))).toBe(false);

    expect(run('component', 'zero-day', 'zero-hour', '--after', 'cards').status).toBe(0);
    const index = modules('src/scss/components/_index.scss');
    expect(next(index, 'cards')).toBe('zero-day');
    expect(next(index, 'zero-day')).toBe('zero-hour');
    const entry = modules('src/scss/cybercore.scss');
    expect(next(entry, 'components/zero-day')).toBe('components/zero-hour');
  });

  it('follows the rules of src/scss/CLAUDE.md', () => {
    const { run, read, compile } = checkout();
    expect(run('component', 'zero-day').status).toBe(0);
    expect(run('effect', 'zero-hour').status).toBe(0);
    expect(run('utility', 'zero-trust').status).toBe(0);
    const component = read('src/scss/components/_zero-day.scss');
    const effect = read('src/scss/effects/_zero-hour.scss');
    for (const source of [component, effect, read('src/scss/utilities/_zero-trust.scss')]) {
      // The mixins cover the attribute as well; a second token is no fallback.
      expect(source).not.toMatch(/@media \(prefers-|\[data-(motion|contrast)/);
      expect(source).not.toMatch(/var\(--color-[\w-]+,/);
    }
    const inBoth = (css: string, query: string, attribute: string) => {
      expect(css).toContain(`@media (${query})`);
      expect(css).toContain(`:is([${attribute}], [${attribute}] *)`);
    };
    inBoth(
      compile('src/scss/components/_zero-day.scss'),
      'prefers-contrast: more',
      'data-contrast=high'
    );
    inBoth(
      compile('src/scss/effects/_zero-hour.scss'),
      'prefers-reduced-motion: reduce',
      'data-motion=reduce'
    );
  });

  // Root writes to read-only files.
  it.skipIf(process.getuid?.() === 0)('leaves nothing behind when a write fails', () => {
    const { root, run, all } = checkout();
    const before = all();
    const locked = join(root, 'demo/src/data/components.ts'); // the last one written
    chmodSync(locked, 0o444);
    const failed = run('component', 'zero-day');
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('demo/src/data/components.ts');
    expect(all() === before).toBe(true);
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
    expect(all() === before).toBe(true);
  });

  it.each(['tests/zero-day.test.ts', 'src/scss/cybercore.scss'])(
    'does not overwrite what somebody saves meanwhile (%s)',
    (file) => {
      const { root, read, all } = checkout();
      // It formats between reading and writing: that is when they save.
      const tools = join(root, 'tools');
      mkdirSync(tools);
      const bun = `#!/bin/sh\necho '// mine' >> '${join(root, file)}'\nexec '${BUN}' "$@"\n`;
      writeFileSync(join(tools, 'bun'), bun, { mode: 0o755 });
      const before = all();
      const { status, stderr } = spawnSync('node', [SCRIPT, 'component', 'zero-day'], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${tools}:${process.env['PATH']}` },
      });
      expect(stderr).toContain(file);
      expect(stderr).toContain('nothing was changed');
      expect(status).toBe(1);
      expect(read(file)).toMatch(/\/\/ mine\n$/);
      expect(all().replaceAll('// mine\n', '')).toBe(before);
      expect(existsSync(join(root, 'src/scss/components/_zero-day.scss'))).toBe(false);
    }
  );

  it('keeps a --sass-only module out of the bundle', () => {
    const { run, compile, read } = checkout();
    expect(run('utility', 'zero-day', '--sass-only').status).toBe(0);
    expect(compile('src/scss/cybercore.scss')).not.toContain('.cyber-zero-day');
    expect(read('src/scss/abstracts/_manifest.scss')).toMatch(
      /\$sass-only: \([^)]*"utilities\/zero-day"/
    );
  });

  it('is a command: prints what it wrote, or why it refused', () => {
    const { root, all } = checkout();
    const command = (...args: string[]) =>
      spawnSync('node', [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });
    const before = all();
    const refused = command('component', 'buttons');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('✗ bin/new: src/scss/components/_buttons.scss already exists');
    expect(all() === before).toBe(true);
    const written = command('component', 'zero-day');
    expect(written.status, written.stderr).toBe(0);
    expect(written.stdout).toContain('  src/scss/components/_zero-day.scss\n');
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
    expect(stderr).not.toBe('');
    expect(all() === before).toBe(true);
  });
});
