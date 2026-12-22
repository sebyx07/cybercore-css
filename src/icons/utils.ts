/**
 * Cyber Icons Utilities
 * Helper functions for rendering and working with icons
 */

import type { IconProps, IconColor, IconVariant, IconDefinition } from './types';
import { hasOwn } from './own';
import { icons, isIconRegistered, getIconDefinition } from './registry';

/**
 * Color map for CSS custom properties, with the default palette for pages without the stylesheet
 */
const COLOR_MAP: Record<IconColor, string> = {
  cyan: 'var(--cyber-cyan-500, #00f0ff)',
  magenta: 'var(--cyber-magenta-500, #ff2a6d)',
  yellow: 'var(--cyber-yellow-500, #fcee0a)',
  green: 'var(--cyber-green-500, #05ffa1)',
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

/** One CSS value: a named colour, or the caller's own up to a `;`, which would start a declaration. */
function colorOf(color: string): string {
  if (hasOwn(COLOR_MAP, color)) return COLOR_MAP[color as IconColor];
  return color.split(';', 1)[0]?.trim() || COLOR_MAP.current;
}

/** The `<svg>` alone: a drawing program puts an XML declaration before it and comments around it. */
function trimSvg(svg: string): string {
  return /<svg\b[^]*<\/svg>/.exec(svg.replace(/<!--[^]*?-->/g, ''))?.[0] ?? svg.trim();
}

/** An `<svg>`: its attributes, where a quoted value may hold a `>`, and what is inside. */
function splitSvg(svg: string): { attributes: string; content: string } | null {
  if (!/^<svg\b/.test(svg) || !svg.endsWith('</svg>')) return null;
  // One quoted value at a time: a single pattern for the whole tag overflows the stack on a huge one
  for (const { 0: found, index } of svg.matchAll(/"[^"]*"?|'[^']*'?|>/g)) {
    if (found !== '>') continue;
    return { attributes: svg.slice(4, index), content: svg.slice(index + 1, -6) };
  }
  return null;
}

/** An attribute: its name, then its value with quotes or without. Reads every character once. */
const ATTRIBUTE = /([^\s"'=/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"']+))?/g;

/**
 * What a `<symbol>` takes over from the `<svg>` of its icon: the SVG 2 presentation attributes that
 * children inherit or that act on the whole drawing, and what they are drawn in. Never an event
 * handler. Left out: `cursor` and `pointer-events`, which draw nothing; `display`, which a symbol
 * ignores; `transform`, which goes on the content (see `turned()`); and those that only act on a
 * gradient stop, a filter step, a mask or a run of text (`stop-color`, `flood-color`, `mask-type`,
 * `baseline-shift`…). In lower case, because HTML reads attribute names in any case.
 */
const DRAWING_ATTRIBUTES = new Set(
  `viewBox preserveAspectRatio xml:space style
  clip-path clip-rule color color-interpolation color-interpolation-filters color-rendering
  direction dominant-baseline fill fill-opacity fill-rule filter font-family font-size
  font-size-adjust font-stretch font-style font-variant font-weight image-rendering letter-spacing
  marker-end marker-mid marker-start mask opacity overflow paint-order shape-rendering stroke
  stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit
  stroke-opacity stroke-width text-anchor text-decoration text-rendering visibility white-space
  word-spacing writing-mode`
    .toLowerCase()
    .split(/\s+/)
);

/** The class, style and accessibility attributes every render helper puts on its `<svg>`. */
function svgAttributes(name: string, variantClass: string, options: Partial<IconProps>): string {
  const { className, 'aria-label': ariaLabel, 'aria-hidden': ariaHidden } = options;

  const classes = ['cyber-icon', `cyber-icon--${name}`, variantClass, className]
    .filter(Boolean)
    .join(' ');
  const size = Number(options.size) || 24;
  const color = colorOf(String(options.color ?? 'current'));
  const style = `width: ${size}px; height: ${size}px; color: ${color};`;
  // An image without a name says nothing: it is hidden, whatever `aria-hidden` asks for
  const a11y =
    ariaHidden || !ariaLabel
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
  return getVariants(name).includes(variant);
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
  return definition ? getIconSvg(definition, variant) : null;
}

/**
 * Render an icon with options
 */
export function renderIcon(name: string, options: Partial<IconProps> = {}): string {
  const definition = getIconDefinition(name);
  if (!definition) {
    console.warn(`[CyberIcons] Icon "${name}" not found in registry`);
    return '';
  }
  return renderIconDef(definition, options);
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
  const variantClass = variant !== 'outline' ? `cyber-icon--${variant}` : '';
  // A function, so a "$&" in the caller's text is not read as a replacement pattern
  return trimSvg(getIconSvg(icon, variant)).replace(
    '<svg',
    () => `<svg ${svgAttributes(icon.name, variantClass, options)}`
  );
}

/**
 * Get SVG string from icon definition (tree-shakeable)
 */
export function getIconSvg(icon: IconDefinition, variant: IconVariant = 'outline'): string {
  const { svg, variants = {} } = icon;
  return (variant !== 'outline' && hasOwn(variants, variant) && variants[variant]) || svg;
}

/**
 * The content with the `transform` of its `<svg>`. That one turns the drawing around its centre; on
 * a `<symbol>` it would turn it around the corner in Chromium and Firefox.
 */
function turned(content: string, transform: string, viewBox = '0 0 24 24'): string {
  const [x = 0, y = 0, width = 0, height = 0] = (
    viewBox.match(/[-+]?[\d.]+(?:e[-+]?\d+)?/gi) ?? []
  ).map(Number);
  const [cx, cy] = [x + width / 2, y + height / 2];
  return `<g transform="translate(${cx} ${cy})"><g ${transform}><g transform="translate(${0 - cx} ${0 - cy})">${content}</g></g></g>`;
}

/**
 * The icon as a `<symbol>`. It keeps the attributes that draw the icon (viewBox, fill, stroke…): a
 * `<use>` does not inherit them from anywhere else.
 */
function symbolOf(name: string, svg: string): string {
  const parts = splitSvg(trimSvg(svg));
  if (!parts) {
    console.warn(`[CyberIcons] Icon "${name}" is not an <svg> element: left out of the sprite`);
    return '';
  }
  const pairs = [...parts.attributes.matchAll(ATTRIBUTE)].map(([pair, key = '']) => ({
    key: key.toLowerCase(),
    pair,
  }));
  const pairOf = (name: string) => pairs.find(({ key }) => key === name)?.pair;
  const own = pairs
    .filter(({ key }) => DRAWING_ATTRIBUTES.has(key) || key.startsWith('xmlns:'))
    .map(({ pair }) => ` ${pair}`)
    .join('');
  const transform = pairOf('transform');
  const content = transform ? turned(parts.content, transform, pairOf('viewbox')) : parts.content;
  return `<symbol id="cyber-icon-${escapeAttribute(name)}"${own}>${content}</symbol>`;
}

/**
 * Create a sprite sheet of all icons (for embedding once in HTML)
 */
export function createSpriteSheet(): string {
  const symbols = Object.entries(icons)
    .map(([name, { svg }]) => symbolOf(name, svg))
    .filter(Boolean)
    .join('\n');

  // Not `display: none`: Chromium and Safari then draw no mask, clip path, filter or gradient of an
  // icon that points to its own <defs>
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position: absolute;" aria-hidden="true">\n${symbols}\n</svg>`;
}

/**
 * Render icon using sprite reference (requires sprite sheet in DOM)
 */
export function renderIconRef(name: string, options: Partial<IconProps> = {}): string {
  // Browsers decode "%20" in a fragment. No encodeURIComponent(): Firefox does not find "é" that way
  const fragment = escapeAttribute(name.replace(/%/g, '%25'));
  return `<svg ${svgAttributes(name, '', options)}>
  <use href="#cyber-icon-${fragment}"/>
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

  // encodeURIComponent() leaves these three, which would end an unquoted url()
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');

  return `data:image/svg+xml,${encoded}`;
}
