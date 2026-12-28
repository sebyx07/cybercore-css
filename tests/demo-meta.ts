// What the documentation site reads from the compiled framework, for the tests of the site.
import { createRequire } from 'node:module';

import { keep, ROOT, stylesheets } from './sass.ts';

import type * as Meta from '../demo/vite/cybercore-meta.ts';

export const meta = keep('demo/vite/cybercore-meta.ts', () => {
  // Only now: it loads Sass.
  const { readCybercoreMeta } = createRequire(import.meta.url)(
    '../demo/vite/cybercore-meta.ts'
  ) as typeof Meta;
  return {
    value: readCybercoreMeta(ROOT, (message) => {
      throw new Error(message);
    }),
    from: [
      ...stylesheets().filter((path) => path.endsWith('.scss')),
      'demo/vite/cybercore-meta.ts',
      'package.json',
    ],
  };
});
