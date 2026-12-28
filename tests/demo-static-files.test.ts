// The files the documentation site serves besides its pages: what search engines and coding agents
// ask for by name.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildEntries, DOCS_BUNDLE, llmsText, SITE_URL } from '../demo/src/data/build';
import { staticPages } from '../demo/vite/static-pages';
import { meta } from './demo-meta';

const ROOT = resolve(import.meta.dirname, '..');
const index = llmsText(buildEntries('components', DOCS_BUNDLE.docs.components, meta.modules), meta);

let out = '';
const read = (file: string) => readFileSync(join(out, file), 'utf8');

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'cybercore-site-'));
  writeFileSync(join(out, 'index.html'), '<title>Home</title><meta name="robots" content="index">');
  const plugin = staticPages(ROOT, () =>
    Promise.resolve({ siteUrl: SITE_URL, routes: [], llms: index })
  );
  (plugin.configResolved as (config: object) => void)({ root: ROOT, build: { outDir: out } });
  await (plugin.closeBundle as () => Promise<void>)();
});

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('files for coding agents', () => {
  it('serves the index at both addresses it ever had', () => {
    expect(read('llms.txt')).toBe(index);
    expect(read('llm.txt')).toBe(index);
  });

  it('serves the reference of the repository beside it, and the index leads there', () => {
    expect(read('llms-full.txt')).toBe(readFileSync(join(ROOT, 'llms.txt'), 'utf8'));
    expect(index).toContain(`(${SITE_URL}/llms-full.txt)`);
  });
});
