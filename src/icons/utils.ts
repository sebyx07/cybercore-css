/**
 * Cyber Icons Utilities
 * Helper functions for rendering and working with icons
 */

import type { IconProps, IconColor, IconVariant, IconDefinition } from './types';
import { icons, isIconRegistered, getIconDefinition } from './registry';

/**
 * Color map for CSS custom properties
 */
const COLOR_MAP: Record<IconColor, string> = {
  cyan: 'var(--cyber-cyan-500, #00f0ff)',
  magenta: 'var(--cyber-magenta-500, #ff00aa)',
  yellow: 'var(--cyber-yellow-500, #f0ff00)',
  green: 'var(--cyber-green-500, #00ff88)',
  current: 'currentColor',
};

/** Makes a caller's string safe inside a double-quoted attribute: the result is used as HTML. */
function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** The class, style and accessibility attributes every render helper puts on its `<svg>`. */
function svgAttributes(name: string, variantClass: string, options: Partial<IconProps>): string {
  const {
    size = 24,
    color = 'current',
    className = '',
    'aria-label': ariaLabel,
    'aria-hidden': ariaHidden = !ariaLabel,
  } = options;

  const classes = ['cyber-icon', `cyber-icon--${name}`, variantClass, className]
    .filter(Boolean)
    .join(' ');
  const colorValue = COLOR_MAP[color] || color;
  const style = `width: ${size}px; height: ${size}px; color: ${colorValue};`;
  const a11y = ariaHidden
    ? 'aria-hidden="true"'
    : `aria-label="${escapeAttribute(String(ariaLabel))}" role="img"`;

  return `class="${escapeAttribute(classes)}" style="${escapeAttribute(style)}" ${a11y}`;
}

/**
 * Check if an icon exists in the registry
 */
export function iconExists(name: string): boolean {
  return isIconRegistered(name);
}

/**
 * Check if an icon has a specific variant
 */
export function hasVariant(name: string, variant: IconVariant): boolean {
  const definition = getIconDefinition(name);
  if (!definition) return false;
  if (variant === 'outline') return true; // Default variant always exists
  return !!definition.variants?.[variant];
}

/**
 * Get available variants for an icon
 */
export function getVariants(name: string): IconVariant[] {
  const definition = getIconDefinition(name);
  if (!definition) return [];

  const variants: IconVariant[] = ['outline']; // Default always available
  if (definition.variants) {
    if (definition.variants.solid) variants.push('solid');
    if (definition.variants.duotone) variants.push('duotone');
    if (definition.variants.glitch) variants.push('glitch');
  }
  return variants;
}

/**
 * Get the raw SVG string for an icon
 * @param name Icon name
 * @param variant Optional variant (default: 'outline')
 */
export function getIcon(name: string, variant: IconVariant = 'outline'): string | null {
  const definition = getIconDefinition(name);
  if (!definition) return null;

  // Return requested variant or fall back to default
  if (variant === 'outline' || !definition.variants?.[variant]) {
    return definition.svg;
  }

  return definition.variants[variant] ?? definition.svg;
}

/**
 * Render an icon with options
 */
export function renderIcon(name: string, options: Partial<IconProps> = {}): string {
  const { variant = 'outline' } = options;

  const svg = getIcon(name, variant);
  if (!svg) {
    console.warn(`[CyberIcons] Icon "${name}" not found in registry`);
    return '';
  }

  const variantClass = variant !== 'outline' ? `cyber-icon--${variant}` : '';
  // A function, so a "$&" in the caller's text is not read as a replacement pattern
  return svg.replace('<svg', () => `<svg ${svgAttributes(name, variantClass, options)}`).trim();
}

/**
 * Render an icon from its definition (tree-shakeable)
 * Use this with direct icon imports for optimal bundle size
 *
 * @example
 * import { renderIconDef } from 'cybercore-css/icons';
 * import { terminal } from 'cybercore-css/icons/defs/tech';
 *
 * const html = renderIconDef(terminal, { size: 24, color: 'cyan' });
 */
export function renderIconDef(icon: IconDefinition, options: Partial<IconProps> = {}): string {
  const { variant = 'outline' } = options;

  // Get SVG for requested variant
  let svg: string;
  if (variant === 'outline' || !icon.variants?.[variant]) {
    svg = icon.svg;
  } else {
    svg = icon.variants[variant] ?? icon.svg;
  }

  const variantClass = variant !== 'outline' ? `cyber-icon--${variant}` : '';
  // A function, so a "$&" in the caller's text is not read as a replacement pattern
  return svg
    .replace('<svg', () => `<svg ${svgAttributes(icon.name, variantClass, options)}`)
    .trim();
}

/**
 * Get SVG string from icon definition (tree-shakeable)
 */
export function getIconSvg(icon: IconDefinition, variant: IconVariant = 'outline'): string {
  if (variant === 'outline' || !icon.variants?.[variant]) {
    return icon.svg;
  }
  return icon.variants[variant] ?? icon.svg;
}

/**
 * Create a sprite sheet of all icons (for embedding once in HTML)
 */
export function createSpriteSheet(): string {
  const symbols = Object.entries(icons)
    .map(([name, def]) => {
      // The symbol keeps the icon's own attributes (viewBox, fill, stroke…): a <use> does not
      // inherit them from anywhere else
      return def.svg
        .trim()
        .replace(/^<svg\b([^>]*)>/, (_tag, attributes: string) => {
          const own = attributes.replace(/\s(xmlns|width|height)="[^"]*"/g, '');
          return `<symbol id="cyber-icon-${name}"${own}>`;
        })
        .replace(/<\/svg>$/, '</symbol>');
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" style="display: none;">\n${symbols}\n</svg>`;
}

/**
 * Render icon using sprite reference (requires sprite sheet in DOM)
 */
export function renderIconRef(name: string, options: Partial<IconProps> = {}): string {
  return `<svg ${svgAttributes(name, '', options)}>
  <use href="#cyber-icon-${escapeAttribute(name)}"/>
</svg>`;
}

/**
 * Get icon as data URI (for CSS background-image, etc.)
 */
export function getIconDataUri(name: string, color?: string): string | null {
  let svg = getIcon(name);
  if (!svg) return null;

  // Replace currentColor if a specific color is provided
  if (color) {
    const safeColor = escapeAttribute(color);
    svg = svg.replace(/currentColor/g, () => safeColor);
  }

  // Encode for data URI
  const encoded = encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22');

  return `data:image/svg+xml,${encoded}`;
}
