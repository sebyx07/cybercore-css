import type { ModuleGroup } from '../data/types';
import type { RouteMeta } from '../routes';

/**
 * Shapes of the small virtual modules demo/vite/docs-data.ts serves. Each page
 * imports only the slice it shows: the full docs data is large and belongs to
 * the documentation pages alone.
 */

/** `virtual:cybercore-shell`: what the header, footer and sidebar need on every page. */
export interface ShellData {
  version: string;
  /** Theme names the framework declares with `[data-theme]`. */
  themes: string[];
  routes: RouteMeta[];
  modules: { group: ModuleGroup; slug: string; name: string }[];
}

/** One card in a gallery of modules. */
export interface ModuleTile {
  /** Route of the module's page. */
  path: string;
  name: string;
  summary: string;
  /** Markup rendered as the preview. Missing until the module has docs. */
  thumbnail?: string;
  classCount: number;
}

/** `virtual:cybercore-hero`: the first screen of the home page. Part of the entry chunk. */
export interface HeroData {
  /** Markup of the console next to the headline. */
  panel: string;
  counts: {
    components: number;
    effects: number;
    icons: number;
    tokens: number;
    templates: number;
  };
}

/** `virtual:cybercore-home`: everything below the first screen. */
export interface HomeData {
  /** A row of icon SVGs. */
  iconSample: string;
  chartSample: string;
  gzipBytes: number;
  layers: string[];
  /** Tokens the theme swatches show. */
  swatches: string[];
  gallery: ModuleTile[];
}

export type SearchKind =
  'page' | 'component' | 'effect' | 'utility' | 'template' | 'token' | 'icon';

/** `virtual:cybercore-search`: one row of the command palette. */
export interface SearchItem {
  kind: SearchKind;
  title: string;
  /** Short context shown next to the title: a summary, a value, a category. */
  hint: string;
  /** Route to open, with query and anchor. */
  to: string;
  /** Extra words that should find it: class names, icon tags. Lower case. */
  keywords: string;
}

/** `virtual:cybercore-templates` */
export interface TemplateDoc {
  slug: string;
  name: string;
  summary: string;
  /** What to look at, one short sentence each. */
  notes: string[];
  /** The complete file as people copy it, with the CDN link in place. */
  html: string;
  /** Component modules the page uses. */
  uses: { slug: string; name: string }[];
}

/** What the theme builder scales, overrides and checks. */
export interface ThemeSource {
  /** Token name to the value declared on `:root`. */
  tokens: Record<string, string>;
  /** Theme name to the accent tokens its `[data-theme]` block sets. */
  accents: Record<string, Record<string, string>>;
}

/** `virtual:cybercore-theme` */
export interface ThemeBuilderData {
  source: ThemeSource;
  /** Markup the themes are previewed on. */
  preview: string;
}
