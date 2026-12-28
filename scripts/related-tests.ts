// Runs the unit tests that some files are about. `bun test` has no such selection. Used by
// `bin/check files` and `bin/check changed`.
//
//   node scripts/related-tests.ts src/icons/render.ts
//   node scripts/related-tests.ts --list src/icons/render.ts        only prints them
//   node scripts/related-tests.ts --required src/icons/render.ts    fails when there is none
//
// A test is about a file when it is that file, when its imports reach it, or when one of the files
// it is made of names it: tests read documents and scripts by path. It is about every stylesheet
// when it can compile any: most of those hold for all modules together.
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '.js'];
const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

/** The files of this repository that a module imports, types included. */
function importsOf(file: string, source: string): string[] {
  const specifiers = source.matchAll(
    /(?:\bfrom|\bimport|\bimport\()\s*['"]((?:\.|@\/)[^'"]+)['"]/g
  );
  return [...specifiers].flatMap(([, path = '']) => {
    const target = path.startsWith('@/')
      ? join(ROOT, 'demo/src', path.slice(2))
      : resolve(dirname(file), path);
    const found = EXTENSIONS.map((extension) => target + extension).find(isFile);
    return found ? [found] : [];
  });
}

/** The files a test is made of, with their text: itself and all it imports. */
function partsOf(test: string): Map<string, string> {
  const parts = new Map<string, string>();
  const queue = [test];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (parts.has(file)) continue;
    const source = readFileSync(file, 'utf8');
    parts.set(file, source);
    if (/\.[jt]sx?$/.test(file)) queue.push(...importsOf(file, source));
  }
  return parts;
}

const SOURCES = join(ROOT, 'scripts/artifacts/sources.ts');

function isAbout(parts: Map<string, string>, path: string): boolean {
  if (parts.has(join(ROOT, path))) return true;
  const texts = [...parts.values()];
  if (texts.some((text) => text.includes(path))) return true;
  if (/^src\/scss\/.*\.scss$/.test(path)) {
    return (
      parts.has(SOURCES) ||
      texts.some((text) => text.includes("from 'sass'") && text.includes('src/scss'))
    );
  }
  // Some read a whole directory. Not a word like `scripts`, and not the guide that lies in it.
  const directory = dirname(path);
  return (
    directory.includes('/') &&
    !path.endsWith('.md') &&
    texts.some((text) => text.includes(directory))
  );
}

/** The tests about these files; paths are relative to the root of the repository. */
export function relatedTests(paths: string[]): string[] {
  const files = paths.map((path) => relative(ROOT, resolve(ROOT, path)).split(sep).join('/'));
  return globSync('tests/*.test.ts', { cwd: ROOT })
    .filter((test) => {
      const parts = partsOf(join(ROOT, test));
      return files.some((path) => isAbout(parts, path));
    })
    .sort();
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    options: { list: { type: 'boolean' }, required: { type: 'boolean' } },
    allowPositionals: true,
  });
  const tests = relatedTests(positionals);
  if (values.list) {
    console.log(tests.join('\n'));
  } else if (tests.length === 0) {
    console.log('no unit test is about these files');
    process.exitCode = values.required ? 1 : 0;
  } else {
    const args = ['run', '--silent', 'test', ...tests.map((test) => `./${test}`)];
    process.exitCode = spawnSync('bun', args, { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
  }
}
