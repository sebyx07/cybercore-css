// Builds what ships in dist/ next to the default bundle, from the Sass sources, the module
// manifest and the icon registry. docs/DISTRIBUTION.md says what each file is for.
//
//   node scripts/build-artifacts.ts [--out <dir>]   write to dist/, print the size of each artifact
import { lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

import { buildCss } from './artifacts/css.ts';
import { buildIcons, loadIcons } from './artifacts/icons.ts';
import { classesOf, compileModules, readManifest, ROOT, tokensOf } from './artifacts/sources.ts';
import { buildTailwindTheme } from './artifacts/tailwind.ts';
import { buildTokensJson, designTokens } from './artifacts/tokens.ts';
import { buildClassTypes, buildTokenTypes } from './artifacts/types.ts';
import { buildCssData, buildHtmlData } from './artifacts/vscode.ts';

/** Every generated file: its path under dist/ and its text. */
export async function buildArtifacts(): Promise<Map<string, string>> {
  const { version } = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };
  const manifest = readManifest();
  const core = compileModules(manifest.core);
  const full = compileModules([...manifest.core, ...manifest.modules]);
  const bundled = manifest.modules.filter((path) => !manifest.sassOnly.includes(path));
  const tokens = designTokens(tokensOf(core));

  return new Map([
    ...(await buildCss(manifest)),
    ['tokens.json', buildTokensJson(tokens, version)],
    ['tokens.d.ts', buildTokenTypes(tokens)],
    [
      'classes.d.ts',
      buildClassTypes(classesOf(compileModules([...manifest.core, ...bundled])), classesOf(full)),
    ],
    ['vscode/css-custom-data.json', buildCssData(tokens)],
    ['vscode/html-custom-data.json', buildHtmlData(core)],
    ['tailwind.css', buildTailwindTheme(tokens)],
    ...buildIcons(await loadIcons()),
  ]);
}

const DIRECTORIES = ['modules', 'icons', 'vscode'];

/**
 * Writes the files under `out`. `replace` empties the generated directories first, so a renamed
 * module or icon leaves no old file behind. Without it, or behind a symbolic link, what is already
 * there may be somebody's own: if anything is in the way, nothing is written or removed.
 */
export function writeArtifacts(files: Map<string, string>, out: string, replace: boolean): void {
  // Not existsSync(): it follows links, and sees none that points at nothing
  const entry = (path: string) => lstatSync(path, { throwIfNoEntry: false });
  const ours = replace && !entry(out)?.isSymbolicLink();
  const inTheWay = [...DIRECTORIES, ...files.keys()]
    .map((name) => resolve(out, name))
    .filter((path) => (ours ? entry(path)?.isSymbolicLink() : entry(path)));
  if (inTheWay.length > 0) {
    const names = inTheWay.slice(0, 5).join(', ');
    throw new Error(`already there, choose another --out or remove it: ${names}`);
  }
  if (ours) {
    for (const name of DIRECTORIES) rmSync(resolve(out, name), { recursive: true, force: true });
  }
  for (const [path, text] of files) {
    const file = resolve(out, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}

/** One line per artifact; the files of a directory are added up. */
function report(files: Map<string, string>): string {
  const groups = new Map<string, { count: number; raw: number; gzip: number }>();
  for (const [path, text] of files) {
    const directory = /^(modules|icons)\//.exec(path)?.[1];
    const key = directory ? `${directory}/` : path;
    const group = groups.get(key) ?? { count: 0, raw: 0, gzip: 0 };
    group.count += 1;
    group.raw += Buffer.byteLength(text);
    group.gzip += gzipSync(text, { level: 9 }).length;
    groups.set(key, group);
  }
  const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`.padStart(9);
  return [...groups]
    .map(([key, { count, raw, gzip }]) => {
      const name = count > 1 ? `${key} (${count} files)` : key;
      return `${name.padEnd(30)} ${kb(raw)} raw ${kb(gzip)} gzip`;
    })
    .join('\n');
}

if (import.meta.main) {
  const dist = resolve(ROOT, 'dist');
  const { values } = parseArgs({ options: { out: { type: 'string', default: dist } } });
  const out = resolve(values.out);
  const files = await buildArtifacts();
  writeArtifacts(files, out, out === dist);
  console.log(report(files));
}
