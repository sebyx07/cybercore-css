import { readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import postcss from 'postcss';
import * as sass from 'sass';

import { readManifest } from '../../scripts/artifacts/sources.ts';

import type { AtRule, Container, Rule } from 'postcss';
import type { Plugin } from 'vite';

/**
 * Reads the framework the way a browser would: compiles the real SCSS and
 * walks the CSS. The docs site builds its theme switcher, token tables, class
 * references and "is this in the CDN bundle?" checks from the result, so they
 * cannot drift from the source.
 */

import type {
  CustomPropertyMeta,
  CybercoreMeta,
  ModuleMeta,
  ThemeMeta,
  TokenMeta,
} from '../src/lib/meta-types.ts';

const VIRTUAL_ID = 'virtual:cybercore-meta';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const THEME_NAME = /(?<=\[data-theme=["']?)[\w-]+(?=["']?\])/g;
const CLASS_NAME = /(?<=\.)cyber-[\w-]+/g;
/** `:has(…)`, `:is(…)` and the like, with one level of brackets inside. */
const FUNCTIONAL_PSEUDO = /:[\w-]+\((?:[^()]|\([^()]*\))*\)/g;
/** `var(--name, fallback)`, with up to two levels of brackets in the fallback. */
const WITH_FALLBACK = /var\(\s*(--[\w-]+)\s*,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g;
const GROUPS = ['components', 'effects', 'utilities'] as const;

function isConditional(rule: Rule): boolean {
  let parent: Container | undefined = rule.parent;
  while (parent) {
    if (parent.type === 'atrule') {
      const name = (parent as AtRule).name;
      if (name === 'media' || name === 'supports' || name === 'container') return true;
    }
    parent = parent.parent as Container | undefined;
  }
  return false;
}

function classesOf(css: string): string[] {
  const found = new Set<string>();
  postcss.parse(css).walkRules((rule) => {
    for (const name of rule.selector.match(CLASS_NAME) ?? []) found.add(name);
  });
  return [...found].sort();
}

/**
 * The classes a stylesheet has rules of its own for: the first class of a selector. In
 * `.cyber-card:has(.cyber-tooltip)` and `.cyber-toolbar .cyber-btn` the second one is a visitor.
 */
function leadingClassesOf(css: string): Set<string> {
  const found = new Set<string>();
  postcss.parse(css).walkRules((rule) => {
    for (const selector of rule.selectors) {
      const compound = selector
        .replace(FUNCTIONAL_PSEUDO, '')
        .split(/[\s>+~]+/)
        .map((part) => part.match(CLASS_NAME) ?? [])
        .find((names) => names.length > 0);
      if (compound?.length === 1 && compound[0]) found.add(compound[0]);
    }
  });
  return found;
}

/**
 * What a page can set on a module. Most are declared by the component: they are set on that
 * element, and a value on an ancestor never arrives. One that is only read, with a fallback,
 * is inherited.
 */
function customPropertiesOf(css: string, tokens: Set<string>): CustomPropertyMeta[] {
  const seen = new Map<string, CustomPropertyMeta>();
  const root = postcss.parse(css);
  // Not the module's own: the theme's tokens, and what an animation moves.
  const foreign = new Set(tokens);
  root.walkAtRules('keyframes', (steps) => {
    steps.walkDecls(/^--/, (decl) => void foreign.add(decl.prop));
  });
  root.walkRules((rule) => {
    if (/(^|,)\s*(:root|html)\b/.test(rule.selector) || rule.selector.includes('[data-theme')) {
      return;
    }
    rule.walkDecls(/^--/, (decl) => {
      if (decl.parent !== rule || seen.has(decl.prop) || foreign.has(decl.prop)) return;
      seen.set(decl.prop, {
        name: decl.prop,
        value: decl.value.replace(/\s+/g, ' ').trim(),
        selector: rule.selector.replace(/,[^]*$/, '').trim(),
      });
    });
  });
  root.walkDecls((decl) => {
    for (const [, name = '', fallback = ''] of decl.value.matchAll(WITH_FALLBACK)) {
      // The frame mixin's own levers would reach every frame inside, too.
      if (seen.has(name) || foreign.has(name) || name.startsWith('--frame-')) continue;
      seen.set(name, { name, value: fallback.replace(/\s+/g, ' ').trim(), selector: null });
    }
  });
  return [...seen.values()];
}

function leadingNotes(source: string): string {
  const lines: string[] = [];
  for (const line of source.split('\n')) {
    if (!line.startsWith('//')) {
      if (line.trim() === '' && lines.length === 0) continue;
      break;
    }
    const text = line.replace(/^\/\/ ?/, '');
    if (/^[=\-*\s]*$/.test(text) && text.trim() !== '') continue;
    lines.push(text);
  }
  return lines.join('\n').trim();
}

function readThemesAndTokens(css: string): Pick<CybercoreMeta, 'themes' | 'tokens'> {
  const themes = new Map<string, ThemeMeta>();
  const tokens = new Map<string, TokenMeta>();

  postcss.parse(css).walkRules((rule) => {
    const themeNames: string[] = rule.selector.match(THEME_NAME) ?? [];
    for (const name of themeNames) {
      if (!themes.has(name)) themes.set(name, { name, colorScheme: null });
    }
    const isRoot = /(^|,)\s*(:root|html)\s*(,|$)/.test(rule.selector);
    if (!isRoot && themeNames.length === 0) return;
    if (isConditional(rule)) return;

    rule.walkDecls((decl) => {
      if (decl.parent !== rule) return;
      if (decl.prop === 'color-scheme') {
        for (const name of themeNames) {
          const theme = themes.get(name);
          if (theme) {
            theme.colorScheme = decl.value;
          }
        }
        return;
      }
      if (!decl.prop.startsWith('--')) return;
      const value = decl.value.replace(/\s+/g, ' ').trim();
      const token = tokens.get(decl.prop) ?? { name: decl.prop, value: '', themes: {} };
      if (themeNames.length === 0) token.value = value;
      for (const name of themeNames) token.themes[name] = value;
      tokens.set(decl.prop, token);
    });
  });

  return { themes: [...themes.values()], tokens: [...tokens.values()] };
}

let cached: CybercoreMeta | null = null;

/** Compiles once per process. The dev server clears it when the SCSS changes. */
export function readCybercoreMeta(
  repoRoot: string,
  warn: (message: string) => void
): CybercoreMeta {
  cached ??= compileMeta(repoRoot, warn);
  return cached;
}

function compileMeta(repoRoot: string, warn: (message: string) => void): CybercoreMeta {
  const scssRoot = resolve(repoRoot, 'src/scss');
  const pkg = JSON.parse(readFileSync(resolve(repoRoot, 'package.json'), 'utf8')) as {
    version: string;
  };

  const bundle = sass.compile(resolve(scssRoot, 'cybercore.scss'), {
    style: 'compressed',
    logger: sass.Logger.silent,
  }).css;
  const bundleClasses = classesOf(bundle);
  const sassOnly = new Set(readManifest().sassOnly);

  const { themes, tokens } = readThemesAndTokens(bundle);
  const tokenNames = new Set(tokens.map((token) => token.name));

  const modules: ModuleMeta[] = [];
  const leading = new Map<string, Set<string>>();
  for (const group of GROUPS) {
    const dir = resolve(scssRoot, group);
    const files = readdirSync(dir).filter((file) => /^_[\w-]+\.scss$/.test(file));
    for (const file of files.sort()) {
      const slug = basename(file, '.scss').slice(1);
      if (slug === 'index') continue;
      const path = resolve(dir, file);
      try {
        const css = sass.compile(path, { logger: sass.Logger.silent }).css;
        const classes = classesOf(css);
        // Shared partials (mixins, placeholders) emit no classes of their own.
        if (classes.length === 0) continue;
        const id = `${group}/${slug}`;
        leading.set(id, leadingClassesOf(css));
        modules.push({
          id,
          group,
          slug,
          classes,
          customProperties: customPropertiesOf(css, tokenNames),
          notes: leadingNotes(readFileSync(path, 'utf8')),
          inBundle: !sassOnly.has(id),
        });
      } catch (error) {
        warn(`cybercore-meta: could not compile ${group}/${file}: ${(error as Error).message}`);
      }
    }
  }

  // A class another module defines is only a visitor here.
  for (const module of modules) {
    module.classes = module.classes.filter(
      (name) =>
        leading.get(module.id)?.has(name) || ![...leading.values()].some((own) => own.has(name))
    );
  }

  // core/_index.scss forwards the layer order, tokens, themes, reset and element defaults:
  // one line loads everything a single component module builds on.
  const coreModules = ['core'];
  const order = /@layer\s+([\w-]+(?:\s*,\s*[\w-]+)+)\s*;/.exec(bundle)?.[1];
  const layers = order?.split(/\s*,\s*/) ?? [];

  return {
    version: pkg.version,
    coreModules,
    layers,
    css: { bytes: Buffer.byteLength(bundle), gzipBytes: gzipSync(bundle).byteLength },
    themes,
    tokens,
    bundleClasses,
    modules,
  };
}

export function cybercoreMeta(repoRoot: string): Plugin {
  return {
    name: 'cybercore-meta',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      const meta = readCybercoreMeta(repoRoot, (message) => this.warn(message));
      return `export default ${JSON.stringify(meta)};`;
    },
    handleHotUpdate({ file, server }) {
      if (!file.includes('/src/scss/')) {
        return;
      }
      cached = null;
      const module = server.moduleGraph.getModuleById(RESOLVED_ID);
      if (module) {
        server.moduleGraph.invalidateModule(module);
      }
    },
  };
}
