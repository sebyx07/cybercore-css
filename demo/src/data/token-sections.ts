/** How the token reference groups the custom properties. The search index links into it. */
export interface TokenSection {
  id: string;
  title: string;
  text: string;
  test: RegExp;
}

const CATCH_ALL: TokenSection = {
  id: 'other',
  title: 'Everything else',
  text: 'Layering, sizing and effect strength.',
  test: /./,
};

// First match wins.
export const TOKEN_SECTIONS: TokenSection[] = [
  {
    id: 'palette',
    title: 'Palette',
    text: 'The raw colour scales. Reach for the semantic tokens below first, and for these when you need a specific step.',
    test: /^--cyber-/,
  },
  {
    id: 'semantic',
    title: 'Semantic colours',
    text: 'Surfaces, text and borders by role. These are the tokens a theme usually moves.',
    test: /^--color-/,
  },
  {
    id: 'glow',
    title: 'Glows',
    text: 'Ready-made neon shadows for boxes and text.',
    test: /^--glow-/,
  },
  {
    id: 'type',
    title: 'Type',
    text: 'Font families, the fluid type scale and letter spacing.',
    test: /^--(font|text|tracking|leading)-/,
  },
  {
    id: 'spacing',
    title: 'Spacing',
    text: 'A fluid scale shared by padding, margins and gaps.',
    test: /^--space-/,
  },
  {
    id: 'shape',
    title: 'Borders and radii',
    text: 'Stroke widths and corner shapes.',
    test: /^--(radius|border)-/,
  },
  {
    id: 'motion',
    title: 'Motion',
    text: 'Easing curves and durations behind every transition.',
    test: /^--(ease|duration|transition)-/,
  },
  CATCH_ALL,
];

export function tokenSection(name: string): TokenSection {
  return TOKEN_SECTIONS.find((section) => section.test.test(name)) ?? CATCH_ALL;
}

/** Anchor of a token's row in the reference: `--cyber-cyan-500` is `#token-cyber-cyan-500`. */
export function tokenAnchor(name: string): string {
  return `token-${name.replace(/^--/, '')}`;
}
