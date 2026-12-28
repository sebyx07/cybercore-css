// Builds the default bundle, the CSS the package ships. The one definition of the build:
// package.json's build:css* scripts, the gate and the tests all run this file.
//
//   bun run build:css                                   dist/cybercore.css + dist/cybercore.min.css
//   node scripts/build-css.ts [--out <dir>] [target]…   targets: expanded, minified
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { minify } from './artifacts/css.ts';
import { compileBundle, ROOT } from './artifacts/sources.ts';

/** `cybercore.css`, the readable build, and its source map with paths that hold from `out`. */
export function expandedBundle(out: string): Map<string, string> {
  const { css, sourceMap } = compileBundle('expanded', true);
  if (!sourceMap) throw new Error('Sass returned no source map');
  const { version, names, mappings } = sourceMap;
  const sources = sourceMap.sources.map((url) =>
    relative(out, fileURLToPath(url)).split(sep).join('/')
  );
  const map = { version, sourceRoot: '', sources, names, mappings, file: 'cybercore.css' };
  return new Map([
    ['cybercore.css', `${css}\n\n/*# sourceMappingURL=cybercore.css.map */\n`],
    ['cybercore.css.map', JSON.stringify(map)],
  ]);
}

/** `cybercore.min.css`: compressed by Sass, then by PostCSS (postcss.config.js). */
export async function minifiedBundle(): Promise<Map<string, string>> {
  return new Map([['cybercore.min.css', await minify(`${compileBundle('compressed').css}\n`)]]);
}

const TARGETS = { expanded: expandedBundle, minified: minifiedBundle };
const isTarget = (name: string): name is keyof typeof TARGETS => Object.hasOwn(TARGETS, name);

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    options: { out: { type: 'string', default: join(ROOT, 'dist') } },
    allowPositionals: true,
  });
  const out = resolve(values.out);
  const names = positionals.length > 0 ? positionals : Object.keys(TARGETS);
  const unknown = names.filter((name) => !isTarget(name));
  if (unknown.length > 0) {
    const known = Object.keys(TARGETS).join(', ');
    console.error(`✗ unknown target ${unknown.join(', ')}; use ${known}`);
    process.exit(2);
  }
  for (const name of new Set(names.filter(isTarget))) {
    for (const [path, text] of await TARGETS[name](out)) {
      const file = join(out, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
    }
  }
}
