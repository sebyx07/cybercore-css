// The production CSS build for tests: scripts/build-css.ts, which `bun run build:css` runs too,
// writing to a directory of the test file's own. Tests never touch dist/, so files can run in
// parallel with each other and with a build.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll } from 'vitest';

const ROOT = join(__dirname, '..');

/** A temporary output directory, removed when the test file ends. */
export function outputDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cybercore-css-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function buildCss(
  out: string,
  target: 'expanded' | 'minified' | 'optimize',
  env: NodeJS.ProcessEnv = {}
): void {
  execFileSync(process.execPath, ['scripts/build-css.ts', '--out', out, target], {
    cwd: ROOT,
    stdio: 'pipe',
    env: { ...process.env, ...env },
  });
}
