import { resolve } from 'node:path';

import { runnerImport } from 'vite';

import { auditSnippets } from './audit-snippets.ts';
import { readCybercoreMeta } from './cybercore-meta.ts';
import { staticPages } from './static-pages.ts';
import { templatePages } from './template-pages.ts';

import type { CybercoreMeta } from '../src/lib/meta-types.ts';
import type { Plugin } from 'vite';

/**
 * Evaluates demo/src/data/build.ts with Vite's module runner and serves the
 * result as `virtual:cybercore-*` modules. The docs data files stay ordinary
 * TypeScript, yet the browser gets plain strings, and each page downloads only
 * the slice it shows.
 */

type BuildModule = typeof import('../src/data/build.ts');

let cached: Promise<BuildModule> | null = null;

function loadBuildModule(demoRoot: string): Promise<BuildModule> {
  cached ??= runnerImport<BuildModule>(resolve(demoRoot, 'src/data/build.ts'), {
    root: demoRoot,
    configFile: false,
    logLevel: 'error',
  }).then((result) => result.module);
  return cached;
}

function entriesOf(build: BuildModule, meta: CybercoreMeta) {
  const { docs } = build.DOCS_BUNDLE;
  return [
    ...build.buildEntries('components', docs.components, meta.modules),
    ...build.buildEntries('effects', docs.effects, meta.modules),
    ...build.buildEntries('utilities', docs.utilities, meta.modules),
  ];
}

const SLICES: Record<string, (build: BuildModule, meta: CybercoreMeta) => unknown> = {
  'virtual:cybercore-docs': (build) => build.DOCS_BUNDLE,
  'virtual:cybercore-shell': (build, meta) => build.shellData(entriesOf(build, meta), meta),
  'virtual:cybercore-hero': (build, meta) => build.heroData(entriesOf(build, meta), meta),
  'virtual:cybercore-home': (build, meta) => build.homeData(entriesOf(build, meta), meta),
  'virtual:cybercore-search': (build, meta) => build.searchIndex(entriesOf(build, meta), meta),
  'virtual:cybercore-templates': (build, meta) => build.templateDocs(entriesOf(build, meta)),
  'virtual:cybercore-theme': (build, meta) => ({
    source: build.themeSource(meta),
    preview: build.THEME_PREVIEW,
  }),
};

export function docsData(demoRoot: string, repoRoot: string): Plugin[] {
  const pages = staticPages(repoRoot, async () => {
    const build = await loadBuildModule(demoRoot);
    const meta = readCybercoreMeta(repoRoot, console.warn);
    const entries = entriesOf(build, meta);
    return {
      siteUrl: build.SITE_URL,
      routes: build.buildRoutes(entries),
      llms: build.llmsText(entries, meta),
    };
  });

  const templates = templatePages(repoRoot, async () => {
    const { STANDALONE_STYLESHEET, TEMPLATES, templateSource } = await loadBuildModule(demoRoot);
    return {
      stylesheet: STANDALONE_STYLESHEET,
      files: TEMPLATES.map(({ slug }) => ({ slug, source: templateSource(slug) })),
    };
  });

  const data: Plugin = {
    name: 'cybercore-docs-data',
    resolveId(id) {
      return id in SLICES ? `\0${id}` : null;
    },
    async load(id) {
      const slice = id.startsWith('\0') ? SLICES[id.slice(1)] : undefined;
      if (!slice) {
        return null;
      }
      const build = await loadBuildModule(demoRoot);
      const meta = readCybercoreMeta(repoRoot, (message) => this.warn(message));
      return `export default ${JSON.stringify(slice(build, meta))};`;
    },
    // Outside the root and read by the module runner, so nothing else watches them.
    configureServer(server) {
      server.watcher.add(resolve(repoRoot, 'examples/templates'));
    },
    // Fills the %PLACEHOLDERS% in index.html from src/site.ts, so the page
    // loads the very font link the install guide tells people to copy.
    async transformIndexHtml(html) {
      const build = await loadBuildModule(demoRoot);
      return html
        .replaceAll('%FONTS_HREF%', build.FONTS_HREF)
        .replaceAll('%SITE_URL%', build.SITE_URL);
    },
    // Warns when a docs snippet uses a class the framework does not define.
    // Set CYBERCORE_STRICT_SNIPPETS=1 to fail the build instead.
    async buildStart() {
      const build = await loadBuildModule(demoRoot);
      const meta = readCybercoreMeta(repoRoot, (message) => this.warn(message));
      const problems = auditSnippets(
        build.DOCS_BUNDLE.docs,
        {
          'home hero panel': build.HERO_PANEL,
          'starter page': build.starterPage(),
          'theme builder preview': build.THEME_PREVIEW,
          'home news': build.WHATS_NEW.map(({ preview }) =>
            'html' in preview ? preview.html : ''
          ).join('\n'),
          ...Object.fromEntries(
            build.TEMPLATES.map(({ slug, html }) => [`templates/${slug}`, html])
          ),
        },
        meta
      );
      if (problems.length === 0) {
        return;
      }
      const message = `Docs snippets use classes the framework does not define:\n  ${problems.join('\n  ')}`;
      if (process.env.CYBERCORE_STRICT_SNIPPETS) {
        this.error(message);
      }
      this.warn(message);
    },
    handleHotUpdate({ file, server }) {
      const isData =
        file.includes('/demo/src/data/') ||
        file.includes('/examples/templates/') ||
        file.endsWith('/demo/src/site.ts') ||
        file.endsWith('/demo/src/routes.ts');
      if (!isData && !file.includes('/src/scss/')) {
        return;
      }
      if (isData) {
        cached = null;
      }
      for (const id of Object.keys(SLICES)) {
        const module = server.moduleGraph.getModuleById(`\0${id}`);
        if (module) {
          server.moduleGraph.invalidateModule(module);
        }
      }
      // Also for a stylesheet, which could swap in place: the pages hold a copy of its tokens,
      // classes and properties.
      server.ws.send({ type: 'full-reload' });
    },
  };

  return [data, templates, pages];
}
