/**
 * Builds the small data slices each page imports (shapes in lib/site-types.ts).
 * Runs at build time inside demo/vite/docs-data.ts, never in the browser.
 */
import { icons } from '../../../src/icons/registry';
import { buildRoutes } from '../routes';

import { toTile } from './entries';
import { HERO_PANEL } from './hero';
import { icon } from './icon';
import { TEMPLATES } from './templates';
import { tokenAnchor, tokenSection } from './token-sections';

import type { CybercoreMeta } from '../lib/meta-types';
import type {
  HeroData,
  HomeData,
  SearchItem,
  SearchKind,
  ShellData,
  TemplateDoc,
  ThemeSource,
} from '../lib/site-types';
import type { ModuleEntry } from './types';

const iconRow = (names: string[]) => names.map((name) => icon(name, 32)).join('');

// The tiles on the home page, in order. A slug without docs or outside the
// default bundle is skipped: the home page runs on the CDN build alone.
const HOME_GALLERY = [
  'buttons',
  'cards',
  'inputs',
  'hud',
  'terminal',
  'tabs',
  'progress',
  'timeline',
  'stepper',
  'chip',
  'tables',
  'alerts',
];

// The accents and surfaces a theme is most likely to move.
const SWATCHES = [
  '--color-accent',
  '--color-accent-light',
  '--cyber-cyan-500',
  '--cyber-magenta-500',
  '--cyber-yellow-500',
  '--cyber-green-500',
  '--color-bg-primary',
  '--color-bg-secondary',
  '--color-text-primary',
  '--color-text-secondary',
];

export function shellData(entries: ModuleEntry[], meta: CybercoreMeta): ShellData {
  return {
    version: meta.version,
    themes: meta.themes.map((theme) => theme.name),
    routes: buildRoutes(entries),
    modules: entries.map(({ group, slug, name }) => ({ group, slug, name })),
  };
}

export function heroData(entries: ModuleEntry[], meta: CybercoreMeta): HeroData {
  // The hero says "behind one <link> tag": only what the default bundle holds counts.
  const count = (group: string) =>
    entries.filter((entry) => entry.group === group && entry.module?.inBundle).length;
  return {
    panel: HERO_PANEL,
    counts: {
      components: count('components'),
      effects: count('effects'),
      icons: Object.keys(icons).length,
      tokens: meta.tokens.length,
      templates: TEMPLATES.length,
    },
  };
}

export function homeData(entries: ModuleEntry[], meta: CybercoreMeta): HomeData {
  const tokenNames = new Set(meta.tokens.map((token) => token.name));
  return {
    iconSample: iconRow(['terminal', 'chip', 'shield', 'signal', 'lock', 'eye', 'zap', 'globe']),
    chartSample: iconRow(['chart-line', 'chart-bar', 'chart-pie', 'database', 'table']),
    gzipBytes: meta.css.gzipBytes,
    layers: meta.layers,
    swatches: SWATCHES.filter((name) => tokenNames.has(name)),
    gallery: HOME_GALLERY.flatMap((slug) => {
      const entry = entries.find(
        (candidate) => candidate.group === 'components' && candidate.slug === slug
      );
      return entry?.doc && entry.module?.inBundle ? [toTile(entry)] : [];
    }),
  };
}

const MODULE_KIND: Record<ModuleEntry['group'], SearchKind> = {
  components: 'component',
  effects: 'effect',
  utilities: 'utility',
};

const PAGES: Pick<SearchItem, 'title' | 'hint' | 'to' | 'keywords'>[] = [
  { title: 'Home', hint: 'Start page', to: '/', keywords: 'index cybercore' },
  {
    title: 'Getting started',
    hint: 'Install and write a first page',
    to: '/docs',
    keywords: 'setup quickstart docs',
  },
  {
    title: 'Install',
    hint: 'npm, jsDelivr, unpkg',
    to: '/docs#install',
    keywords: 'cdn link integrity sri package',
  },
  {
    title: 'Fonts',
    hint: 'Rajdhani, Exo 2, JetBrains Mono, Orbitron',
    to: '/docs#fonts',
    keywords: 'google typography',
  },
  {
    title: 'Build from Sass',
    hint: 'Everything, or single modules',
    to: '/docs#sass',
    keywords: 'scss import use',
  },
  {
    title: 'Cascade layers',
    hint: 'How your CSS wins',
    to: '/docs#layers',
    keywords: 'override specificity architecture',
  },
  {
    title: 'For coding agents',
    hint: 'llms.txt, the reference in one file',
    to: '/docs#agents',
    keywords: 'llms.txt llms-full.txt llm.txt ai assistant prompt',
  },
  {
    title: 'Theming and tokens',
    hint: 'Themes, overrides, every token',
    to: '/docs/theming',
    keywords: 'custom properties variables data-theme dark colours colors',
  },
  {
    title: 'Theme builder',
    hint: 'Tune a theme, export CSS',
    to: '/theme-builder',
    keywords: 'customise customize contrast generator accent palette colours colors',
  },
  {
    title: 'Templates',
    hint: 'Complete pages to copy',
    to: '/templates',
    keywords: 'starter layout examples pages',
  },
  {
    title: 'Components',
    hint: 'All components',
    to: '/components',
    keywords: 'gallery index',
  },
  { title: 'Effects', hint: 'All effects', to: '/effects', keywords: 'gallery index animation' },
  {
    title: 'Utilities',
    hint: 'All utility classes',
    to: '/utilities',
    keywords: 'gallery index helpers',
  },
  { title: 'Icons', hint: 'Search the SVG set', to: '/icons', keywords: 'svg gallery' },
];

export function searchIndex(entries: ModuleEntry[], meta: CybercoreMeta): SearchItem[] {
  return [
    ...PAGES.map((page) => ({ kind: 'page' as const, ...page })),
    ...entries.map((entry) => ({
      kind: MODULE_KIND[entry.group],
      title: entry.name,
      hint: entry.summary,
      to: `/${entry.group}/${entry.slug}`,
      keywords: [entry.slug, ...(entry.module?.classes ?? [])].join(' '),
    })),
    ...TEMPLATES.map((template) => ({
      kind: 'template' as const,
      title: template.name,
      hint: template.summary,
      to: `/templates/${template.slug}`,
      keywords: `${template.slug} template page layout`,
    })),
    ...meta.tokens.map((token) => ({
      kind: 'token' as const,
      title: token.name,
      hint: token.value.length > 48 ? tokenSection(token.name).title : token.value,
      to: `/docs/theming#${tokenAnchor(token.name)}`,
      keywords: tokenSection(token.name).title.toLowerCase(),
    })),
    ...Object.values(icons).map((definition) => ({
      kind: 'icon' as const,
      title: definition.name,
      hint: definition.description,
      to: `/icons?q=${encodeURIComponent(definition.name)}`,
      keywords: `${definition.category} ${definition.tags.join(' ')}`.toLowerCase(),
    })),
  ];
}

/** Templates joined with the component modules their markup uses. */
export function templateDocs(entries: ModuleEntry[]): TemplateDoc[] {
  return TEMPLATES.map((template) => {
    const used = new Set(
      [...template.html.matchAll(/class="([^"]*)"/g)].flatMap((match) =>
        (match[1] ?? '').split(/\s+/)
      )
    );
    return {
      ...template,
      uses: entries
        .filter(
          (entry) =>
            entry.group === 'components' && entry.module?.classes.some((name) => used.has(name))
        )
        .map(({ slug, name }) => ({ slug, name })),
    };
  });
}

const THEME_TOKENS = /^--(cyber|color|space|radius|control-height)-/;

export function themeSource(meta: CybercoreMeta): ThemeSource {
  return {
    tokens: Object.fromEntries(
      meta.tokens
        .filter((token) => THEME_TOKENS.test(token.name))
        .map((token) => [token.name, token.value])
    ),
    accents: Object.fromEntries(
      meta.themes.map(({ name }) => [
        name,
        Object.fromEntries(
          meta.tokens
            .filter((token) => /^--color-accent(-light|-dark)?$/.test(token.name))
            .flatMap((token) => {
              const value = token.themes[name];
              return value === undefined ? [] : [[token.name, value]];
            })
        ),
      ])
    ),
  };
}
