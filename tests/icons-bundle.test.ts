// What a bundler keeps of src/icons. The registry holds every icon, so a helper that imports
// anything from it at run time brings all of them into a page that shows one.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { build } from 'vite';
import { describe, expect, it } from 'vitest';

import { outputDir } from './build-css';

const ICONS = join(import.meta.dirname, '../src/icons');

/** The code Vite makes of an entry module, minified. */
async function bundle(source: string): Promise<string> {
  const entry = join(outputDir(), 'entry.ts');
  writeFileSync(entry, source);
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, lib: { entry, formats: ['es'] } },
  });
  const outputs = Array.isArray(result) ? result : [];
  return outputs
    .flatMap(({ output }) => output)
    .map((file) => (file.type === 'chunk' ? file.code : ''))
    .join('');
}

describe('importing icons', () => {
  it('ships one icon with renderIconDef(), not the registry', async () => {
    const code = await bundle(`
      import { renderIconDef } from '${ICONS}/index.ts';
      import { terminal } from '${ICONS}/defs/tech/index.ts';
      document.body.innerHTML = renderIconDef(terminal);
    `);
    expect(code).toContain('<svg');
    expect(code.length).toBeLessThan(8_000);
  });

  it('ships every icon with renderIcon(), which looks them up by name', async () => {
    const code = await bundle(`
      import { renderIcon } from '${ICONS}/index.ts';
      document.body.innerHTML = renderIcon('terminal');
    `);
    expect(code.length).toBeGreaterThan(100_000);
  });
});
