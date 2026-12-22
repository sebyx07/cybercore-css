// The command line of scripts/build-css.ts, the one definition of the CSS build.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { buildCss, outputDir } from './build-css';

it('optimizes once when minified and optimize are asked for together', () => {
  const alone = outputDir();
  const together = outputDir();
  buildCss(alone, 'minified');
  execFileSync(process.execPath, [
    'scripts/build-css.ts',
    '--out',
    together,
    'optimize',
    'minified',
  ]);
  const css = (out: string) => readFileSync(join(out, 'cybercore.min.css'), 'utf-8');
  expect(css(together)).toBe(css(alone));
});
