/**
 * PostCSS configuration of the minified build (scripts/build-css.ts, scripts/artifacts/css.ts).
 * - autoprefixer: the vendor prefixes the supported browsers still need
 * - cssnano and three small rewrites around it: minifies, in production builds only
 */

import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';

const isProduction = process.env.NODE_ENV === 'production';

/** The browser floor of README.md § Browser support: raise it there first. */
export const BROWSERS = [
  'chrome >= 111',
  'edge >= 111',
  'firefox >= 121',
  'safari >= 16.2',
  'ios_saf >= 16.2',
];

/** A block of a named layer. Every block without a name is a layer of its own. */
const isLayerBlock = (node) =>
  node?.type === 'atrule' && node.name === 'layer' && !!node.params && !!node.nodes;

/**
 * Every partial opens its own `@layer components { … }`. Neighbouring blocks of one layer mean the
 * same as a single block, and cssnano only joins rules and media queries inside one block.
 */
const joinLayers = {
  postcssPlugin: 'cybercore-join-layers',
  Once(root) {
    root.each((node) => {
      for (let next = node.next(); isLayerBlock(node) && isLayerBlock(next); next = node.next()) {
        if (next.params !== node.params) break;
        node.append(next.nodes);
        next.remove();
      }
    });
  },
};

const STRING = String.raw`"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'`;
const URL_VALUE = String.raw`url\((?:${STRING}|[^)"'\\]|\\[^])*\)`;
// 1: strings and url(), kept as they are. 2: a run of spaces that separates two values.
const SHORTER = new RegExp(
  String.raw`(${STRING}|${URL_VALUE})|(?<=[,(])\s+|\s+(?=[,)])|(\s+)|(?<![\w.])0(?=\.\d)`,
  'g'
);

/** cssnano leaves the values of custom properties as they are: drop spaces and zeros it would. */
const minifyCustomProperties = {
  postcssPlugin: 'cybercore-minify-custom-properties',
  OnceExit(root) {
    root.walkDecls(/^--/, (decl) => {
      decl.value = decl.value.replace(
        SHORTER,
        (_, literal, spaces) => literal ?? (spaces ? ' ' : '')
      );
    });
  },
};

/**
 * Writes the symbols in `content` strings as CSS escapes. A file that is not plain ASCII needs a byte
 * order mark, and the mark breaks the first rule when the file is inlined or joined to another.
 */
const asciiOnly = {
  postcssPlugin: 'cybercore-ascii-only',
  OnceExit(root) {
    root.walkDecls((decl) => {
      // The space ends the escape when the next character would be read as part of it. No i flag:
      // with u, it makes the range match a plain "s" and "k" as well.
      decl.value = decl.value.replace(
        /([\u0080-\u{10FFFF}])(?=([0-9a-fA-F\s])?)/gu,
        (_, char, next) => `\\${char.codePointAt(0).toString(16)}${next === undefined ? '' : ' '}`
      );
    });
  },
};

export default {
  plugins: [
    autoprefixer({
      overrideBrowserslist: BROWSERS,
      // Use flexbox: 'no-2009' to avoid generating old flexbox syntax
      flexbox: 'no-2009',
    }),

    // Minify CSS only in production
    ...(isProduction
      ? [
          joinLayers,
          cssnano({
            browserslist: { query: BROWSERS },
            disable: ['normalizeCharset'],
            options: {
              discardComments: { removeAll: true },
              convertValues: { length: false },
            },
          }),
          minifyCustomProperties,
          asciiOnly,
        ]
      : []),
  ],
};
