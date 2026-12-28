// What every generator reads: the module manifest, the compiled Sass and the names in it.
import { resolve } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';

export const ROOT = resolve(import.meta.dirname, '../..');
export const SCSS = resolve(ROOT, 'src/scss');

export interface Manifest {
  /** Layer order, tokens, themes, reset and element defaults: what every module builds on. */
  core: string[];
  /** Components, effects and utilities, in cascade order. */
  modules: string[];
  /** The modules the default bundle leaves out. */
  sassOnly: string[];
}

export interface Token {
  /** Custom property name, `--` included. */
  name: string;
  /** Its value as the Sass sources declare it: may read other tokens. */
  css: string;
}

type Style = 'expanded' | 'compressed';

const options = (style: Style) => ({
  loadPaths: [SCSS],
  style,
  // No byte order mark in compressed files: postcss.config.js writes the few symbols as escapes.
  charset: style === 'expanded',
  logger: {
    warn(message, { span }) {
      throw new Error(`Sass warning in ${span?.url?.pathname ?? 'the entry'}: ${message}`);
    },
  } satisfies sass.Logger,
});

/** Compiles Sass source with `src/scss` as the load path. A warning or deprecation is an error. */
export const compileSource = (source: string, style: Style = 'expanded') =>
  sass.compileString(source, options(style));

export const compile = (source: string, style?: Style) => compileSource(source, style).css;

/** Compiles the default bundle from its entry file. */
export const compileBundle = (style: Style, sourceMap = false) =>
  sass.compile(resolve(SCSS, 'cybercore.scss'), { ...options(style), sourceMap });

/** Compiles modules, given as manifest paths (`components/buttons`), into one stylesheet. */
export function compileModules(paths: string[], style?: Style): string {
  return compile(paths.map((path) => `@use "${path}";`).join('\n'), style);
}

function readList(name: string): string[] {
  const css = compile(
    `@use "sass:meta"; @use "abstracts/manifest"; a { b: meta.inspect(manifest.$${name}); }`
  );
  return [...css.matchAll(/"([\w/-]+)"/g)].map((match) => match[1] ?? '');
}

export function readManifest(): Manifest {
  return {
    core: ['core', 'themes', 'base'].flatMap(readList),
    modules: ['components', 'effects', 'utilities'].flatMap(readList),
    sassOnly: readList('sass-only'),
  };
}

export const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

/** Every class a stylesheet has a rule for, sorted. A few have no `cyber-` prefix: `syntax-string`. */
export function classesOf(css: string): string[] {
  const found: string[] = [];
  postcss.parse(css).walkRules((rule) => {
    for (const match of rule.selector.matchAll(/\.([a-z][\w-]*)/gi)) {
      found.push(match[1] ?? '');
    }
  });
  return sorted(found);
}

/** True inside `@media`, `@supports` or `@container`: only `@layer` wraps an unconditional rule. */
function conditional(node: postcss.Node): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && (parent as postcss.AtRule).name !== 'layer') {
      return true;
    }
  }
  return false;
}

/** Unconditional custom properties, split by where they are declared, in source order. */
function customProperties(css: string): { tokens: Token[]; component: string[] } {
  const tokens = new Map<string, string>();
  const component: string[] = [];
  postcss.parse(css).walkDecls(/^--/, (decl) => {
    const rule = decl.parent;
    if (rule?.type !== 'rule' || conditional(rule)) {
      return;
    }
    const { selector } = rule;
    if (/(^|,)\s*:root\s*(,|$)/.test(selector)) {
      tokens.set(decl.prop, decl.value.replace(/\s+/g, ' ').trim());
    } else if (!selector.includes('[data-')) {
      // The derived-token rule also matches `[data-theme]` and friends; theme rules alone do not count.
      component.push(decl.prop);
    }
  });
  return { tokens: [...tokens].map(([name, value]) => ({ name, css: value })), component };
}

/** The design tokens: custom properties on `:root`, in source order. */
export const tokensOf = (css: string) => customProperties(css).tokens;

/**
 * The custom properties of components (`--switch-width`), sorted: the ones a rule declares, and the
 * ones that are only read, as `var(--beam-width, 2px)`, for a page to set. `tokens` are not listed.
 */
export function componentPropertiesOf(css: string, tokens: Set<string>): string[] {
  const read = [...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1] ?? '');
  const names = [...customProperties(css).component, ...read];
  return sorted(names.filter((name) => !tokens.has(name)));
}
