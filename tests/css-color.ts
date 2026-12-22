// Resolves the framework's custom properties to real colours, so a test can assert contrast
// instead of trusting a token's name. Understands what the token files use: hex, white / black /
// transparent, `var()` with fallbacks, and `color-mix()` in srgb and oklab.
import postcss from 'postcss';

type Rgb = [red: number, green: number, blue: number];
/** Channels 0-1, not premultiplied. */
type Colour = [...Rgb, alpha: number];

const NAMED: Record<string, Colour> = {
  white: [1, 1, 1, 1],
  black: [0, 0, 0, 1],
  transparent: [0, 0, 0, 0],
};

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (c: number) => Math.min(1, Math.max(0, c));

function toOklab([r, g, b]: Rgb): Rgb {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    clamp(toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    clamp(toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    clamp(toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
  ];
}

/** Splits on commas that are not inside parentheses. */
export function splitArgs(source: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')') depth--;
    else if (i === source.length || (source[i] === ',' && depth === 0)) {
      parts.push(source.slice(start, i).trim());
      start = i + 1;
    }
  }
  return parts;
}

const inner = (value: string) => value.slice(value.indexOf('(') + 1, value.lastIndexOf(')'));

function mix(space: string, first: string, second: string, resolve: (v: string) => Colour): Colour {
  const parse = (part: string) => {
    const percent = /\s([\d.]+)%$/.exec(part);
    return {
      colour: resolve(part.replace(/\s[\d.]+%$/, '')),
      share: percent ? Number(percent[1]) / 100 : null,
    };
  };
  const a = parse(first);
  const b = parse(second);
  const weight = a.share ?? (b.share === null ? 0.5 : 1 - b.share);
  const alpha = a.colour[3] * weight + b.colour[3] * (1 - weight);
  if (alpha === 0) return [0, 0, 0, 0];

  const oklab = space.includes('oklab');
  if (!oklab && !space.includes('srgb')) throw new Error(`Unsupported colour space: ${space}`);
  const enter = (c: Colour): Rgb => (oklab ? toOklab([c[0], c[1], c[2]]) : [c[0], c[1], c[2]]);
  const from = enter(a.colour);
  const to = enter(b.colour);
  // Interpolates premultiplied, as the specification does
  const blended = from.map(
    (channel, i) =>
      (channel * a.colour[3] * weight + (to[i] as number) * b.colour[3] * (1 - weight)) / alpha
  ) as Rgb;
  return [...(oklab ? fromOklab(blended) : blended), alpha];
}

/** Resolves a CSS colour value against a set of custom properties. */
export function resolveColour(value: string, tokens: Map<string, string>): Colour {
  const resolve = (source: string): Colour => {
    const text = source.trim();
    if (text.startsWith('var(')) {
      const [name = '', ...fallback] = splitArgs(inner(text));
      const next = tokens.get(name) ?? fallback.join(', ');
      if (!next) throw new Error(`Undefined custom property: ${name}`);
      return resolve(next);
    }
    if (text.startsWith('color-mix(')) {
      const [space = '', first = '', second = ''] = splitArgs(inner(text));
      return mix(space, first, second, resolve);
    }
    const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(text)?.[1];
    if (hex) {
      const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
      const channel = (at: number) => parseInt(full.slice(at, at + 2), 16) / 255;
      return [channel(0), channel(2), channel(4), 1];
    }
    const named = NAMED[text];
    if (named) return named;
    throw new Error(`Cannot read the colour "${text}"`);
  };
  return resolve(value);
}

function over(top: Colour, bottom: Colour): Colour {
  const blend = (i: 0 | 1 | 2) => top[i] * top[3] + bottom[i] * (1 - top[3]);
  return [blend(0), blend(1), blend(2), 1];
}

const luminance = ([r, g, b]: Colour) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** The colour a stack of layers is seen as, bottom layer first. */
const flatten = (layers: string[], tokens: Map<string, string>): Colour =>
  layers.map((value) => resolveColour(value, tokens)).reduce((bottom, top) => over(top, bottom));

/** WCAG contrast between two stacks of layers, each seen as a whole: an edge and what is beside it. */
export function contrastOf(one: string[], other: string[], tokens: Map<string, string>): number {
  const [high = 0, low = 0] = [one, other]
    .map((layers) => luminance(flatten(layers, tokens)))
    .sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

/**
 * WCAG contrast of `foreground` on a stack of backgrounds, bottom layer first. Translucent layers
 * are composited, so a tint over a surface is measured as it is painted.
 */
export const contrast = (
  foreground: string,
  backgrounds: string[],
  tokens: Map<string, string>
): number => contrastOf([...backgrounds, foreground], backgrounds, tokens);

/**
 * Custom properties in effect on an element that matches `selectors`, in source order (every token
 * rule has the same specificity). `media` names the conditional blocks that apply.
 */
export function tokensFor(
  css: string,
  selectors: string[],
  media: string[] = []
): Map<string, string> {
  const tokens = new Map<string, string>();
  postcss.parse(css).walkDecls(/^--/, (decl) => {
    const rule = decl.parent;
    if (rule?.type !== 'rule' || !rule.selectors.some((s) => selectors.includes(s))) return;
    for (let node = rule.parent as postcss.Node | undefined; node; node = node.parent) {
      if (node.type !== 'atrule') continue;
      const { name, params } = node as postcss.AtRule;
      if (name !== 'layer' && !media.includes(params)) return;
    }
    tokens.set(decl.prop, decl.value);
  });
  return tokens;
}
