// What every script in bin/ does with --help, with an argument it does not know, and without a place
// for temporary files: says so, and touches nothing. One that forgets stops a server somebody uses.
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const NODE = spawnSync('node', ['-p', 'process.execPath'], { encoding: 'utf8' }).stdout.trim();
/** _dx.sh is what they share, not a script. */
const SCRIPTS = readdirSync(join(ROOT, 'bin'))
  .filter((name) => !name.startsWith('_'))
  .map((name) => `bin/${name}`);

const undo: (() => void)[] = [];
afterEach(() => {
  for (const step of undo.splice(0)) step();
});

/** Every file under a directory, with its text. No links: one is to the whole of Node. */
const filesOf = (root: string) =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => [file, readFileSync(file, 'utf8')]);

/** Runs a script in a checkout that holds only bin/, where a server of `bin/dev --detach` runs. */
function run(script: string, args: string[], env: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cybercore bin-'));
  undo.push(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(ROOT, 'bin'), join(root, 'bin'), { recursive: true });
  for (const file of ['.nvmrc', 'package.json']) cpSync(join(ROOT, file), join(root, file));
  for (const dir of ['node_modules/.bin', 'tmp/dx', 'tools']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  symlinkSync(NODE, join(root, 'tools/node'));
  const bun = 'case "$1" in --version) echo 1.5.0 ;; *) echo "(no changes)" ;; esac';
  writeFileSync(join(root, 'tools/bun'), `#!/bin/bash\n${bun}\n`);
  chmodSync(join(root, 'tools/bun'), 0o755);
  const server = spawn('sleep', ['60'], { detached: true, stdio: 'ignore' });
  undo.push(() => server.kill());
  writeFileSync(join(root, 'tmp/dx/dev.pid'), `${server.pid}\n`);

  const before = filesOf(root);
  const { status, stdout, stderr } = spawnSync(join(root, script), args, {
    cwd: root,
    encoding: 'utf8',
    env: { PATH: `${join(root, 'tools')}:/usr/bin:/bin`, HOME: root, ...env },
  });
  expect(filesOf(root), `${script} changed files`).toEqual(before);
  const { stdout: state } = spawnSync('ps', ['-o', 'stat=', '-p', String(server.pid)], {
    encoding: 'utf8',
  });
  expect(state.trim(), `${script} stopped the server`).toMatch(/^[^Z]/);
  return { status, stdout, stderr };
}

/** The comment that opens a script. */
function headerOf(script: string): string {
  const [, ...lines] = readFileSync(join(ROOT, script), 'utf8').split('\n');
  const end = lines.findIndex((line) => !line.startsWith('#'));
  return lines
    .slice(0, end)
    .map((line) => `${line.replace(/^# ?/, '')}\n`)
    .join('');
}

describe.each(SCRIPTS)('%s', (script) => {
  it.each(['--help', '-h'])('%s prints its header, and does nothing', (option) => {
    const header = headerOf(script);
    expect(header).toContain(script);
    expect(run(script, [option])).toEqual({ status: 0, stdout: header, stderr: '' });
  });
});

it.each([
  'bin/check',
  'bin/dev',
  'bin/doctor',
  'bin/live',
  'bin/release',
  'bin/repo-guards',
  'bin/setup',
  'bin/stop',
])('%s refuses an argument it does not know, and does nothing', (script) => {
  const { status, stderr } = run(script, ['--typo']);
  expect(stderr).toContain(script);
  expect(status).toBe(2);
});

it.each([
  ['bin/api-diff', []],
  ['bin/check', ['fast']],
  ['bin/docs-check', []],
])('%s does nothing without a place for temporary files', (script, args) => {
  const { status, stdout, stderr } = run(script, args, { TMPDIR: '/nonexistent' });
  expect(stderr).toContain('point TMPDIR to one that exists');
  expect(stdout).toBe('');
  expect(status).toBe(75);
});
