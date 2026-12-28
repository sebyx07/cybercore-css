// The minified stylesheets: the bundle with every module, and one file per module.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postcss, { type AcceptedPlugin } from 'postcss';

import { compileModules, type Manifest, ROOT } from './sources.ts';

/** The plugins of postcss.config.js, loaded once. */
let processor: Promise<postcss.Processor> | undefined;

async function loadProcessor(): Promise<postcss.Processor> {
  const url = pathToFileURL(join(ROOT, 'postcss.config.js')).href;
  const config = (await import(url)) as { plugins: (minify: boolean) => AcceptedPlugin[] };
  return postcss(config.plugins(true));
}

/** Prefixes and minifies a stylesheet, as every `.min.css` in dist/ is. */
export async function minify(css: string): Promise<string> {
  processor ??= loadProcessor();
  return (await (await processor).process(css, { from: undefined, map: false })).css;
}

/**
 * `cybercore.full.min.css`, `modules/core.min.css` and `modules/<group>/<name>.min.css`.
 * Each module file opens with the layer order statement, so whichever `<link>` the browser
 * applies first fixes the same order.
 */
export async function buildCss(manifest: Manifest): Promise<Map<string, string>> {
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
