// Prepares a release in the working tree: all that a release pull request holds, so that merging it
// is the release. It publishes nothing and changes nothing in git. Run it as `bin/release` (its
// header has the usage). cybercore-css and cybercore-charts have the same file, except for SETUP.
import { execFile, execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

import { integrityOf, SNIPPET, type Snippet } from './check-cdn.ts';
import { compareVersions, type Get, get, NoAnswer, published } from './live.ts';

export interface Setup {
  /** The script of package.json that writes dist/. */
  build: string;
  /** Where else the version is written: every match is set, and a file without one is an error. */
  places: [file: string, version: RegExp][];
}

export const SETUP: Setup = {
  build: 'build:css',
  places: [
    ['README.md', /(?<=cybercore-css@)\d+\.\d+\.\d+(?:-[\w.-]+)?/g],
    ['llms.txt', /(?<=cybercore-css@)\d+\.\d+\.\d+(?:-[\w.-]+)?/g],
  ],
};

const MANIFEST = 'package.json';
const CHANGELOG = 'CHANGELOG.md';
/** https://semver.org, without build metadata: npm drops that. */
const SEMVER =
  /^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}(-(0|[1-9]\d*|\d*[a-z-][\da-z-]*)(\.(0|[1-9]\d*|\d*[a-z-][\da-z-]*))*)?$/i;

/** The release cannot be prepared, and nothing was changed. */
export class Refused extends Error {}

/** A few names, and how many more there are. */
const some = (names: string[]) =>
  names.slice(0, 5).join(', ') + (names.length > 5 ? ` and ${names.length - 5} more` : '');

/** Moves what is under Unreleased to a section of its own, without the headings that have no entry. */
export function releaseChangelog(changelog: string, version: string, date: string): string {
  const sections = changelog.split(/^(?=## \[)/m);
  const at = sections.findIndex((section) => section.startsWith('## [Unreleased]'));
  if (at === -1) throw new Refused(`${CHANGELOG} has no "## [Unreleased]" section.`);
  const entries = (sections[at] ?? '')
    .replace(/^.*\n?/, '')
    .split(/^(?=### )/m)
    .filter((group) => group.replace(/^### .*/, '').trim() !== '')
    .join('')
    .trim();
  if (sections.some((section) => section.startsWith(`## [${version}]`))) {
    if (entries === '') return changelog;
    throw new Refused(
      `${CHANGELOG} has a section for ${version} and entries under Unreleased. They would be in ` +
        `${version} too: move them to its section.`
    );
  }
  if (entries === '') {
    throw new Refused(`${CHANGELOG} has nothing under Unreleased: there is nothing to release.`);
  }
  sections[at] = `## [Unreleased]\n\n## [${version}] - ${date}\n\n${entries}\n\n`;
  return sections
    .join('')
    .trimEnd()
    .concat('\n')
    .replace(
      /^\[Unreleased\]: (.*\/compare\/)(\S+)\.\.\.HEAD$/m,
      `[Unreleased]: $1v${version}...HEAD\n[${version}]: $1$2...v${version}`
    );
}

/** "Added 3, Fixed 1": how many entries each heading of the version's section has. */
export function countEntries(changelog: string, version: string): string {
  const section = changelog.split(/^(?=## \[)/m).find((text) => text.startsWith(`## [${version}]`));
  return [...(section ?? '').matchAll(/^### (.*)\n([^]*?)(?=^### |$(?![^]))/gm)]
    .map(([, heading, entries = '']) => `${heading} ${entries.match(/^[-*] /gm)?.length ?? 0}`)
    .join(', ');
}

interface Options {
  setup?: Setup;
  request?: Get;
  /** YYYY-MM-DD */
  today?: string;
  dryRun?: boolean;
  signal?: AbortSignal;
}

/** Writes the release and returns what there is to say about it. All or nothing. */
export async function prepare(root: string, version: string, options: Options): Promise<string> {
  const { setup = SETUP, request = get, dryRun = false, signal } = options;
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const before = new Map<string, string>();
  const after = new Map<string, string>();
  const current = (file: string) => {
    const text = after.get(file) ?? readFileSync(resolve(root, file), 'utf8');
    if (!before.has(file)) before.set(file, text);
    return text;
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

  const { name, version: now } = JSON.parse(current(MANIFEST)) as { name: string; version: string };
  if (!SEMVER.test(version)) {
    throw new Refused(`"${version}" is not a semantic version: 1.2.3, or 1.2.3-rc.1.`);
  }
  // The same version is right as long as npm does not have it: its release is prepared again.
  if (compareVersions(version, now) < 0) {
    throw new Refused(`${version} is older than ${now} in ${MANIFEST}.`);
  }
  if (await published(name, version, request)) {
    throw new Refused(`${name}@${version} is on npm, and a published version is never reused.`);
  }

  const said: [file: string, change: string][] = [];
  const line = /^( {2}"version": ")[^"]+/m;
  if (!line.test(current(MANIFEST))) throw new Refused(`${MANIFEST} has no "version" line.`);
  after.set(MANIFEST, current(MANIFEST).replace(line, `$1${version}`));
  said.push([MANIFEST, now === version ? `${version} already` : `${now} -> ${version}`]);

  after.set(CHANGELOG, releaseChangelog(current(CHANGELOG), version, today));
  said.push([CHANGELOG, `[${version}]: ${countEntries(current(CHANGELOG), version)}`]);

  for (const [file, pattern] of setup.places) {
    const found = current(file).match(pattern)?.length ?? 0;
    if (found === 0) {
      throw new Refused(
        `${file} has no version at ${pattern}: correct SETUP in scripts/release.ts.`
      );
    }
    after.set(file, current(file).replace(pattern, version));
    said.push([file, `${version} in ${found} ${found === 1 ? 'place' : 'places'}`]);
  }

  const snippet = JSON.parse(current(SNIPPET)) as Snippet;
  const files = [...after.keys(), SNIPPET];
  // The hash is the one of the commit only when dist/ is built from what is committed.
  const changes = [
    git('diff', '-z', '--name-only', 'HEAD'),
    git('diff', '-z', '--name-only', '--cached', 'HEAD'),
    git('ls-files', '-z', '--others', '--exclude-standard'),
  ].flatMap((list) => list.split('\0'));
  const uncommitted = [...new Set(changes)].filter((file) => file !== '' && !files.includes(file));
  if (uncommitted.length > 0 && !dryRun) {
    throw new Refused(
      `Not committed: ${some(uncommitted)}. The build would contain what the release does not.`
    );
  }

  if (!dryRun) {
    const built = resolve(root, snippet.file);
    const writtenAt = () => statSync(built, { throwIfNoEntry: false })?.mtimeMs;
    const earlier = writtenAt();
    try {
      for (const [file, text] of after) writeFileSync(resolve(root, file), text);
      await promisify(execFile)('bun', ['run', '--silent', setup.build], {
        cwd: root,
        maxBuffer: 1 << 28,
        ...(signal ? { signal } : {}),
      });
      if (writtenAt() === earlier) throw new Error(`The build did not write ${snippet.file}.`);
      snippet.integrity = integrityOf(readFileSync(built));
      const { file, integrity } = snippet;
      const text = `${JSON.stringify({ version, file, integrity }, null, 2)}\n`;
      writeFileSync(resolve(root, SNIPPET), text);
    } catch (error) {
      const left: string[] = [];
      for (const [file, text] of before) {
        const path = resolve(root, file);
        try {
          const found = readFileSync(path, 'utf8');
          // One that cannot be written was not changed.
          if (found === text) continue;
          if (found !== after.get(file)) left.push(file);
          else writeFileSync(path, text);
        } catch {
          left.push(file); // removed, or locked: the others still go back
        }
      }
      const except =
        left.length > 0 ? `, except ${some(left)}: changed by somebody else meanwhile` : '';
      const { stdout = '', stderr = '', message } = error as Error & Record<string, string>;
      throw new Refused(
        `That did not work, and every file is as it was${except}.\n${stdout}${stderr}${message}`
      );
    }
  }
  said.push([
    SNIPPET,
    `${version}, ${dryRun ? 'and the hash' : snippet.integrity} of ${snippet.file}`,
  ]);

  const width = Math.max(...files.map((file) => file.length));
  const summary = said.map(([file, change]) => `  ${file.padEnd(width)}  ${change}`).join('\n');
  if (dryRun) {
    const refused =
      uncommitted.length > 0 ? `\n\nNot yet: ${some(uncommitted)} must be committed first.` : '';
    return `${name} ${version}, nothing written:\n\n${summary}${refused}`;
  }
  const changed = git('diff', '--name-only', 'HEAD', '--', ...files)
    .trim()
    .split('\n')
    .join(' ');
  if (changed === '') return `${name} ${version} is prepared and committed already:\n\n${summary}`;
  const branch = now === version ? `fix/release-${version}` : `release/${version}`;
  const start =
    git('branch', '--show-current').trim() === 'main' ? `  git switch -c ${branch}\n` : '';
  return `${name} ${version} is prepared, nothing is published:

${summary}

Read "git diff" and run bin/check, then:

${start}  git add ${changed}
  git commit -m "release: ${version}"
  git push -u origin HEAD
  scripts/changelog-notes.sh ${version} | gh pr create --title "release: ${version}" --body-file -

Merging that pull request is the release: npm, the tag, the GitHub release and the site, by
.github/workflows/release.yml. Merge nothing else before it. Afterwards: bin/live --wait 20`;
}

if (import.meta.main) {
  // bin/release checks the arguments: a version, and --dry-run or nothing.
  const [version = '', flag] = process.argv.slice(2);
  // An interrupted build puts the files back, too.
  const stop = new AbortController();
  for (const name of ['SIGINT', 'SIGTERM'] as const) process.once(name, () => stop.abort());
  try {
    const dryRun = flag === '--dry-run';
    console.log(
      await prepare(resolve(import.meta.dirname, '..'), version, { dryRun, signal: stop.signal })
    );
  } catch (error) {
    if (!(error instanceof Refused || error instanceof NoAnswer)) throw error;
    console.error(`bin/release: ${error.message}`);
    process.exitCode = error instanceof NoAnswer ? 75 : 1;
  }
}
