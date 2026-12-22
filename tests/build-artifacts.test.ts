// Where scripts/build-artifacts.ts writes, and what it may delete there. What the files hold is
// tests/artifacts.test.ts.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ROOT } from '../scripts/artifacts/sources.ts';
import { writeArtifacts } from '../scripts/build-artifacts.ts';

const FILES = new Map([
  ['tokens.json', '{}'],
  ['icons/home.svg', '<svg/>'],
]);

let out: string;
const read = (path: string) => readFileSync(join(out, path), 'utf8');
const put = (path: string, text: string) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), 'cybercore-artifacts-'));
});
afterEach(() => {
  rmSync(out, { recursive: true, force: true });
});

describe('writing the artifacts', () => {
  it('drops files of modules and icons that are gone when it replaces a build', () => {
    put('icons/renamed.svg', 'old');
    put('cybercore.css', 'kept');
    writeArtifacts(FILES, out, true);
    expect(existsSync(join(out, 'icons/renamed.svg'))).toBe(false);
    expect(read('cybercore.css')).toBe('kept');
    expect(read('icons/home.svg')).toBe('<svg/>');
  });

  it.each(['icons', 'modules', 'vscode'])('leaves a %s directory it did not make alone', (name) => {
    put(`${name}/mine.svg`, 'mine');
    expect(() => writeArtifacts(FILES, out, false)).toThrow(join(out, name));
    expect(read(`${name}/mine.svg`)).toBe('mine');
    expect(existsSync(join(out, 'tokens.json'))).toBe(false);
  });

  it('overwrites no file it did not make', () => {
    put('tokens.json', 'mine');
    expect(() => writeArtifacts(FILES, out, false)).toThrow(join(out, 'tokens.json'));
    expect(read('tokens.json')).toBe('mine');
    expect(existsSync(join(out, 'icons'))).toBe(false);
  });

  it('replaces nothing through a link: what it points at is not ours', () => {
    const link = join(out, 'dist');
    put('elsewhere/icons/mine.svg', 'mine');
    symlinkSync(join(out, 'elsewhere'), link, 'dir');
    expect(() => writeArtifacts(FILES, link, true)).toThrow(/already there/);
    expect(read('elsewhere/icons/mine.svg')).toBe('mine');
  });

  it.each([true, false])('writes through no link to a file, replace: %s', (replace) => {
    const dist = join(out, 'dist');
    put('dist/readme.txt', 'mine');
    put('mine.json', 'mine');
    symlinkSync(join(out, 'mine.json'), join(dist, 'tokens.json'));
    expect(() => writeArtifacts(FILES, dist, replace)).toThrow(/tokens\.json/);
    expect(read('mine.json')).toBe('mine');

    // A link to nothing would create the file it names
    rmSync(join(out, 'mine.json'));
    expect(() => writeArtifacts(FILES, dist, replace)).toThrow(/tokens\.json/);
    expect(existsSync(join(out, 'mine.json'))).toBe(false);
  });

  it('runs under plain Node', () => {
    execFileSync('node', [join(ROOT, 'scripts/build-artifacts.ts'), '--out', out], {
      stdio: 'pipe',
    });
    expect(read('modules/core.min.css')).toContain('@layer');
  });
});
