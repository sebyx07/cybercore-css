/**
 * PostCSS configuration of the minified build (scripts/build-css.ts, scripts/artifacts/css.ts).
 * - autoprefixer: the vendor prefixes the supported browsers still need
 * - cssnano and five small rewrites around it: minifies, in production builds only
 */

import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';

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
// The one space after a hex escape is part of it
const ESCAPE = String.raw`\\[\da-fA-F]{1,6}(?:\r\n|\s)?|\\[^]`;
const BALANCED = String.raw`(?:[^()]|\((?:[^()]|\([^()]*\))*\))*`;
// 1: strings, url() and escapes, kept as they are. 2: a run of spaces that separates two values.
// 3: the last colour of a color-mix(). Anywhere else the word may be the name of an animation, so
// cssnano is told to leave it.
const SHORTER = new RegExp(
  String.raw`(${STRING}|${URL_VALUE}|${ESCAPE})|(?<=(?<!\\)[,(])\s+|\s+(?=[,)])|(\s+)|(?<![\w.])0(?=\.\d)|(?<=color-mix\(${BALANCED}, ?)(transparent|white|black)(?=\))`,
  'g'
);
const SHORT_COLORS = { transparent: '#0000', white: '#fff', black: '#000' };

/** cssnano leaves custom properties and `filter` as they are: shorten what it would elsewhere. */
const minifyRawValues = {
  postcssPlugin: 'cybercore-minify-raw-values',
  OnceExit(root) {
    root.walkDecls(/^(--|filter$)/, (decl) => {
      decl.value = decl.value.replace(
        SHORTER,
        (_, literal, spaces, color) => literal ?? (color ? SHORT_COLORS[color] : spaces ? ' ' : '')
      );
    });
  },
};

/**
 * Short forms that mean the same: no spaces around `*`, no `ease` (the default), no `transparent`,
 * `.45` for `45%`.
 */
const shortForms = {
  postcssPlugin: 'cybercore-short-forms',
  OnceExit(root) {
    root.walkDecls((decl) => {
      if (/["']/.test(decl.value)) return;
      decl.value = decl.value.replaceAll(' * ', '*');
      if (decl.prop === 'transition') decl.value = decl.value.replace(/ ease(?=,|$)/g, '');
      if (decl.prop === 'background' && decl.value === '#0000') decl.value = 'none';
      if (decl.prop === 'opacity') decl.value = decl.value.replace(/^(\d\d)%$/, '.$1');
      if (decl.value === 'rgba(0,0,0,0)') decl.value = '#0000';
    });
  },
};

/**
 * `var(--z-modal, 1000)` lets a partial work without the tokens. A sheet that sets them on `:root`
 * itself never gets to the default, so the bundle does without it.
 */
const dropUnusedDefaults = {
  postcssPlugin: 'cybercore-drop-unused-defaults',
  OnceExit(root) {
    const tokens = new Set();
    root.walkRules((rule) => {
      if (rule.parent.name !== 'layer' || !rule.selectors.includes(':root')) return;
      rule.each((decl) => void tokens.add(decl.prop));
    });
    root.walkDecls((decl) => {
      decl.value = decl.value.replace(/var\((--[\w-]+),[^()'"]+\)/g, (whole, name) =>
        tokens.has(name) ? `var(${name})` : whole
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

/** The plugins, in order. `minify` is an argument: a module is evaluated once, whatever NODE_ENV. */
export const plugins = (minify) => [
  autoprefixer({
    overrideBrowserslist: BROWSERS,
    // Use flexbox: 'no-2009' to avoid generating old flexbox syntax
    flexbox: 'no-2009',
  }),
  ...(minify
    ? [
        joinLayers,
        cssnano({
          browserslist: { query: BROWSERS },
          disable: ['normalizeCharset'],
          options: {
            discardComments: { removeAll: true },
            convertValues: { length: false },
            colormin: { transformCustomProperties: false },
          },
        }),
        minifyRawValues,
        shortForms,
        dropUnusedDefaults,
        asciiOnly,
      ]
    : []),
];

/** What postcss-cli and Vite load. */
export default ({ env }) => ({ plugins: plugins(env === 'production') });
