// Is the CDN snippet of the site true? demo/src/data/cdn.json names a version, its file and the hash
// of that file, and a browser refuses the file when the hash is another one. bin/release writes it.
//
//   node scripts/check-cdn.ts               the hash is the one of the published file, or of the file
//                                           in dist/ while npm does not have the version
//   node scripts/check-cdn.ts --published   the same for a published version, then published=true;
//                                           published=false when npm does not have it. For
//                                           $GITHUB_OUTPUT: the site waits for the version
//
// Exit: 0 answered · 1 the snippet is wrong, or dist/ is not built · 75 npm did not answer.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { type Get, get, NoAnswer, published } from './live.ts';

export const SNIPPET = 'demo/src/data/cdn.json';

export interface Snippet {
  version: string;
  file: string;
  integrity: string;
}

interface Manifest {
  name: string;
  version: string;
  jsdelivr?: string;
  style?: string;
}

export const integrityOf = (bytes: Buffer) =>
  `sha384-${createHash('sha384').update(bytes).digest('base64')}`;

function readSnippet(root: string) {
  const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
  const { name, version, jsdelivr, style } = JSON.parse(read('package.json')) as Manifest;
  const snippet = JSON.parse(read(SNIPPET)) as Snippet;
  const again = `Run bin/release ${version} on the newest main and commit what it writes.`;
  if (snippet.version !== version) {
    throw new Error(`${SNIPPET} has ${snippet.version}, package.json ${version}. ${again}`);
  }
  // What jsDelivr serves for the name of the package alone.
  const main = (jsdelivr ?? style?.replace(/\.css$/, '.min.css') ?? '').replace(/^\.\//, '');
  if (snippet.file !== main) throw new Error(`${SNIPPET} has ${snippet.file}, not ${main}`);
  return { ...snippet, name, again };
}

/** Whether npm has the version of the snippet; throws when its file has another hash. */
export async function isPublished(root: string, request: Get): Promise<boolean> {
  const { name, version, file, integrity } = readSnippet(root);
  const files = await published(name, version, request);
  if (!files) return false;
  const served = files.get(file);
  if (!served) throw new Error(`${name}@${version} on npm has no ${file}: correct ${SNIPPET}`);
  if (integrityOf(served) !== integrity) {
    throw new Error(
      `${SNIPPET} has a wrong hash: browsers refuse ${version}. node demo/scripts/sync-cdn.mjs`
    );
  }
  return true;
}

/** What is right about the snippet; throws what is wrong. */
export async function checkSnippet(root: string, request: Get): Promise<string> {
  const { version, file, integrity, again } = readSnippet(root);
  if (await isPublished(root, request)) return `${file} of ${version} is as npm serves it`;
  const built = resolve(root, file);
  if (!existsSync(built)) throw new Error(`${file} is not there: build it first.`);
  const own = integrityOf(readFileSync(built));
  if (own === integrity) return `${file} is the ${version} it names`;
  throw new Error(
    `${SNIPPET} has the hash of another ${file}: browsers would refuse ${version}.\n` +
      `  it names  ${integrity}\n  dist/ has ${own}\n` +
      `The sources changed after bin/release. ${again}\n` +
      `Is ${version} being published at this moment? Then ask again when npm has it.`
  );
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..');
  try {
    console.log(
      process.argv[2] === '--published'
        ? `published=${await isPublished(root, get)}`
        : `check:cdn: ${await checkSnippet(root, get)}`
    );
  } catch (error) {
    console.error(`check:cdn: ${(error as Error).message}`);
    process.exitCode = error instanceof NoAnswer ? 75 : 1;
  }
}
