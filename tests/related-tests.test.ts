// scripts/related-tests.ts: which tests `bin/check files` runs. A test it leaves out is one that
// nobody runs before the full gate.
import { spawnSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { relatedTests } from '../scripts/related-tests.ts';

const ROOT = join(import.meta.dirname, '..');

describe('the tests about a file', () => {
  it('are, for a stylesheet, all that read any', () => {
    const tests = relatedTests(['src/scss/components/_tabs.scss']);
    const reading = globSync('tests/*.test.ts', { cwd: ROOT }).filter((test) =>
      /from '\.\/sass(\.ts)?'|\bcompileModules?\(|\bsass\.compile/.test(
        readFileSync(join(ROOT, test), 'utf8')
      )
    );
    expect(reading.length).toBeGreaterThan(20);
    expect(tests).toEqual(expect.arrayContaining(reading));
    // The ones about the tools read none, and take longest.
    expect(tests).not.toContain('tests/toolchain.test.ts');
    expect(tests).not.toContain('tests/bin-check.test.ts');
    expect(tests).not.toContain('tests/check-parity.test.ts');
    // Neither does a guide that lies among the stylesheets.
    const guide = ['src/scss', 'CLAUDE.md'].join('/');
    expect(relatedTests([guide]).length).toBeLessThan(5);
  });

  it.each([
    ['imports, at any depth', 'src/icons/types.ts', 'tests/icons.test.ts'],
    ['imports through the alias of the demo', 'demo/src/lib/theme-config.ts', 'demo-theme-config'],
    ['reads by path', 'llms.txt', 'tests/states.test.ts'],
    ['runs as a command', 'bin/check', 'tests/bin-check.test.ts'],
    ['runs as a command', 'bin/_dx.sh', 'tests/bin-check.test.ts'],
    ['runs as a command', 'bin/repo-guards', 'tests/check-parity.test.ts'],
    ['runs as a command', 'scripts/new-module.ts', 'tests/new-module.test.ts'],
    ['runs as a command', 'scripts/build-css.ts', 'tests/css-build.test.ts'],
    ['runs as a command', 'scripts/build-artifacts.ts', 'tests/artifacts.test.ts'],
    ['reads a directory of', '.github/workflows/release.yml', 'tests/check-parity.test.ts'],
    ['is', 'tests/themes.test.ts', 'tests/themes.test.ts'],
  ])('include one that %s: %s', (_, path, test) => {
    expect(relatedTests([path]).join()).toContain(test);
  });

  it('are none for some files, which fails only when one is required', () => {
    const run = (...args: string[]) =>
      spawnSync('node', ['scripts/related-tests.ts', ...args], { cwd: ROOT, encoding: 'utf8' });
    const nobody = ['LIC', 'ENSE'].join('');
    expect(run(nobody)).toMatchObject({ status: 0, stdout: 'no unit test is about these files\n' });
    expect(run('--required', nobody).status).toBe(1);
  });

  it('take any spelling of the path, and none is about a file nothing reads', () => {
    expect(relatedTests([join(ROOT, 'bin/check')])).toEqual(relatedTests(['./bin/check']));
    const nobody = ['LIC', 'ENSE'].join(''); // written whole, this file would name it
    expect(relatedTests([nobody])).toEqual([]);
  });
});
