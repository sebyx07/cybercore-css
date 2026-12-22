// The outline icons without JavaScript: one sprite for `<use href>`, and one file per icon.
import * as nodeModule from 'node:module';

import type { IconRegistry } from '../../src/icons/types.ts';

/**
 * Loads the icon registry. The sources ship to bundlers and import each other without file
 * extensions; Bun resolves that, Node's type stripping needs to be told.
 */
export async function loadIcons(): Promise<IconRegistry> {
  if (!process.versions['bun']) {
    nodeModule.registerHooks({
      resolve(specifier, context, nextResolve) {
        if (!specifier.startsWith('.') || !context.parentURL?.includes('/src/icons/')) {
          return nextResolve(specifier, context);
        }
        try {
          return nextResolve(`${specifier}.ts`, context);
        } catch {
          return nextResolve(`${specifier}/index.ts`, context);
        }
      },
    });
  }
  const { icons } = await import('../../src/icons/registry.ts');
  return icons;
}

/** Collapses the line breaks and indentation between tags. */
const compact = (svg: string) => svg.trim().replace(/>\s+</g, '><').replace(/\s+/g, ' ');

/**
 * `<symbol id="cyber-icon-<name>">` keeps the viewBox and the stroke attributes of the icon's own
 * `<svg>`: a `<use>` inherits neither from this file's root.
 */
function toSymbol(name: string, svg: string): string {
  const match = /^<svg\b([^>]*)>(.*)<\/svg>$/.exec(compact(svg));
  if (!match) {
    throw new Error(`icon ${name}: not a single <svg> element`);
  }
  const [, attributes = '', content = ''] = match;
  if (/\bid="/.test(content)) {
    throw new Error(`icon ${name}: an id inside an icon would clash in the sprite`);
  }
  const own = attributes.replace(/\s(xmlns|width|height)="[^"]*"/g, '');
  return `<symbol id="cyber-icon-${name}"${own}>${content}</symbol>`;
}

/** `icons.svg` and `icons/<name>.svg`. */
export function buildIcons(icons: IconRegistry): Map<string, string> {
  const files = new Map<string, string>();
  const entries = Object.values(icons).sort((a, b) => a.name.localeCompare(b.name));
  const symbols = entries.map(({ name, svg }) => toSymbol(name, svg));
  files.set(
    'icons.svg',
    `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join('\n')}\n</svg>\n`
  );
  for (const { name, svg } of entries) {
    files.set(`icons/${name}.svg`, `${compact(svg)}\n`);
  }
  return files;
}
