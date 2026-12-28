// Verifies what users get: npm, GitHub, both CDNs and the documentation site, against each other and
// this checkout. Run it as `bin/live` (its header has the usage). Read-only, and nothing in it names
// the package: package.json does. cybercore-css and cybercore-charts have the same file.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

/** What a check found: as it should be, wrong, or not known because something did not answer. */
type State = 'ok' | 'wrong' | 'unknown';
export interface Row {
  state: State;
  name: string;
  detail: string;
}

export interface Project {
  name: string;
  version: string;
  /** The site, without a slash at the end. */
  homepage: string;
  /** owner/name on GitHub. */
  repository: string;
  /** What the CDN snippet of the site pins. */
  cdn: { version: string; file: string; integrity: string };
}

export type Get = (url: string) => Promise<{ status: number; redirected: boolean; body: Buffer }>;

/** The server did not give an answer to judge: no connection, a time-out, or an error of its own. */
export class NoAnswer extends Error {}

const TRIES = 3;
const TIMEOUT = 20_000;

/** GET, tried again when the server is the one that failed. */
export const get: Get = async (url) => {
  const token = process.env['GH_TOKEN'] ?? process.env['GITHUB_TOKEN'];
  const headers: Record<string, string> = {};
  // Without one, GitHub answers 60 requests an hour. It goes to no other host.
  if (token && new URL(url).host === 'api.github.com') headers['authorization'] = `Bearer ${token}`;
  let problem = '';
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    if (attempt > 1) await new Promise((done) => setTimeout(done, 1000 * 2 ** (attempt - 2)));
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT) });
      const limited =
        response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0';
      if (response.status < 500 && response.status !== 429 && !limited) {
        const body = Buffer.from(await response.arrayBuffer());
        return { status: response.status, redirected: response.redirected, body };
      }
      problem = limited ? 'rate limit reached: set GH_TOKEN' : `answered ${response.status}`;
    } catch (error) {
      const { message, cause } = error as Error;
      problem = cause instanceof Error ? cause.message : message;
    }
  }
  throw new NoAnswer(`${url}: ${problem}`);
};

/** Below zero when `a` is the older version; a prerelease is older than its release. */
export function compareVersions(a: string, b: string): number {
  const [x = '', y = ''] = [a, b].map((version) => version.split('+')[0]);
  const parts = (version: string) => version.replace(/-.*/, '').split('.').map(Number);
  const [left, right] = [parts(x), parts(y)];
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  if (x.includes('-') !== y.includes('-')) return x.includes('-') ? -1 : 1;
  // Part by part, as semver.org says: a number is older than a word, fewer parts than more.
  const [before = '', after = ''] = [x, y].map((version) =>
    version
      .replace(/^[^-]*-?/, '')
      .split('.')
      .map((part) => (/^\d+$/.test(part) ? `0${part.padStart(16, '0')}` : `1${part}`))
      .join(' ')
  );
  return before === after ? 0 : before < after ? -1 : 1;
}

/** The files of an npm tarball, by their path in the package. */
export function readTarball(gzipped: Buffer): Map<string, Buffer> {
  const tar = gunzipSync(gzipped);
  const files = new Map<string, Buffer>();
  const text = (from: number, length: number) =>
    tar.toString('utf8', from, from + length).replace(/\0[^]*$/, '');
  let longName = '';
  for (let at = 0; at + 512 <= tar.length && tar[at] !== 0;) {
    const size = parseInt(text(at + 124, 12), 8);
    const type = text(at + 156, 1);
    const content = tar.subarray(at + 512, at + 512 + size);
    const prefix = text(at + 345, 155);
    const path = longName || (prefix ? `${prefix}/` : '') + text(at, 100);
    longName = '';
    if (type === 'x') {
      longName = /^\d+ path=(.*)$/m.exec(content.toString('utf8'))?.[1] ?? '';
    } else if (type === '0' || type === '') {
      files.set(path.replace(/^[^/]*\//, ''), content);
    }
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/** The files of a version on npm, or undefined while npm does not have it. */
export async function published(
  name: string,
  version: string,
  request: Get
): Promise<Map<string, Buffer> | undefined> {
  const url = `https://registry.npmjs.org/${name}/${version}`;
  const { status, body } = await request(url);
  if (status === 404) return undefined;
  if (status !== 200) throw new NoAnswer(`${url} answered ${status}`);
  const { dist } = JSON.parse(body.toString('utf8')) as {
    dist: { tarball: string; integrity: string };
  };
  const tarball = await request(dist.tarball);
  if (tarball.status !== 200) throw new NoAnswer(`${dist.tarball} answered ${tarball.status}`);
  if (`sha512-${hash('sha512', tarball.body)}` !== dist.integrity) {
    throw new Error(`the tarball of ${version} is not what its integrity says`);
  }
  return readTarball(tarball.body);
}

export const sitemapUrls = (xml: string) =>
  [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((match) =>
    (match[1] ?? '').replaceAll('&amp;', '&')
  );

const hash = (algorithm: string, bytes: Buffer) =>
  createHash(algorithm).update(bytes).digest('base64');

/** `work` for every item, at most `limit` at a time. */
async function each<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  const queue = items.entries();
  const worker = async () => {
    for (const [i, item] of queue) results[i] = await work(item);
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

/** A few names, and how many more there are. */
const some = (names: string[]) =>
  names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '');

interface Listing {
  files: { name?: string; path?: string; hash?: string; integrity?: string }[];
}

/** `released`: the version of this checkout has to be in production, and may be on its way. */
export async function check(project: Project, request: Get, released = false): Promise<Row[]> {
  const { name, version, homepage, repository, cdn } = project;
  const rows: Row[] = [];
  const api = `https://api.github.com/repos/${repository}`;

  const page = async (url: string) => {
    const answer = await request(url);
    if (answer.status !== 200) throw new Error(`${url} answered ${answer.status}`);
    return answer.body;
  };
  const json = async <T>(url: string) => JSON.parse((await page(url)).toString('utf8')) as T;
  /** Adds the row: what `work` returns, or why it threw. Returns whether it is ok. */
  const row = async (title: string, work: () => Promise<string>): Promise<boolean> => {
    let result: Row;
    try {
      result = { state: 'ok', name: title, detail: await work() };
    } catch (error) {
      const state = error instanceof NoAnswer ? 'unknown' : 'wrong';
      result = { state, name: title, detail: (error as Error).message };
    }
    rows.push(result);
    return result.state === 'ok';
  };

  let latest = '';
  /** What production has to serve: the version here once npm has it, npm's latest until then. */
  let release = '';
  let packed = new Map<string, Buffer>();
  const onNpm = await row('npm', async () => {
    latest = (await json<{ version: string }>(`https://registry.npmjs.org/${name}/latest`)).version;
    const order = compareVersions(version, latest);
    const here = order < 0 ? undefined : await published(name, version, request);
    if (released && !here) throw new Error(`does not have ${version} yet, latest is ${latest}`);
    const prerelease = version.includes('-');
    if (here && order > 0 && !prerelease) {
      throw new Error(`has ${version}, but latest is ${latest}`);
    }
    if (released && prerelease) {
      const next = await json<{ version: string }>(`https://registry.npmjs.org/${name}/next`);
      if (next.version !== version) throw new Error(`has ${version}, but next is ${next.version}`);
    }
    release = here ? version : latest;
    const files = here ?? (await published(name, latest, request));
    if (!files) throw new Error(`calls ${latest} the latest, and does not have it`);
    packed = files;
    return `latest is ${latest}, ${release} has ${packed.size} files`;
  });

  if (onNpm) {
    await row('package.json', () => {
      const order = compareVersions(version, latest);
      if (order < 0) throw new Error(`${version} here is older than ${latest} on npm: pull main`);
      return Promise.resolve(release === version ? version : `${version}, not released yet`);
    });

    await row('GitHub release', async () => {
      const url = `${api}/releases/tags/v${release}`;
      return (await json<{ tag_name: string }>(url)).tag_name;
    });

    // Each CDN lists the hash of every file it serves.
    const listings = {
      jsDelivr: `https://data.jsdelivr.com/v1/packages/npm/${name}@${release}?structure=flat`,
      unpkg: `https://unpkg.com/${name}@${release}/?meta`,
    };
    for (const [title, url] of Object.entries(listings)) {
      await row(title, async () => {
        const { files } = await json<Listing>(url);
        const served = new Map(
          files.map((file) => [
            (file.name ?? file.path ?? '').slice(1),
            (file.hash ?? file.integrity ?? '').replace(/^sha256-/, ''),
          ])
        );
        const different = [...packed]
          .filter(([path, bytes]) => served.get(path) !== hash('sha256', bytes))
          .map(([path]) => path);
        if (different.length > 0) throw new Error(`not as in the npm tarball: ${some(different)}`);
        return `${packed.size} files of ${release}, all as in the npm tarball`;
      });
    }

    await row('CDN snippet', async () => {
      if (cdn.version !== release) {
        if (cdn.version === version) return `${version}, not released yet`;
        throw new Error(
          `demo/src/data/cdn.json has ${cdn.version}, not ${release}: node demo/scripts/sync-cdn.mjs`
        );
      }
      const path = `${name}@${release}/${cdn.file}`;
      for (const host of ['https://cdn.jsdelivr.net/npm', 'https://unpkg.com']) {
        const bytes = await page(`${host}/${path}`);
        if (`sha384-${hash('sha384', bytes)}` !== cdn.integrity) {
          throw new Error(`${host}/${path} does not match the integrity in demo/src/data/cdn.json`);
        }
        if (!packed.get(cdn.file)?.equals(bytes)) {
          throw new Error(`${host}/${path} is not the file in the npm tarball`);
        }
      }
      return `${cdn.file}: both CDNs serve the bytes its integrity names`;
    });
  }

  await row('site build', async () => {
    const { object } = await json<{ object: { sha: string } }>(`${api}/git/ref/heads/main`);
    const head = object.sha.slice(0, 7);
    // Not the runs of deploy.yml: it ends green, too, when the site has to wait for a release.
    const deployments = await json<{ id: number; sha: string }[]>(
      `${api}/deployments?environment=github-pages&per_page=10`
    );
    let running = false;
    for (const { id, sha } of deployments) {
      const [newest] = await json<{ state: string }[]>(
        `${api}/deployments/${id}/statuses?per_page=1`
      );
      if (newest?.state === 'success') {
        if (sha === object.sha) return `${head}, the newest commit of main`;
        const why = running
          ? 'A deployment is running: try again'
          : onNpm && release !== version
            ? `The site waits until npm has ${version}`
            : 'A deployment takes some minutes. After that, read the last run of deploy.yml';
        throw new Error(`serves ${sha.slice(0, 7)}, main is at ${head}. ${why}`);
      }
      running ||= !['failure', 'error', 'inactive'].includes(newest?.state ?? '');
    }
    throw new Error('no deployment of the site succeeded');
  });

  await row('llms.txt', async () => {
    const text = (await page(`${homepage}/llms.txt`)).toString('utf8');
    if (!text.startsWith('# ')) throw new Error('is not the Markdown it should be');
    const named = [...text.matchAll(/([\w-]+)@(\d+\.\d+\.\d+[\w.-]*)/g)]
      .filter((match) => match[1] === name)
      .map((match) => match[2] ?? '');
    if (named.length === 0) throw new Error(`has no link to a version of ${name}`);
    const other = named.filter((found) => onNpm && found !== release);
    if (other.length > 0) throw new Error(`names ${some([...new Set(other)])}, not ${release}`);
    const file = packed.get(cdn.file);
    const hashes = file ? (text.match(/sha384-[\w+/=]+/g) ?? []) : [];
    if (file && hashes.some((found) => found !== `sha384-${hash('sha384', file)}`)) {
      throw new Error(`has an integrity that is not that of ${cdn.file} in ${release}`);
    }
    return `${Math.round(text.length / 1024)} KB, names ${named[0]}`;
  });

  // Every page of the site: while a release is on its way, once, at the end.
  if (released && rows.some(({ state }) => state !== 'ok')) return rows;
  await row('site pages', async () => {
    const urls = sitemapUrls((await page(`${homepage}/sitemap.xml`)).toString('utf8'));
    if (urls.length === 0) throw new Error('sitemap.xml lists no page');
    const outside = urls.filter((url) => !url.startsWith(`${homepage}/`));
    if (outside.length > 0) throw new Error(`sitemap.xml lists other sites: ${some(outside)}`);
    const home = (await page(`${homepage}/`)).toString('utf8');
    const assets = [...home.matchAll(/\b(?:src|href)="(\/[^"]+\.(?:js|css))"/g)].map(
      (match) => new URL(match[1] ?? '', homepage).href
    );
    if (!/<script\b[^>]*\ssrc="\/[^"]+\.js"/.test(home)) {
      throw new Error('the home page runs no script');
    }
    if (!assets.some((url) => url.endsWith('.css'))) throw new Error('the home page loads no .css');
    const silent: string[] = [];
    const answers = await each([...urls, ...assets], 8, async (url) => {
      try {
        const { status, redirected } = await request(url);
        return status !== 200 ? `${url} answers ${status}` : redirected ? `${url} redirects` : '';
      } catch (error) {
        if (!(error instanceof NoAnswer)) throw error;
        silent.push(error.message);
        return '';
      }
    });
    const broken = answers.filter(Boolean);
    if (broken.length > 0) throw new Error(some(broken));
    if (silent.length > 0) throw new NoAnswer(some(silent));
    return `${urls.length} pages of the sitemap and ${assets.length} assets answer`;
  });

  return rows;
}

const MARKS: Record<State, string> = { ok: '✔', wrong: '✗', unknown: '?' };

export function report(rows: Row[]): { text: string; code: number } {
  const width = Math.max(...rows.map((row) => row.name.length));
  const lines = rows.map((row) => `  ${MARKS[row.state]} ${row.name.padEnd(width)}  ${row.detail}`);
  const count = (state: State) => rows.filter((row) => row.state === state).length;
  const [wrong, unknown] = [count('wrong'), count('unknown')];
  const verdict =
    wrong > 0
      ? `${wrong} wrong${unknown > 0 ? `, ${unknown} not known` : ''}`
      : unknown > 0
        ? `${unknown} not known: no answer. Nothing is proven, try again`
        : 'production is as it should be';
  return {
    text: `${lines.join('\n')}\n\nbin/live: ${verdict}`,
    code: wrong > 0 ? 1 : unknown > 0 ? 75 : 0,
  };
}

export function readProject(root: string): Project {
  const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
  const manifest = JSON.parse(read('package.json')) as {
    name: string;
    version: string;
    homepage: string;
    repository: { url: string };
  };
  return {
    name: manifest.name,
    version: manifest.version,
    homepage: manifest.homepage.replace(/\/$/, ''),
    repository: /github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/.exec(manifest.repository.url)?.[1] ?? '',
    cdn: JSON.parse(read('demo/src/data/cdn.json')) as Project['cdn'],
  };
}

if (import.meta.main) {
  const project = readProject(resolve(import.meta.dirname, '..'));
  // bin/live checks the arguments: nothing, or --wait and a number.
  const released = process.argv[2] === '--wait';
  const until = Date.now() + Number(process.argv[3] ?? 0) * 60_000;
  console.log(`${project.name}, in production\n`);
  for (;;) {
    const { text, code } = report(await check(project, get, released));
    console.log(text);
    process.exitCode = code;
    if (code === 0 || Date.now() >= until) {
      break;
    }
    console.log('\nAsking again in 30 seconds.\n');
    await new Promise((done) => setTimeout(done, 30_000));
  }
}
