// bin/live (scripts/live.ts) against a production made here: right as it is, then with one thing
// wrong at a time. No request leaves the machine.
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import {
  check,
  compareVersions,
  type Get,
  NoAnswer,
  type Project,
  readProject,
  readTarball,
  report,
  sitemapUrls,
} from '../scripts/live';

const digest = (algorithm: string, text: string | Buffer) =>
  createHash(algorithm).update(text).digest('base64');

/** One entry of a tar archive: a header, and the content padded to blocks of 512 bytes. */
function entry(name: string, content: string, { type = '0', prefix = '' } = {}): Buffer {
  const header = Buffer.alloc(512);
  header.write(name, 0);
  header.write(`${Buffer.byteLength(content).toString(8).padStart(11, '0')}\0`, 124);
  header.write(type, 156);
  header.write(prefix, 345);
  const body = Buffer.alloc(Math.ceil(Buffer.byteLength(content) / 512) * 512);
  body.write(content);
  return Buffer.concat([header, body]);
}
const archive = (...entries: Buffer[]) => gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));

const CSS = '.a{top:0}';
const PROJECT: Project = {
  name: 'pkg',
  version: '1.2.0',
  homepage: 'https://me.example/pkg',
  repository: 'me/pkg',
  cdn: { version: '1.2.0', file: 'dist/a.css', integrity: `sha384-${digest('sha384', CSS)}` },
};
const API = 'https://api.github.com/repos/me/pkg';
const SITE = PROJECT.homepage;
const MAIN = `${API}/git/ref/heads/main`;
const DEPLOYMENTS = `${API}/deployments?environment=github-pages&per_page=10`;
const status = (deployment: number, state: string) => ({
  [`${API}/deployments/${deployment}/statuses?per_page=1`]: [{ state }],
});

/** What the world answers when `version` is out; npm's latest is another one after a prerelease. */
function production(version = '1.2.0', latest = version) {
  const tarball = archive(entry('package/dist/a.css', CSS), entry('package/README.md', '# pkg'));
  const files = { 'dist/a.css': CSS, 'README.md': '# pkg' };
  const hashes = Object.entries(files).map(([path, text]) => ({
    path,
    hash: digest('sha256', text),
  }));
  const world: Record<string, unknown> = {
    'https://registry.npmjs.org/pkg/latest': { version: latest },
    [`https://registry.npmjs.org/pkg/${version}`]: {
      dist: {
        tarball: 'https://registry.npmjs.org/pkg.tgz',
        integrity: `sha512-${digest('sha512', tarball)}`,
      },
    },
    'https://registry.npmjs.org/pkg.tgz': tarball,
    [`${API}/releases/tags/v${version}`]: { tag_name: `v${version}` },
    [`https://data.jsdelivr.com/v1/packages/npm/pkg@${version}?structure=flat`]: {
      files: hashes.map(({ path, hash }) => ({ name: `/${path}`, hash })),
    },
    [`https://unpkg.com/pkg@${version}/?meta`]: {
      files: hashes.map(({ path, hash }) => ({ path: `/${path}`, integrity: `sha256-${hash}` })),
    },
    [`https://cdn.jsdelivr.net/npm/pkg@${version}/dist/a.css`]: CSS,
    [`https://unpkg.com/pkg@${version}/dist/a.css`]: CSS,
    [DEPLOYMENTS]: [
      { id: 2, sha: 'abcdef0123' },
      { id: 1, sha: '9876543210' },
    ],
    ...status(2, 'success'),
    ...status(1, 'inactive'),
    [MAIN]: { object: { sha: 'abcdef0123' } },
    [`${SITE}/sitemap.xml`]: `<urlset><url><loc>${SITE}/</loc></url><url><loc>${SITE}/a/</loc></url></urlset>`,
    [`${SITE}/`]: '<script src="/pkg/assets/a.js"></script><link href="/pkg/assets/a.css">',
    [`${SITE}/a/`]: '<p>a</p>',
    [`${SITE}/assets/a.js`]: '1',
    [`${SITE}/assets/a.css`]: CSS,
    [`${SITE}/llms.txt`]: `# pkg\n\nhttps://unpkg.com/pkg@${version}/dist/a.css and other@9.9.9, ${PROJECT.cdn.integrity}`,
  };
  return world;
}

const DOWN = Symbol('no answer');
const REDIRECT = Symbol('redirect');

/**
 * Checks the production that `change` made of a right one; missing pages answer 404. `released`: as
 * `bin/live --wait` does.
 */
async function live(
  change: Record<string, unknown> = {},
  project: Partial<Project> = {},
  released = false
) {
  const world = { ...production(), ...change };
  const asked: string[] = [];
  const request: Get = (url) => {
    asked.push(url);
    const body = world[url];
    if (body === DOWN) return Promise.reject(new NoAnswer(`${url}: timed out`));
    const redirected = body === REDIRECT;
    const text = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
    return Promise.resolve({
      status: body === undefined ? 404 : 200,
      redirected,
      body: Buffer.from(redirected ? 'moved' : (text ?? 'not found')),
    });
  };
  const rows = await check({ ...PROJECT, ...project }, request, released);
  const bad = rows.filter(({ state }) => state !== 'ok');
  return { rows, asked, bad: bad.map(({ state, name }) => `${name}: ${state}`), ...report(rows) };
}

const at = (version: string): Partial<Project> => ({ version, cdn: { ...PROJECT.cdn, version } });

describe('a production that is right', () => {
  it('passes every check', async () => {
    const { bad, rows, code, text } = await live();
    expect(bad, text).toEqual([]);
    expect(rows).toHaveLength(9);
    expect(code).toBe(0);
  });

  it('may be behind package.json, until the release, but not ahead of it', async () => {
    const next = await live({}, at('1.3.0'));
    expect(next.text.match(/1\.3\.0, not released yet/g)).toHaveLength(2);
    expect(next.code).toBe(0);
    expect((await live({}, { version: '1.1.9' })).bad).toEqual(['package.json: wrong']);
  });
});

describe('a release on its way', () => {
  it('is not there while npm serves the version before it', async () => {
    const { bad, code, text } = await live({}, at('1.3.0'), true);
    expect(bad).toEqual(['npm: wrong']);
    expect(text).toContain('does not have 1.3.0 yet, latest is 1.2.0');
    expect(code).toBe(1);
  });

  it('is there when every surface has it', async () => {
    const { bad, rows, code } = await live(production('1.3.0'), at('1.3.0'), true);
    expect(bad).toEqual([]);
    expect(rows).toHaveLength(9);
    expect(code).toBe(0);
  });

  const unpkg = 'https://unpkg.com/pkg@1.3.0/dist/a.css';
  it.each<[string, Record<string, unknown>]>([
    ['npm', { 'https://registry.npmjs.org/pkg/latest': { version: '1.2.0' } }],
    ['GitHub release', { [`${API}/releases/tags/v1.3.0`]: undefined }],
    [
      'jsDelivr',
      { 'https://data.jsdelivr.com/v1/packages/npm/pkg@1.3.0?structure=flat': undefined },
    ],
    ['unpkg', { 'https://unpkg.com/pkg@1.3.0/?meta': undefined }],
    ['CDN snippet', { [unpkg]: undefined }],
    ['site build', { [MAIN]: { object: { sha: '1234567890' } } }],
    ['llms.txt', { [`${SITE}/llms.txt`]: '# pkg@1.2.0' }],
  ])('is not there while %s is behind, and the site is not swept yet', async (row, behind) => {
    const change = { ...production('1.3.0'), ...behind };
    const { bad, asked, code } = await live(change, at('1.3.0'), true);
    expect(bad).toEqual([`${row}: wrong`]);
    expect(code).toBe(1);
    expect(asked).not.toContain(`${SITE}/a/`);
    expect((await live(change, at('1.3.0'))).asked).toContain(`${SITE}/a/`);
  });

  it('is right when it is a prerelease, which npm does not call latest', async () => {
    const { bad, text } = await live(production('1.3.0-rc.1', '1.2.0'), at('1.3.0-rc.1'));
    expect(bad, text).toEqual([]);
    expect(text).not.toContain('not released yet');
  });

  it('is there as a prerelease when the dist-tag next names it', async () => {
    const tagged = (next?: string) => ({
      ...production('1.3.0-rc.2', '1.2.0'),
      'https://registry.npmjs.org/pkg/next': next && { version: next },
    });
    expect((await live(tagged('1.3.0-rc.2'), at('1.3.0-rc.2'), true)).bad).toEqual([]);
    for (const next of ['1.3.0-rc.1', undefined]) {
      expect((await live(tagged(next), at('1.3.0-rc.2'), true)).bad).toEqual(['npm: wrong']);
    }
  });
});

describe('a production that is wrong', () => {
  const BEHIND = { [MAIN]: { object: { sha: '1234567890' } } };
  it.each<[string, Record<string, unknown>, Partial<Project>, string, string]>([
    [
      'no GitHub release',
      { [`${API}/releases/tags/v1.2.0`]: undefined },
      {},
      'GitHub release',
      'releases/tags/v1.2.0 answered 404',
    ],
    [
      'a changed tarball',
      { 'https://registry.npmjs.org/pkg.tgz': archive(entry('package/x', 'x')) },
      {},
      'npm',
      'is not what its integrity says',
    ],
    [
      'a file a CDN lacks',
      { 'https://unpkg.com/pkg@1.2.0/?meta': { files: [] } },
      {},
      'unpkg',
      'not as in the npm tarball: dist/a.css, README.md',
    ],
    [
      'other bytes on a CDN',
      { 'https://unpkg.com/pkg@1.2.0/dist/a.css': '.a{top:1px}' },
      {},
      'CDN snippet',
      'unpkg.com/pkg@1.2.0/dist/a.css does not match',
    ],
    [
      'an old snippet',
      {},
      { cdn: { ...PROJECT.cdn, version: '1.1.0' } },
      'CDN snippet',
      'node demo/scripts/sync-cdn.mjs',
    ],
    [
      'a site behind main',
      BEHIND,
      {},
      'site build',
      'serves abcdef0, main is at 1234567. A deployment takes some minutes',
    ],
    [
      'a site that is being deployed',
      {
        ...BEHIND,
        ...status(3, 'queued'),
        [DEPLOYMENTS]: [{ id: 3 }, { id: 2, sha: 'abcdef0123' }],
      },
      {},
      'site build',
      'serves abcdef0, main is at 1234567. A deployment is running: try again',
    ],
    [
      'a site whose last deployment failed',
      {
        ...BEHIND,
        ...status(3, 'failure'),
        [DEPLOYMENTS]: [{ id: 3 }, { id: 2, sha: 'abcdef0123' }],
      },
      {},
      'site build',
      'main is at 1234567. A deployment takes some minutes. After that, read the last run',
    ],
    [
      'a site that waits for a release',
      BEHIND,
      at('1.3.0'),
      'site build',
      'main is at 1234567. The site waits until npm has 1.3.0',
    ],
    ['no deployment', status(2, 'error'), {}, 'site build', 'no deployment of the site succeeded'],
    ['a missing page', { [`${SITE}/a/`]: undefined }, {}, 'site pages', `${SITE}/a/ answers 404`],
    [
      'a page that redirects',
      { [`${SITE}/a/`]: REDIRECT },
      {},
      'site pages',
      `${SITE}/a/ redirects`,
    ],
    [
      'a missing script',
      { [`${SITE}/assets/a.js`]: undefined },
      {},
      'site pages',
      `${SITE}/assets/a.js answers 404`,
    ],
    [
      'an empty sitemap',
      { [`${SITE}/sitemap.xml`]: '<urlset></urlset>' },
      {},
      'site pages',
      'lists no page',
    ],
    ['no llms.txt', { [`${SITE}/llms.txt`]: undefined }, {}, 'llms.txt', 'answered 404'],
    [
      'an old llms.txt',
      { [`${SITE}/llms.txt`]: '# pkg@1.1.0' },
      {},
      'llms.txt',
      'names 1.1.0, not 1.2.0',
    ],
    [
      'an llms.txt with the hash of another file',
      { [`${SITE}/llms.txt`]: '# pkg\n\npkg@1.2.0 integrity="sha384-b+/older="' },
      {},
      'llms.txt',
      'not that of dist/a.css in 1.2.0',
    ],
    [
      'other bytes on both CDNs, with their hash in the snippet',
      {
        'https://cdn.jsdelivr.net/npm/pkg@1.2.0/dist/a.css': '.b{}',
        'https://unpkg.com/pkg@1.2.0/dist/a.css': '.b{}',
      },
      { cdn: { ...PROJECT.cdn, integrity: `sha384-${digest('sha384', '.b{}')}` } },
      'CDN snippet',
      'is not the file in the npm tarball',
    ],
    [
      'an llms.txt that names no version',
      { [`${SITE}/llms.txt`]: '# pkg' },
      {},
      'llms.txt',
      'has no link to a version of pkg',
    ],
    [
      'a home page without a script',
      {
        [`${SITE}/`]:
          '<link rel="modulepreload" href="/pkg/assets/a.js"><link href="/pkg/assets/a.css">',
      },
      {},
      'site pages',
      'the home page runs no script',
    ],
    [
      'a home page without a stylesheet',
      { [`${SITE}/`]: '<script src="/pkg/assets/a.js"></script>' },
      {},
      'site pages',
      'the home page loads no .css',
    ],
    [
      'an npm that lacks its own latest version',
      { 'https://registry.npmjs.org/pkg/1.2.0': undefined },
      at('1.3.0'),
      'npm',
      'calls 1.2.0 the latest, and does not have it',
    ],
  ])('fails on %s', async (_, change, project, row, message) => {
    const { bad, text, code } = await live(change, project);
    // Without npm there is nothing to compare the CDNs with.
    expect(bad).toEqual([`${row}: wrong`]);
    expect(text).toContain(message);
    expect(code).toBe(1);
  });
});

describe('a production that does not answer', () => {
  it('is not known, which is neither right nor wrong', async () => {
    const down = Object.fromEntries(Object.keys(production()).map((url) => [url, DOWN]));
    const { bad, code, text } = await live(down);
    expect(bad.every((row) => row.endsWith('unknown'))).toBe(true);
    expect(code).toBe(75);
    expect(text).not.toContain('as it should be');
  });

  it('does not hide what is wrong', async () => {
    const { bad, code } = await live({
      [`${API}/releases/tags/v1.2.0`]: DOWN,
      [`${SITE}/llms.txt`]: undefined,
    });
    expect(bad).toEqual(['GitHub release: unknown', 'llms.txt: wrong']);
    expect(code).toBe(1);
  });

  it('does not hide a missing page behind one that did not answer', async () => {
    const down = { [`${SITE}/assets/a.js`]: DOWN };
    expect((await live(down)).bad).toEqual(['site pages: unknown']);
    const { bad, text } = await live({ ...down, [`${SITE}/a/`]: undefined });
    expect(bad).toEqual(['site pages: wrong']);
    expect(text).toContain(`${SITE}/a/ answers 404`);
  });
});

describe('the parts', () => {
  it('order prereleases by the rules of semver.org', () => {
    const parts = ['2', '10', '1a', 'RC', 'alpha', 'alpha.1', 'alpha.1.0', 'alpha.beta', 'alpha-1'];
    const sorted = [...parts.map((part) => `1.2.0-${part}`), '1.2.0'];
    expect([...sorted].reverse().sort(compareVersions)).toEqual(sorted);
    expect(compareVersions('1.2.0-rc.1', '1.2.0-rc.1')).toBe(0);
  });

  it('order versions as npm does', () => {
    const sorted = ['0.9.0', '1.0.0-rc.1', '1.0.0-rc.2', '1.0.0', '1.0.10', '1.2.0', '10.0.0'];
    expect([...sorted].reverse().sort(compareVersions)).toEqual(sorted);
    expect(compareVersions('1.0.0+a', '1.0.0+b')).toBe(0);
  });

  it('read long names in a tarball, whichever way tar stored them', () => {
    const long = `package/${'deep/'.repeat(30)}`;
    const files = readTarball(
      archive(
        entry('file.css', 'prefix', { prefix: 'package/dist' }),
        entry('PaxHeader', `${long.length + 14} path=${long}b.css\n`, { type: 'x' }),
        entry('package/cut-off', 'pax'),
        entry('package/dist/', '', { type: '5' }),
        entry('package/empty.css', '')
      )
    );
    expect([...files].map(([path, content]) => [path, content.toString()])).toEqual([
      ['dist/file.css', 'prefix'],
      [`${'deep/'.repeat(30)}b.css`, 'pax'],
      ['empty.css', ''],
    ]);
  });

  it('read a sitemap', () => {
    expect(sitemapUrls('<loc> https://a/?b=1&amp;c </loc><loc>https://d</loc>')).toEqual([
      'https://a/?b=1&c',
      'https://d',
    ]);
  });

  it('find what they need in this repository', () => {
    const project = readProject(join(import.meta.dirname, '..'));
    expect(project.repository).toMatch(/^[\w-]+\/[\w-]+$/);
    expect(project.homepage).toMatch(/^https:\/\/.*[^/]$/);
    expect(project.cdn.integrity).toMatch(/^sha384-/);
  });
});
