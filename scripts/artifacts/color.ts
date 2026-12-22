// Resolves the colour syntax the tokens use (hex, white, black, transparent, var(), color-mix())
// to sRGB, the way a browser does: CSS Color 5 `color-mix()`, premultiplied, in srgb or oklab.

/** Red, green, blue and alpha, each 0 to 1. */
export type Rgba = [red: number, green: number, blue: number, alpha: number];

type Triple = [number, number, number];

const KEYWORDS: Record<string, Rgba> = {
  white: [1, 1, 1, 1],
  black: [0, 0, 0, 1],
  transparent: [0, 0, 0, 0],
};

/** Splits on a separator outside parentheses and quotes. */
export function splitTopLevel(value: string, separator: ',' | ' '): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let part = '';
  for (const char of value) {
    if (char === '"') {
      quoted = !quoted;
    } else if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    }
    if (char === separator && depth === 0 && !quoted) {
      parts.push(part.trim());
      part = '';
    } else {
      part += char;
    }
  }
  return [...parts, part.trim()].filter((entry) => entry !== '');
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (c: number) => Math.min(1, Math.max(0, c));

// Matrices: https://bottosson.github.io/posts/oklab/
function toOklab([red, green, blue]: Triple): Triple {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([lightness, a, b]: Triple): Triple {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const identity = (triple: Triple) => triple;
const SPACES: Record<string, { to: typeof toOklab; from: typeof fromOklab }> = {
  srgb: { to: identity, from: identity },
  oklab: { to: toOklab, from: fromOklab },
};

function parseHex(hex: string): Rgba | null {
  const digits = hex.length < 5 ? hex.replace(/./g, '$&$&') : hex;
  if (digits.length !== 6 && digits.length !== 8) {
    return null;
  }
  const at = (index: number) => parseInt(digits.slice(index, index + 2), 16) / 255;
  return [at(0), at(2), at(4), digits.length === 8 ? at(6) : 1];
}

/** `A 20%, B`: the colours and their normalised weights, plus what a sum under 100% leaves. */
function mix(args: string[], lookup: (name: string) => string | undefined): Rgba | null {
  const [method = '', ...entries] = args;
  const space = SPACES[method.replace(/^in\s+/, '')];
  const stops = entries.map((entry) => {
    const weight = /(?:^|\s)([\d.]+)%(?:\s|$)/.exec(entry);
    return {
      color: resolveColor(weight ? entry.replace(weight[0], ' ').trim() : entry, lookup),
      weight: weight ? Number(weight[1]) / 100 : undefined,
    };
  });
  const [first, second] = stops;
  if (!space || !first?.color || !second?.color || stops.length !== 2) {
    return null;
  }
  const p1 = first.weight ?? (second.weight === undefined ? 0.5 : 1 - second.weight);
  const p2 = second.weight ?? 1 - p1;
  const total = p1 + p2;
  if (total === 0) {
    return null;
  }

  const [r1, g1, b1, alpha1] = first.color;
  const [r2, g2, b2, alpha2] = second.color;
  const from = space.to([r1, g1, b1]);
  const to = space.to([r2, g2, b2]);
  const w1 = (p1 / total) * alpha1;
  const w2 = (p2 / total) * alpha2;
  const alpha = w1 + w2;
  if (alpha === 0) {
    return [0, 0, 0, 0];
  }
  const at = (index: 0 | 1 | 2) => (from[index] * w1 + to[index] * w2) / alpha;
  const [red, green, blue] = space.from([at(0), at(1), at(2)]);
  return [clamp(red), clamp(green), clamp(blue), alpha * Math.min(1, total)];
}

/** The sRGB value of a colour, or null when `css` is not one this file reads. */
export function resolveColor(
  css: string,
  lookup: (name: string) => string | undefined
): Rgba | null {
  const value = css.trim();
  const reference = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  if (reference) {
    const target = lookup(reference);
    return target === undefined ? null : resolveColor(target, lookup);
  }
  const hex = /^#([\da-f]{3,8})$/i.exec(value)?.[1];
  if (hex) {
    return parseHex(hex);
  }
  const mixed = /^color-mix\((.*)\)$/.exec(value)?.[1];
  if (mixed) {
    return mix(splitTopLevel(mixed, ','), lookup);
  }
  return KEYWORDS[value] ?? null;
}

/** `#rrggbb`, without the alpha: the fallback form the design token format defines. */
export function toHex([red, green, blue]: Rgba): string {
  const byte = (c: number) =>
    Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${byte(red)}${byte(green)}${byte(blue)}`;
}
