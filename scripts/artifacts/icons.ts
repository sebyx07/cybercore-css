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
  // The size every icon is drawn for, and the default of renderIcon(). Pasted into a page, an <svg>
  // without one is as wide as its parent. Any CSS size still wins. Not `1em`: in an <img> that is
  // 16px, whatever the text around it.
  for (const { name, svg } of entries) {
    const sized = compact(svg).replace(/^<svg( xmlns="[^"]*")?/, '$& width="24" height="24"');
    files.set(`icons/${name}.svg`, `${sized}\n`);
  }
  return files;
}
