import {
  cdnSnippet,
  CHANGELOG_URL,
  CHARTS_URL,
  FONTS_SNIPPET,
  NPM_INSTALL,
  PENDING,
  REPO_URL,
  SITE_DESCRIPTION,
  SITE_URL,
} from '../site';

import { GROUP_LABEL } from './entries';
import { TEMPLATE_LIST } from './template-list';
import { MODULES_SINCE_1_0, THEMES_SINCE_1_0 } from './unreleased';

import type { ModuleEntry, ModuleGroup } from './types';
import type { CybercoreMeta } from '../lib/meta-types';

const GROUPS: ModuleGroup[] = ['components', 'effects', 'utilities'];

function section(group: ModuleGroup, entries: ModuleEntry[]): string {
  const lines = entries
    .filter((entry) => entry.group === group)
    .map((entry) => {
      const classes = entry.module?.classes.map((name) => `.${name}`).join(' ') ?? '';
      const bundle =
        entry.module && !entry.module.inBundle
          ? ` (not in the default stylesheet, load dist/modules/${entry.module.id}.min.css)`
          : '';
      const needs = PENDING && MODULES_SINCE_1_0.has(`${group}/${entry.slug}`) ? ` ${PENDING}` : '';
      return `- [${entry.name}](${SITE_URL}/${group}/${entry.slug}/)${bundle}: ${entry.summary}${needs}\n  Classes: ${classes}`;
    });
  return `## ${GROUP_LABEL[group]}\n\n${lines.join('\n')}`;
}

/**
 * llms.txt, written at build time from the same data as the pages, so the
 * class lists in it are the classes the compiled CSS really has.
 */
export function llmsText(entries: ModuleEntry[], meta: CybercoreMeta): string {
  return `# Cybercore CSS

> ${SITE_DESCRIPTION}

Version ${meta.version}. All classes start with \`cyber-\` and follow block__element--modifier naming.
Cascade layers, lowest priority first: ${meta.layers.join(', ')}. Unlayered CSS overrides all of them.
${meta.themes.length > 0 ? `Themes, set with \`<html data-theme="…">\`: ${meta.themes.map((theme) => theme.name).join(', ')}.${PENDING ? ` ${[...THEMES_SINCE_1_0].join(', ')}: ${PENDING}` : ''}\n` : ''}
## Install

\`\`\`bash
${NPM_INSTALL}
\`\`\`

\`\`\`html
${cdnSnippet('jsdelivr')}
\`\`\`

Fonts (Orbitron, Rajdhani, Exo 2, JetBrains Mono):

\`\`\`html
${FONTS_SNIPPET}
\`\`\`

Sass, in a bundler: \`@use "cybercore-css";\` or one module: \`@use "cybercore-css/scss/components/buttons";\`
Sass CLI: \`sass --pkg-importer=node\` with \`@use "pkg:cybercore-css";\`
${PENDING ? `\ndist/modules/: ${PENDING}\n` : ''}
## Docs

- [Getting started](${SITE_URL}/docs/)
- [Theming and tokens](${SITE_URL}/docs/theming/): ${meta.tokens.length} custom properties
- [Icons](${SITE_URL}/icons/): \`import { renderIcon } from 'cybercore-css/icons'\`
- [Theme builder](${SITE_URL}/theme-builder/): writes a theme as CSS custom properties, with WCAG contrast checks
- [Changelog](${CHANGELOG_URL})
- [Source](${REPO_URL})
- [cybercore-charts](${CHARTS_URL}): SVG charts in the same palette

## Templates

Complete pages, HTML plus the stylesheet link, no script and no extra CSS. The HTML of each is at \`<url>page.html\`.${PENDING ? `\n${PENDING}` : ''}

${TEMPLATE_LIST.map((template) => `- [${template.name}](${SITE_URL}/templates/${template.slug}/): ${template.summary}`).join('\n')}

${GROUPS.map((group) => section(group, entries)).join('\n\n')}
`;
}
