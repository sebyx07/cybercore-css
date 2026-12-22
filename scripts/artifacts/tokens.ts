// The tokens as typed values: tokens.json, in the Design Tokens Community Group format 2025.10
// (https://www.designtokens.org/tr/2025.10/format/), and the descriptions editors show.
import { type Rgba, resolveColor, splitTopLevel, toHex } from './color.ts';
import type { Token } from './sources.ts';

type Json = string | number | boolean | Json[] | { [key: string]: Json };
interface Typed {
  type: string;
  value: Json;
  /** What `$value` cannot say: the range of a fluid size, the unit of a bare number. */
  note?: string;
}

export interface DesignToken extends Token {
  path: string[];
  description: string;
  /** Null when the format has no type for the value (`--radius-cyber`). */
  typed: Typed | null;
  /** The CSS with every token it reads worked out: what a page without overrides gets. */
  resolved: string;
}

/** Vendor key of this package in `$extensions`. */
export const EXTENSION = 'io.github.sebyx07.cybercore-css';

// One group per scale in tokens.json: `--space-md` is `space.md`.
const SCALES: Record<string, string> = {
  cyber: 'Palette step. 500 is the hue, lower steps are lighter, higher steps darker.',
  color: 'Semantic colour. Prefer it to a palette step.',
  font: 'Font stack. The fonts are not bundled.',
  'font-weight': 'Font weight.',
  text: 'Font size.',
  leading: 'Line height.',
  tracking: 'Letter spacing.',
  space: 'Spacing.',
  radius: 'Corner radius.',
  clip: 'Cut-corner size.',
  border: 'Border width.',
  'control-height': 'Height of buttons, inputs and other controls.',
  'focus-ring': 'Focus ring.',
  z: 'Stacking order.',
  duration: 'Duration. 0ms under reduced motion.',
  ease: 'Easing curve.',
  transition: 'Duration and easing, for `transition`.',
  glow: 'Box glow, for `box-shadow`. Its blur scales with `--glow-intensity`.',
  'glow-text': 'Text glow, for `text-shadow`. Its blur scales with `--glow-intensity`.',
  noise: 'Noise overlay.',
  scanline: 'Scanline overlay.',
};

// Closer descriptions inside a scale. The longest matching prefix wins.
const ROLES: Record<string, string> = {
  'cyber-void': 'Dark neutral for surfaces, 100 lightest.',
  'cyber-chrome': 'Neutral for text and borders, 100 lightest.',
  'color-bg': 'Surface colour.',
  'color-text': 'Text colour.',
  'color-border': 'Border colour.',
  'color-accent': 'Accent colour or a tint of it. `data-theme` swaps it.',
  'cut-scale': 'Scale of every cut corner: 0 is square, 1 the default.',
  'glow-intensity': 'Scale of every glow: 0 is off, 1 the default.',
};

const EASINGS: Record<string, number[]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

const round = (value: number) => Number(value.toFixed(4));

/** The longest key that is `name` or a dash-separated prefix of it. */
function longestPrefix(name: string, keys: string[]): string | undefined {
  return keys
    .filter((key) => name === key || name.startsWith(`${key}-`))
    .sort((a, b) => b.length - a.length)[0];
}

/** The description of a token, or undefined when its scale has none yet. */
export function describe(token: string): string | undefined {
  const key = longestPrefix(token.slice(2), Object.keys({ ...SCALES, ...ROLES }));
  return key === undefined ? undefined : (ROLES[key] ?? SCALES[key]);
}

/** `--cyber-cyan-500` is cyber.cyan.500, `--color-accent-light` is color.accent-light. */
function pathOf(token: string): string[] {
  const name = token.slice(2);
  const palette = /^cyber-([a-z]+)-(\d+)$/.exec(name);
  if (palette) {
    return ['cyber', palette[1] ?? '', palette[2] ?? ''];
  }
  const scale = longestPrefix(name, Object.keys(SCALES));
  // A token outside the known scales, or named like one, stays at the top level.
  return scale === undefined || scale === name ? [name] : [scale, name.slice(scale.length + 1)];
}

class Resolver {
  readonly #css: Map<string, string>;

  constructor(tokens: Token[]) {
    this.#css = new Map(tokens.map(({ name, css }) => [name, css]));
  }

  /** `css` with every `var()` that names a token replaced by that token's value. */
  expand(css: string): string {
    return css.replace(/var\((--[\w-]+)\)/g, (reference, name: string) => {
      const target = this.#css.get(name);
      return target === undefined ? reference : this.expand(target);
    });
  }

  /** `expand`, with `color-mix()` and `calc()` worked out. */
  resolve(css: string): string {
    const word = (part: string) => {
      const color = this.#color(part);
      const expanded = this.expand(part);
      const length = expanded.startsWith('calc(') ? lengthValue(expanded) : null;
      return color ? colorText(color) : length ? `${length.value}${length.unit}` : expanded;
    };
    return splitTopLevel(css, ',')
      .map((part) => splitTopLevel(part, ' ').map(word).join(' '))
      .join(', ');
  }

  convert(token: Token): Typed | null {
    const { name, css } = token;
    const target = /^var\((--[\w-]+)\)$/.exec(css)?.[1];
    if (target) {
      const aliased = this.#css.get(target);
      const typed = aliased === undefined ? null : this.convert({ name: target, css: aliased });
      return typed && { type: typed.type, value: `{${pathOf(target).join('.')}}` };
    }
    return (
      this.#colorValue(css) ??
      this.#sizeValue(name, css) ??
      timeValue(css) ??
      easingValue(css) ??
      fontValue(name, css) ??
      this.#transitionValue(css) ??
      this.#shadowValue(css)
    );
  }

  #color(css: string): Rgba | null {
    return resolveColor(css, (name) => this.#css.get(name));
  }

  #colorValue(css: string): Typed | null {
    const color = this.#color(css);
    if (!color) {
      return null;
    }
    const [red, green, blue, alpha] = color;
    const components = [round(red), round(green), round(blue)];
    return {
      type: 'color',
      value: { colorSpace: 'srgb', components, alpha: round(alpha), hex: toHex(color) },
    };
  }

  #sizeValue(name: string, css: string): Typed | null {
    const fluid = /^clamp\(([^,()]+),[^,()]+,([^,()]+)\)$/.exec(css);
    if (fluid) {
      const [min = '', max = ''] = [fluid[1]?.trim(), fluid[2]?.trim()];
      const value = lengthValue(max);
      return value && { type: 'dimension', value, note: `Fluid, from ${min} to ${max}.` };
    }
    // A plain length, or one scaled by a token: `calc(12px * var(--cut-scale))`
    const length = /^(-?[\d.]+(px|rem)|calc\(.+\))$/.test(css)
      ? lengthValue(this.expand(css))
      : null;
    if (length) {
      return { type: 'dimension', value: length };
    }
    const em = /^(-?[\d.]+)em$/.exec(css)?.[1];
    if (em) {
      return { type: 'number', value: Number(em), note: 'In em: the format has no em dimension.' };
    }
    if (!/^-?[\d.]+$/.test(css)) {
      return null;
    }
    if (pathOf(name)[0] === 'font-weight') {
      return { type: 'fontWeight', value: Number(css) };
    }
    // `--radius-none: 0` is a length because the rest of its scale is.
    const scale = pathOf(name)[0];
    const inLengths = [...this.#css].some(
      ([other, value]) => pathOf(other)[0] === scale && /^-?[\d.]+(px|rem)$/.test(value)
    );
    return css === '0' && inLengths
      ? { type: 'dimension', value: { value: 0, unit: 'px' } }
      : { type: 'number', value: Number(css) };
  }

  #transitionValue(css: string): Typed | null {
    const [time = '', curve = '', ...rest] = splitTopLevel(css, ' ');
    if (!curve) {
      return null; // One word is no transition, and converting it again would never end
    }
    const timing = this.convert({ name: '--duration', css: time });
    const easing = this.convert({ name: '--ease', css: curve });
    if (timing?.type !== 'duration' || easing?.type !== 'cubicBezier' || rest.length > 0) {
      return null;
    }
    const delay = { value: 0, unit: 'ms' };
    return {
      type: 'transition',
      value: { duration: timing.value, delay, timingFunction: easing.value },
    };
  }

  #shadowValue(css: string): Typed | null {
    const layers: Json[] = [];
    for (const layer of splitTopLevel(css, ',')) {
      const parts = splitTopLevel(layer, ' ');
      if (parts.length < 4) {
        return null; // Two offsets, a blur and a colour at least; one word would never end here
      }
      const color = this.convert({ name: '--color', css: parts.pop() ?? '' });
      const lengths = parts.map((part) => lengthValue(this.expand(part)));
      const [offsetX, offsetY, blur, spread = { value: 0, unit: 'px' }] = lengths;
      if (color?.type !== 'color' || !offsetX || !offsetY || !blur || !spread) {
        return null;
      }
      layers.push({ color: color.value, offsetX, offsetY, blur, spread });
    }
    return layers.length === 0 ? null : { type: 'shadow', value: layers };
  }
}

function colorText(color: Rgba): string {
  const [red, green, blue, alpha] = color;
  const channels = [red, green, blue].map((channel) => Math.round(channel * 255)).join(' ');
  return alpha < 1 ? `rgb(${channels} / ${round(alpha * 100)}%)` : toHex(color);
}

/** `12px`, `1rem`, `0`, or `calc(<length> * <number>)`, which is how the glows scale. */
function lengthValue(css: string): { value: number; unit: string } | null {
  const scaled = /^calc\((.+) \* ([\d.]+)\)$/.exec(css);
  if (scaled) {
    const length = lengthValue(scaled[1] ?? '');
    return length && { ...length, value: round(length.value * Number(scaled[2])) };
  }
  const length = /^(-?[\d.]+)(px|rem)$/.exec(css);
  if (length) {
    return { value: Number(length[1]), unit: length[2] ?? 'px' };
  }
  return css === '0' ? { value: 0, unit: 'px' } : null;
}

function timeValue(css: string): Typed | null {
  const time = /^([\d.]+)(ms|s)$/.exec(css);
  return time && { type: 'duration', value: { value: Number(time[1]), unit: time[2] ?? 'ms' } };
}

function easingValue(css: string): Typed | null {
  const points = /^cubic-bezier\((.+)\)$/.exec(css)?.[1]?.split(',').map(Number) ?? EASINGS[css];
  return points ? { type: 'cubicBezier', value: points } : null;
}

function fontValue(name: string, css: string): Typed | null {
  if (pathOf(name)[0] !== 'font') {
    return null;
  }
  const families = splitTopLevel(css, ',').map((family) => {
    if (family.includes('var(')) {
      throw new Error(`${name}: a font family has to be a name, not ${family}`);
    }
    return family.replaceAll('"', '');
  });
  return { type: 'fontFamily', value: families };
}

export function designTokens(tokens: Token[]): DesignToken[] {
  const resolver = new Resolver(tokens);
  return tokens.map((token) => {
    const typed = resolver.convert(token);
    return {
      ...token,
      path: pathOf(token.name),
      description: [describe(token.name) ?? 'Design token.', typed?.note].filter(Boolean).join(' '),
      typed,
      resolved: resolver.resolve(token.css),
    };
  });
}

/**
 * tokens.json. `$value` is what a page without overrides gets, the largest size of a fluid scale
 * included; `$extensions` keeps the custom property and its CSS. A token the format has no type
 * for is listed in the root `$extensions` instead of being dropped.
 */
export function buildTokensJson(tokens: DesignToken[], version: string): string {
  const root: { [key: string]: Json } = {};
  const untyped: { [key: string]: Json } = {};
  for (const { name, css, path, description, typed } of tokens) {
    if (!typed) {
      untyped[name] = css;
      continue;
    }
    let group = root;
    for (const key of path.slice(0, -1)) {
      group = (group[key] ??= {}) as { [key: string]: Json };
    }
    group[path.at(-1) ?? name] = {
      $type: typed.type,
      $value: typed.value,
      $description: description,
      $extensions: { [EXTENSION]: { property: name, css } },
    };
  }
  const file = {
    $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
    $description: `Design tokens of cybercore-css ${version}`,
    $extensions: { [EXTENSION]: { version, untyped } },
    ...root,
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}
