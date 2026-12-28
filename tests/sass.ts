// The compiled CSS that tests read. Most test files need the same sheets, so what is slow to make is
// made once and kept under node_modules/.cache with a hash of every file it was made from: a
// changed, added or removed source, or another Sass version, makes it again. Sass itself takes longer
// to load than most test files to run, so it is loaded only then.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import type * as Sources from '../scripts/artifacts/sources.ts';

interface Entry<T> {
  value: T;
  /** Path from the root of the repository, and hash, of each file. */
  made: Record<string, string>;
  /** Hash of the names of all stylesheets: a new one can change what an `@use` finds. */
  names: string;
}

export const ROOT = join(import.meta.dirname, '..');
export const SCSS = join(ROOT, 'src/scss');
const CACHE = join(ROOT, 'node_modules/.cache/cybercore-css-tests');
const load = createRequire(import.meta.url);
const sources = () => load('../scripts/artifacts/sources.ts') as typeof Sources;
/** The Sass that is installed, and how this repository runs it. */
const COMPILER = ['node_modules/sass/package.json', 'scripts/artifacts/sources.ts'].map((path) =>
  readFileSync(join(ROOT, path), 'utf8')
);
const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\0')).digest('hex');
const hashFile = (path: string) => hash(readFileSync(join(ROOT, path), 'utf8'));
/** Every file and directory of src/scss, from the root of the repository. */
export const stylesheets = () =>
  readdirSync(SCSS, { recursive: true, encoding: 'utf8' })
    .map((path) => join('src/scss', path))
    .sort();

function read<T>(file: string): Entry<T> | undefined {
  try {
    const entry = JSON.parse(readFileSync(file, 'utf8')) as Entry<T>;
    const fresh =
      entry.names === hash(...stylesheets()) &&
      Object.entries(entry.made).every(([path, made]) => hashFile(path) === made);
    return fresh ? entry : undefined;
  } catch {
    return undefined; // never written, or one of its sources is gone
  }
}

/** What `make` returned, as JSON holds it, until one of the files it was made from changes. */
export function keep<T>(key: string, make: () => { value: T; from: string[] }): T {
  const file = join(CACHE, `${hash(key, ...COMPILER)}.json`);
  const known = read<T>(file);
  if (known) return known.value;

  // 20 ms: the clock of the file system is coarser than this one.
  const began = Date.now() - 20;
  const names = hash(...stylesheets());
  const { value, from } = make();
  const made = Object.fromEntries(from.map((path) => [path, hashFile(path)]));
  // Edited meanwhile: which version was read is unknown, and its hash must not vouch for it.
  if (from.some((path) => statSync(join(ROOT, path)).ctimeMs >= began)) return value;

  mkdirSync(CACHE, { recursive: true });
  // Renamed into place: test files run side by side and never read half a file.
  const draft = `${file}.${process.pid}`;
  writeFileSync(draft, JSON.stringify({ value, made, names } satisfies Entry<T>));
  renameSync(draft, file);
  return value;
}

/** The CSS of Sass source that loads from src/scss. A warning or deprecation is an error. */
export const compile = (source: string): string =>
  keep(source, () => {
    const { css, loadedUrls } = sources().compileSource(source);
    return { value: css, from: loadedUrls.map((url) => relative(ROOT, fileURLToPath(url))) };
  });

/** The CSS of one module (`components/buttons`), of `core`, or of the default bundle (`cybercore`). */
export const compileModule = (path: string) => compile(`@use "${path}";`);

const MANIFEST = 'src/scss/abstracts/_manifest.scss';
/** The module manifest: what the framework is made of, in cascade order. */
export const readManifest = () =>
  keep(MANIFEST, () => ({ value: sources().readManifest(), from: [MANIFEST] }));
