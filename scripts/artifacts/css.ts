// The minified stylesheets: the bundle with every module, and one file per module.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postcss, { type AcceptedPlugin } from 'postcss';

import { compileModules, type Manifest, ROOT } from './sources.ts';

/** The plugins `build:css` minifies the default bundle with: postcss.config.js, production mode. */
async function productionPlugins(): Promise<AcceptedPlugin[]> {
  const before = process.env['NODE_ENV'];
  process.env['NODE_ENV'] = 'production';
  try {
    const url = pathToFileURL(join(ROOT, 'postcss.config.js')).href;
    const config = (await import(url)) as { default: { plugins: AcceptedPlugin[] } };
    return config.default.plugins;
  } finally {
    if (before === undefined) {
      delete process.env['NODE_ENV'];
    } else {
      process.env['NODE_ENV'] = before;
    }
  }
}

/**
 * `cybercore.full.min.css`, `modules/core.min.css` and `modules/<group>/<name>.min.css`.
 * Each module file opens with the layer order statement, so whichever `<link>` the browser
 * applies first fixes the same order.
 */
export async function buildCss(manifest: Manifest): Promise<Map<string, string>> {
  const processor = postcss(await productionPlugins());
  const minify = async (css: string) =>
    (await processor.process(css, { from: undefined, map: false })).css;

  const files = new Map<string, string>();
  files.set(
    'cybercore.full.min.css',
    await minify(compileModules([...manifest.core, ...manifest.modules], 'compressed'))
  );
  files.set('modules/core.min.css', await minify(compileModules(manifest.core, 'compressed')));
  for (const path of manifest.modules) {
    const css = compileModules(['core/layers', path], 'compressed');
    files.set(`modules/${path}.min.css`, await minify(css));
  }
  return files;
}
