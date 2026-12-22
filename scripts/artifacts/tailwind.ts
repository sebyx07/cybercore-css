// A Tailwind CSS v4 theme that maps the tokens onto Tailwind's theme variable namespaces
// (https://tailwindcss.com/docs/theme#theme-variable-namespaces). Plain CSS: no Tailwind needed
// to build it, and nothing changes for users without Tailwind.
import type { DesignToken } from './tokens.ts';

// Scales Tailwind names exactly as Cybercore does. They have to be mapped even where the values
// agree: both write `--text-sm` or `--radius-md` on `:root` in the layer `theme`, so without this
// file Tailwind's defaults would replace the tokens every component reads.
const SAME_NAME = ['font', 'font-weight', 'text', 'leading', 'tracking', 'radius', 'ease'];

/** The Tailwind theme variable for a token, or null when no documented namespace fits. */
export function themeVariable({ name, path, typed }: DesignToken): string | null {
  const [scale = ''] = path;
  const rest = name.slice(scale.length + 3);
  if (SAME_NAME.includes(scale)) {
    return name;
  }
  if (scale === 'cyber') {
    return `--color-${name.slice(2)}`; // bg-cyber-cyan-500
  }
  if (scale === 'color') {
    return `--color-cyber-${rest}`; // text-cyber-accent
  }
  if (scale === 'space') {
    return `--spacing-cyber-${rest}`; // p-cyber-md; a bare `md` would also change max-w-md
  }
  if (typed?.type === 'shadow') {
    // shadow-glow-cyan, text-shadow-glow-cyan
    return scale === 'glow-text' ? `--text-shadow-glow-${rest}` : `--shadow-glow-${rest}`;
  }
  return null;
}

export function buildTailwindTheme(tokens: DesignToken[]): string {
  const lines = tokens.flatMap((token) => {
    const variable = themeVariable(token);
    return variable ? [`  ${variable}: var(${token.name});`] : [];
  });
  return `/* Cybercore tokens as a Tailwind CSS v4 theme. Import it after Tailwind:
 *
 *   @layer reset, base, theme, components, utilities;
 *   @import "cybercore-css";
 *   @import "tailwindcss/theme.css" layer(theme);
 *   @import "tailwindcss/utilities.css" layer(utilities);
 *   @import "cybercore-css/tailwind.css";
 *
 * inline: utilities read the Cybercore token itself, so data-theme and overrides reach them.
 * reference: Tailwind does not write these variables, which would replace the tokens or make
 * them refer to themselves.
 */
@theme inline reference {
${lines.join('\n')}
}
`;
}
