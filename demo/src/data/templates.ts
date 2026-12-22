/// <reference types="vite/client" />
import { cdnSnippet } from '../site';

import { TEMPLATE_LIST } from './template-list';

import type { TemplateInfo } from './template-list';

// The standalone files are the only copy of the markup.
const FILES = import.meta.glob<string>('../../../examples/templates/*.html', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** How a file in examples/templates loads the framework: the local build. */
export const STANDALONE_STYLESHEET = '<link rel="stylesheet" href="../../dist/cybercore.css">';

/** The file as it is on disk. */
export function templateSource(slug: string): string {
  const source = FILES[`../../../examples/templates/${slug}.html`];
  if (source === undefined) {
    throw new Error(`examples/templates/${slug}.html is listed in template-list.ts but missing`);
  }
  if (!source.includes(STANDALONE_STYLESHEET)) {
    throw new Error(`examples/templates/${slug}.html must contain ${STANDALONE_STYLESHEET}`);
  }
  return source;
}

/** Every template with the page people copy: the CDN link in place of the local one. */
export const TEMPLATES: (TemplateInfo & { html: string })[] = TEMPLATE_LIST.map((template) => ({
  ...template,
  html: templateSource(template.slug).replace(STANDALONE_STYLESHEET, cdnSnippet('jsdelivr')),
}));
