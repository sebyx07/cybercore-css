/**
 * Everything the Vite build evaluates ahead of time (see demo/vite/docs-data.ts).
 * Rendering icons and snippets here keeps the icon registry out of the browser
 * bundle: pages receive finished strings.
 */
import { COMPONENT_DOCS } from './components';
import { EFFECT_DOCS } from './effects';
import { UTILITY_DOCS } from './utilities';

import type { DocsBundle } from './types';

export const DOCS_BUNDLE: DocsBundle = {
  docs: { components: COMPONENT_DOCS, effects: EFFECT_DOCS, utilities: UTILITY_DOCS },
};

export { buildEntries } from './entries';
export { HERO_PANEL } from './hero';
export { buildRoutes } from '../routes';
export { FONTS_HREF, SITE_URL, starterPage } from '../site';
export { llmsText } from './llms';
export { heroData, homeData, searchIndex, shellData, templateDocs, themeSource } from './site-data';
export { THEME_PREVIEW } from './theme-preview';
export { WHATS_NEW } from './whats-new';
export { STANDALONE_STYLESHEET, TEMPLATES, templateSource } from './templates';
