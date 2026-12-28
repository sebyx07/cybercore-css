// bin/release (scripts/release.ts) and the check of the CDN snippet (scripts/check-cdn.ts), in a
// small repository made here. No request leaves the machine.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { afterEach, describe, expect, it } from 'vitest';

import { checkSnippet, integrityOf, SNIPPET } from '../scripts/check-cdn';
import { type Get, NoAnswer, published } from '../scripts/live';
import {
  countEntries,
  prepare,
  Refused,
  releaseChangelog,
  SETUP,
  type Setup,
} from '../scripts/release';

const ROOT = resolve(import.meta.dirname, '..');
const TODAY = '2031-02-03';

const CHANGELOG = `# Changelog

## [Unreleased]

### Added

- A thing.
- Another
  thing.

### Changed

### Fixed

- A bug.

## [1.0.0] - 2030-01-01

### Added

- Everything.

[Unreleased]: https://github.com/me/pkg/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/me/pkg/releases/tag/v1.0.0
`;

/** npm with these versions, each with the same dist/a.js. */
const PUBLISHED = 'as published\n';
const NPM = (...versions: string[]): Get => {
  const header = Buffer.alloc(512);
  header.write('package/dist/a.js', 0);
  header.write(`${PUBLISHED.length.toString(8).padStart(11, '0')}\0`, 124);
  header.write('0', 156);
  const body = Buffer.alloc(512 + 1024);
  body.write(PUBLISHED);
  const tarball = gzipSync(Buffer.concat([header, body]));
  const integrity = `sha512-${createHash('sha512').update(tarball).digest('base64')}`;
  const manifest = JSON.stringify({ dist: { tarball: 'https://npm.example/a.tgz', integrity } });
  return (url) => {
    const known = versions.some((version) => url.endsWith(`/pkg/${version}`));
    const answer = url.endsWith('.tgz') ? tarball : Buffer.from(known ? manifest : '');
    return Promise.resolve({
      status: answer.length > 0 ? 200 : 404,
      redirected: false,
      body: answer,
    });
  };
};
const UNREACHABLE: Get = (url) => Promise.reject(new NoAnswer(`${url}: timed out`));

const SETUP_HERE: Setup = {
  build: 'build',
  places: [['README.md', /(?<=pkg@)\d+\.\d+\.\d+/g]],
};

const made: string[] = [];
afterEach(() => {
  for (const directory of made.splice(0)) rmSync(directory, { recursive: true, force: true });
});

const read = (root: string, file: string) => readFileSync(join(root, file), 'utf8');
const git = (root: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.example', ...args], {
    cwd: root,
    encoding: 'utf8',
  });

/** A repository with 1.0.0 released, whose dist file contains the version and src.txt. */
function repository({ build = 'mkdir -p dist && cat package.json src.txt > dist/a.js' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'release-'));
  made.push(root);
  const files = {
    'package.json': `${JSON.stringify(
      {
        name: 'pkg',
        version: '1.0.0',
        jsdelivr: './dist/a.js',
        scripts: { build },
        devEngines: { runtime: { name: 'node', version: '1.0.0' } },
      },
      null,
      2
    )}\n`,
    'CHANGELOG.md': CHANGELOG,
    'README.md': 'npm/pkg@1.0.0/dist/a.js, npm/pkg@1/dist/a.js, new in 1.0.0, unpkg/pkg@1.0.0\n',
    [SNIPPET]: '{\n  "version": "1.0.0",\n  "file": "dist/a.js",\n  "integrity": "sha384-old"\n}\n',
    'src.txt': 'source\n',
    '.gitignore': 'dist\n',
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  git(root, 'init', '--quiet', '--initial-branch=main');
  git(root, 'add', '.');
  git(root, 'commit', '--quiet', '--message=first');
  return root;
}

const run = (root: string, version: string, options: Parameters<typeof prepare>[2] = {}) =>
  prepare(root, version, { setup: SETUP_HERE, request: NPM('1.0.0'), today: TODAY, ...options });

/** `prepare` refuses with this message, and no file is different. */
async function refuses(root: string, attempt: Promise<string>, message: string | RegExp) {
  const before = git(root, 'status', '--porcelain');
  const error = await attempt.then(
    (text) => new Error(`prepared: ${text}`),
    (reason: unknown) => reason as Error
  );
  expect(error).toBeInstanceOf(Refused);
  expect(error.message).toMatch(message);
  expect(git(root, 'status', '--porcelain')).toBe(before);
}

describe('the changelog of a release', () => {
  it('gets a section with the entries, without empty headings, and a new Unreleased', () => {
    const text = releaseChangelog(CHANGELOG, '1.1.0', TODAY);
    expect(text).toContain(
      `# Changelog\n\n## [Unreleased]\n\n## [1.1.0] - ${TODAY}\n\n### Added\n\n- A thing.\n- Another\n  thing.\n\n### Fixed\n\n- A bug.\n\n## [1.0.0] - 2030-01-01\n\n### Added\n\n- Everything.\n`
    );
    expect(countEntries(text, '1.1.0')).toBe('Added 2, Fixed 1');
  });

  it('keeps the comparison links right, where the file has them', () => {
    const text = releaseChangelog(CHANGELOG, '1.1.0', TODAY);
    expect(text).toContain(
      '[Unreleased]: https://github.com/me/pkg/compare/v1.1.0...HEAD\n' +
        '[1.1.0]: https://github.com/me/pkg/compare/v1.0.0...v1.1.0\n' +
        '[1.0.0]: https://github.com/me/pkg/releases/tag/v1.0.0\n'
    );
    const without = CHANGELOG.replace(/^\[.*\n/gm, '');
    expect(releaseChangelog(without, '1.1.0', TODAY)).not.toContain('compare');
  });

  it('is what the GitHub release is made from', () => {
    const root = repository();
    writeFileSync(join(root, 'CHANGELOG.md'), releaseChangelog(CHANGELOG, '1.1.0', TODAY));
    const notes = execFileSync(join(ROOT, 'scripts/changelog-notes.sh'), ['1.1.0'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(notes).toBe('### Added\n\n- A thing.\n- Another\n  thing.\n\n### Fixed\n\n- A bug.\n');
  });

  it('is refused when there is nothing to release', () => {
    const empty = CHANGELOG.replace(/### Added[^]*?(?=## \[1)/, '');
    const headings = CHANGELOG.replace(/^- A.*\n( {2}.*\n)?/gm, '');
    for (const text of [empty, headings]) {
      expect(() => releaseChangelog(text, '1.1.0', TODAY)).toThrow('nothing under Unreleased');
    }
    expect(() => releaseChangelog('# Changelog\n', '1.1.0', TODAY)).toThrow('no "## [Unreleased]"');
  });

  it('is left alone when it has the version, and refused when entries came after', () => {
    const released = releaseChangelog(CHANGELOG, '1.1.0', TODAY);
    expect(releaseChangelog(released, '1.1.0', '2031-09-09')).toBe(released);
    const late = released.replace('## [Unreleased]\n', '## [Unreleased]\n\n### Fixed\n\n- Late.\n');
    expect(() => releaseChangelog(late, '1.1.0', TODAY)).toThrow('move them to its section');
  });
});

describe('a prepared release', () => {
  it('has the version everywhere, and the hash of the file built from it', async () => {
    const root = repository();
    const said = await run(root, '1.1.0');
    expect(read(root, 'package.json')).toContain('  "version": "1.1.0",\n');
    expect(read(root, 'package.json')).toContain('      "version": "1.0.0"\n');
    expect(read(root, 'README.md')).toBe(
      'npm/pkg@1.1.0/dist/a.js, npm/pkg@1/dist/a.js, new in 1.0.0, unpkg/pkg@1.1.0\n'
    );
    expect(read(root, 'CHANGELOG.md')).toBe(releaseChangelog(CHANGELOG, '1.1.0', TODAY));
    const built = readFileSync(join(root, 'dist/a.js'));
    expect(built.toString()).toContain('"version": "1.1.0"');
    const integrity = integrityOf(built);
    expect(read(root, SNIPPET)).toBe(
      `{\n  "version": "1.1.0",\n  "file": "dist/a.js",\n  "integrity": "${integrity}"\n}\n`
    );
    expect(said).toContain('git switch -c release/1.1.0');
    expect(said).toContain(`git add CHANGELOG.md README.md ${SNIPPET} package.json\n`);
    expect(await checkSnippet(root, NPM('1.0.0'))).toContain('is the 1.1.0 it names');
  });

  it('is only told about in a dry run', async () => {
    const root = repository();
    writeFileSync(join(root, 'new.txt'), '');
    const said = await run(root, '1.1.0', { dryRun: true });
    expect(said).toContain('1.0.0 -> 1.1.0');
    expect(said).toContain('Added 2, Fixed 1');
    expect(said).toContain('new.txt must be committed first');
    expect(git(root, 'status', '--porcelain')).toBe('?? new.txt\n');
    expect(existsSync(join(root, 'dist'))).toBe(false);
  });

  it('is prepared again until it is published, with the hash of the newer sources', async () => {
    const root = repository();
    await run(root, '1.1.0');
    git(root, 'commit', '--quiet', '--all', '--message=release');
    expect(await run(root, '1.1.0')).toContain('committed already');
    writeFileSync(join(root, 'src.txt'), 'newer\n');
    git(root, 'commit', '--quiet', '--all', '--message=fix');
    execFileSync('bun', ['run', '--silent', 'build'], { cwd: root });
    await expect(checkSnippet(root, NPM('1.0.0'))).rejects.toThrow('Run bin/release 1.1.0');
    const said = await run(root, '1.1.0');
    expect(said).toContain(`git add ${SNIPPET}\n`);
    expect(said).toContain('git switch -c fix/release-1.1.0');
    expect(await checkSnippet(root, NPM('1.0.0'))).toContain('is the 1.1.0 it names');
  });
});

describe('a release is refused, and nothing is written,', () => {
  it.each(
    ['1.1', 'v1.1.0', '01.1.0', '1.1.0+build', 'minor', ''].concat([
      '1.1.0-',
      '1.1.0-rc..1',
      '1.1.0-rc.',
      '1.1.0-rc.01',
    ])
  )('when the version is "%s"', async (version) => {
    const root = repository();
    await refuses(root, run(root, version), 'is not a semantic version');
  });

  it('when the version is older, or on npm', async () => {
    const root = repository();
    await refuses(root, run(root, '0.9.0'), 'older than 1.0.0');
    await refuses(root, run(root, '1.0.0-rc.1'), 'older than 1.0.0');
    await refuses(root, run(root, '1.0.0'), 'never reused');
    await refuses(root, run(root, '1.1.0', { request: NPM('1.1.0') }), 'never reused');
  });

  it('when something is not committed', async () => {
    const root = repository();
    writeFileSync(join(root, 'src.txt'), 'edited\n');
    writeFileSync(join(root, 'new.txt'), '');
    await refuses(root, run(root, '1.1.0'), 'Not committed: src.txt, new.txt');
  });

  it('when something is staged that the build would not see', async () => {
    const root = repository();
    writeFileSync(join(root, 'src.txt'), 'staged\n');
    git(root, 'add', 'src.txt');
    writeFileSync(join(root, 'src.txt'), 'source\n');
    await refuses(root, run(root, '1.1.0'), 'Not committed: src.txt');
  });

  it.each(['CHANGELOG.md', SNIPPET])('when %s cannot be written', async (file) => {
    const root = repository();
    chmodSync(join(root, file), 0o444);
    await refuses(root, run(root, '1.1.0'), /every file is as it was[^]*EACCES/);
  });

  it('when the build fails, without a loss for who saved a file meanwhile', async () => {
    const root = repository({ build: 'echo "- Saved." >> CHANGELOG.md; exit 1' });
    const others = ['package.json', 'README.md', SNIPPET];
    const before = others.map((file) => read(root, file));
    await expect(run(root, '1.1.0')).rejects.toThrow(
      'every file is as it was, except CHANGELOG.md'
    );
    expect(read(root, 'CHANGELOG.md')).toMatch(/- Saved\.\n$/);
    expect(others.map((file) => read(root, file))).toEqual(before);
  });

  it.each(['rm CHANGELOG.md', 'chmod 0 CHANGELOG.md'])(
    'when the build fails, with the rest as it was after "%s"',
    async (meanwhile) => {
      const root = repository({ build: `${meanwhile}; exit 1` });
      const others = ['package.json', 'README.md', SNIPPET];
      const before = others.map((file) => read(root, file));
      await expect(run(root, '1.1.0')).rejects.toThrow(/every file is as it was, except CHANGELOG/);
      expect(others.map((file) => read(root, file))).toEqual(before);
    }
  );

  it.each(['1.1.0-rc.1', '1.1.0-0', '1.1.0-alpha-2.10', '1.1.0-0a'])(
    'but not for a prerelease such as %s',
    async (version) => {
      expect(await run(repository(), version, { dryRun: true })).toContain(`-> ${version}`);
    }
  );

  it('when a file that names the version no longer does', async () => {
    const root = repository();
    writeFileSync(join(root, 'README.md'), 'pkg\n');
    await refuses(root, run(root, '1.1.0'), 'README.md has no version');
  });

  it('when npm does not answer', async () => {
    const root = repository();
    await expect(run(root, '1.1.0', { request: UNREACHABLE })).rejects.toThrow(NoAnswer);
    expect(git(root, 'status', '--porcelain')).toBe('');
  });

  it('when the build fails, or does not write the file', async () => {
    const failing = repository({ build: 'echo no such mixin >&2; exit 3' });
    await refuses(failing, run(failing, '1.1.0'), /every file is as it was[^]*no such mixin/);
    const lazy = repository({ build: 'true' });
    await refuses(lazy, run(lazy, '1.1.0'), /every file is as it was[^]*dist\/a\.js/);
    mkdirSync(join(lazy, 'dist'));
    writeFileSync(join(lazy, 'dist/a.js'), 'of an earlier build');
    await refuses(lazy, run(lazy, '1.1.0'), /every file is as it was[^]*dist\/a\.js/);
  });

  it('when it is interrupted', async () => {
    const root = repository({ build: 'touch dist-started; sleep 60' });
    const stop = new AbortController();
    const attempt = run(root, '1.1.0', { signal: stop.signal });
    setTimeout(() => stop.abort(), 300);
    await expect(attempt).rejects.toThrow('every file is as it was');
    expect(git(root, 'diff', '--name-only')).toBe('');
  });
});

describe('the check of the CDN snippet', () => {
  /** The repository with this hash in the snippet, and a dist/ newer than 1.0.0. */
  function pinned(content: string) {
    const root = repository();
    const snippet = read(root, SNIPPET).replace('sha384-old', integrityOf(Buffer.from(content)));
    writeFileSync(join(root, SNIPPET), snippet);
    mkdirSync(join(root, 'dist'));
    writeFileSync(join(root, 'dist/a.js'), 'newer');
    return root;
  }

  it('compares with the published file once there is one, whatever dist/ has', async () => {
    expect(await checkSnippet(pinned(PUBLISHED), NPM('1.0.0'))).toContain('as npm serves it');
    for (const hash of ['newer', 'neither']) {
      await expect(checkSnippet(pinned(hash), NPM('1.0.0'))).rejects.toThrow('sync-cdn.mjs');
    }
  });

  it('fails when the published version does not have the file at all', async () => {
    const root = pinned('');
    for (const file of [SNIPPET, 'package.json']) {
      writeFileSync(join(root, file), read(root, file).replace('dist/a.js', 'dist/b.js'));
    }
    await expect(checkSnippet(root, NPM('1.0.0'))).rejects.toThrow('1.0.0 on npm has no dist/b.js');
  });

  it('fails on another file than the one package.json names for the CDNs', async () => {
    const root = pinned('newer');
    writeFileSync(join(root, 'dist/b.min.css'), 'newer');
    writeFileSync(join(root, SNIPPET), read(root, SNIPPET).replace('dist/a.js', 'dist/b.min.css'));
    await expect(checkSnippet(root, NPM())).rejects.toThrow('has dist/b.min.css, not dist/a.js');
    // Without one jsDelivr takes the stylesheet, minified
    const style = read(root, 'package.json').replace(/"jsdelivr".*/, '"style": "dist/b.css",');
    writeFileSync(join(root, 'package.json'), style);
    expect(await checkSnippet(root, NPM())).toContain('dist/b.min.css is the 1.0.0 it names');
  });

  it('compares with dist/ until then, and passes nothing when npm does not answer', async () => {
    expect(await checkSnippet(pinned('newer'), NPM())).toContain('is the 1.0.0 it names');
    await expect(checkSnippet(pinned(PUBLISHED), NPM())).rejects.toThrow('hash of another');
    await expect(checkSnippet(pinned('newer'), UNREACHABLE)).rejects.toThrow(NoAnswer);
  });

  it('fails without a build, and when package.json has another version', async () => {
    const root = repository();
    await expect(checkSnippet(root, NPM())).rejects.toThrow('build it first');
    const manifest = read(root, 'package.json').replace('"1.0.0"', '"1.1.0"');
    writeFileSync(join(root, 'package.json'), manifest);
    await expect(checkSnippet(root, NPM('1.0.0'))).rejects.toThrow('has 1.0.0, package.json 1.1.0');
  });

  it('knows no more than npm says', async () => {
    const answer = (status: number) => () =>
      Promise.resolve({ status, redirected: false, body: Buffer.from('') });
    expect((await published('pkg', '1.0.0', NPM('1.0.0')))?.get('dist/a.js')?.toString()).toBe(
      PUBLISHED
    );
    expect(await published('pkg', '1.0.0', answer(404))).toBeUndefined();
    await expect(published('pkg', '1.0.0', answer(403))).rejects.toThrow(NoAnswer);
  });
});

describe('in this repository', () => {
  const { version, scripts } = JSON.parse(read(ROOT, 'package.json')) as {
    version: string;
    scripts: Record<string, string>;
  };

  it('every place of SETUP names the version of package.json, and the build exists', () => {
    expect(scripts[SETUP.build]).toBeTruthy();
    for (const [file, pattern] of SETUP.places) {
      expect([file, ...new Set(read(ROOT, file).match(pattern))]).toEqual([file, version]);
    }
  });

  it('the changelog can be released', () => {
    const waiting = '# C\n\n## [Unreleased]\n\n### Fixed\n\n- A bug.\n';
    const text = read(ROOT, 'CHANGELOG.md').replace(/^[^]*?^## \[Unreleased\]\n/m, waiting);
    expect(countEntries(releaseChangelog(text, '999.0.0', TODAY), '999.0.0')).toContain('Fixed');
  });

  it.each([[[]], [['--dry-run']], [['1.2.3', '--force']], [['1.2.3', '--dry-run', 'x']]])(
    'bin/release explains its usage: %j',
    (args) => {
      const { status, stderr } = spawnSync(join(ROOT, 'bin/release'), args, { encoding: 'utf8' });
      expect(status).toBe(2);
      expect(stderr).toContain('usage: bin/release <x.y.z> [--dry-run]');
    }
  );
});
