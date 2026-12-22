/** The little colour maths the theme builder needs: hex, oklab mixing, WCAG contrast. */

/** Linear-light sRGB, each channel 0 to 1. */
export type LinearRgb = readonly [number, number, number];

const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;

const decode = (encoded: number) =>
  encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
const encode = (linear: number) =>
  linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;

export function parseHex(value: string): LinearRgb | null {
  const digits = HEX.exec(value)?.[1];
  if (!digits) return null;
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  const channel = (index: number) =>
    decode(parseInt(full.slice(index * 2, index * 2 + 2), 16) / 255);
  return [channel(0), channel(1), channel(2)];
}

export function toHex(color: LinearRgb): string {
  return `#${color
    .map((value) =>
      Math.round(encode(Math.min(Math.max(value, 0), 1)) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

// Matrices from the oklab definition (Björn Ottosson, 2020), the ones CSS Color 4 uses.
function toOklab([r, g, b]: LinearRgb): LinearRgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([lightness, a, b]: LinearRgb): LinearRgb {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** `color-mix(in oklab, first <share>, second)`, with the share from 0 to 1. */
export function mixOklab(first: LinearRgb, second: LinearRgb, share: number): LinearRgb {
  const a = toOklab(first);
  const b = toOklab(second);
  const at = (index: 0 | 1 | 2) => a[index] * share + b[index] * (1 - share);
  return fromOklab([at(0), at(1), at(2)]);
}

/** `color-mix(in srgb, first <share>, second)`: mixes the encoded channels. */
export function mixSrgb(first: LinearRgb, second: LinearRgb, share: number): LinearRgb {
  const at = (index: 0 | 1 | 2) =>
    decode(encode(first[index]) * share + encode(second[index]) * (1 - share));
  return [at(0), at(1), at(2)];
}

function luminance([r, g, b]: LinearRgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrast(first: LinearRgb, second: LinearRgb): number {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b) as [
    number,
    number,
  ];
  return (high + 0.05) / (low + 0.05);
}

/** The ratio as people read it. Cut, not rounded: 4.499 must never show as 4.5. */
export function formatRatio(ratio: number): string {
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}
