// Size budget for the CDN bundle: fails when the gzipped dist/cybercore.min.css grows past
// BUDGET_GZIP_BYTES. Run after `bun run build:css`.
//
//   bun run check:size
//
// Raising the budget is a deliberate, reviewed change to this file: say here what the bytes bought.
// 39 KB, since 1.0: five components (stat, gauge, tree, calendar, chat: 3.2 KB), the new form, table
// and overlay features, and 1 KB of room for fixes. A new component has to find its own.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const BUDGET_GZIP_BYTES = 39 * 1024;
const file = resolve(import.meta.dirname, '../dist/cybercore.min.css');

if (!existsSync(file)) {
  console.error(`✗ ${file} is missing. Build it first: bun run build:css`);
  process.exit(1);
}

const css = readFileSync(file);
const gzip = gzipSync(css, { level: 9 }).length;
const brotli = brotliCompressSync(css, {
  params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
}).length;
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

console.log(
  `dist/cybercore.min.css: ${kb(css.length)} raw, ${kb(gzip)} gzip, ${kb(brotli)} brotli ` +
    `(gzip budget ${kb(BUDGET_GZIP_BYTES)}, ${Math.round((gzip / BUDGET_GZIP_BYTES) * 100)}% used)`
);

if (gzip > BUDGET_GZIP_BYTES) {
  console.error(
    `✗ gzip size ${kb(gzip)} is over the ${kb(BUDGET_GZIP_BYTES)} budget by ${kb(gzip - BUDGET_GZIP_BYTES)}. ` +
      'Remove what the bytes are not worth, or raise BUDGET_GZIP_BYTES in scripts/check-size.ts ' +
      'and justify it in the pull request.'
  );
  process.exit(1);
}
