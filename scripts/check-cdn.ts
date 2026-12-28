// Is the CDN snippet of the site true? demo/src/data/cdn.json names a version, its file and the hash
// of that file, and a browser refuses the file when the hash is another one. bin/release writes it.
//
//   node scripts/check-cdn.ts               the hash is the one of the file in dist/. When npm has the
//                                           version already, dist/ may be newer: then all is well too
//   node scripts/check-cdn.ts --published   prints published=true or published=false: does npm serve
//                                           the version? For $GITHUB_OUTPUT: the site waits for it
//
// Exit: 0 answered · 1 the snippet is wrong, or dist/ is not built · 75 npm did not answer.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { type Get, get, NoAnswer } from './live.ts';

export const SNIPPET = 'demo/src/data/cdn.json';

export interface Snippet {
  version: string;
  file: string;
  integrity: string;
}

export const integrityOf = (bytes: Buffer) =>
  `sha384-${createHash('sha384').update(bytes).digest('base64')}`;

export async function isPublished(name: string, version: string, request: Get): Promise<boolean> {
  const url = `https://registry.npmjs.org/${name}/${version}`;
  const { status } = await request(url);
  if (status !== 200 && status !== 404) throw new NoAnswer(`${url} answered ${status}`);
  return status === 200;
}

/** What is right about the snippet; throws what is wrong. Asks npm only when the hash differs. */
export async function checkSnippet(root: string, request: Get): Promise<string> {
  const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
  const { name, version } = JSON.parse(read('package.json')) as { name: string; version: string };
  const snippet = JSON.parse(read(SNIPPET)) as Snippet;
  const again = `Run bin/release ${version} on the newest main and commit what it writes.`;
  if (snippet.version !== version) {
    throw new Error(`${SNIPPET} has ${snippet.version}, package.json ${version}. ${again}`);
  }
  const built = resolve(root, snippet.file);
  if (!existsSync(built)) throw new Error(`${snippet.file} is not there: build it first.`);
  const integrity = integrityOf(readFileSync(built));
  if (integrity === snippet.integrity) return `${snippet.file} is the ${version} it names`;
  if (await isPublished(name, version, request)) {
    return `${version} is on npm, and ${snippet.file} here is newer: bin/live checks what is served`;
  }
  throw new Error(
    `${SNIPPET} has the hash of another ${snippet.file}: browsers would refuse ${version}.\n` +
      `  it names  ${snippet.integrity}\n  dist/ has ${integrity}\n` +
      `The sources changed after bin/release. ${again}\n` +
      `Is ${version} being published at this moment? Then ask again when npm has it.`
  );
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..');
  try {
    if (process.argv[2] === '--published') {
      const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
      const { name } = JSON.parse(read('package.json')) as { name: string };
      const { version } = JSON.parse(read(SNIPPET)) as Snippet;
      console.log(`published=${await isPublished(name, version, get)}`);
    } else {
      console.log(`check:cdn: ${await checkSnippet(root, get)}`);
    }
  } catch (error) {
    console.error(`check:cdn: ${(error as Error).message}`);
    process.exitCode = error instanceof NoAnswer ? 75 : 1;
  }
}
