import { contrast, mixOklab, mixSrgb, parseHex, toHex } from './color';

import type { LinearRgb } from './color';
import type { ThemeSource } from './site-types';

/**
 * The theme builder's state and everything derived from it: the URL that
 * carries it, the CSS it exports and the contrast it is judged by. No DOM in
 * here, so tests/demo-theme-config.test.ts can hold it to its promises.
 */

export const SURFACES = {
  void: { label: 'Void', steps: null },
  abyss: {
    label: 'Abyss',
    steps: ['#1d3450', '#122033', '#0f1c2c', '#0c1725', '#08101b', '#040810'],
  },
  ember: {
    label: 'Ember',
    steps: ['#432a2e', '#2a1a1d', '#231518', '#1c1114', '#140b0e', '#0a0507'],
  },
  moss: {
    label: 'Moss',
    steps: ['#23382d', '#15221b', '#121d17', '#0f1813', '#0a110d', '#050906'],
  },
  oled: {
    label: 'Black',
    steps: ['#2c2e36', '#1c1e25', '#131419', '#0a0b0e', '#000000', '#000000'],
  },
} as const satisfies Record<string, { label: string; steps: readonly string[] | null }>;

/** Which `--cyber-void-*` steps a surface sets, lightest first. */
const SURFACE_STEPS = ['100', '200', '300', '400', '500', '700'];

export const DENSITIES = {
  compact: { label: 'Compact', scale: 0.75 },
  normal: { label: 'Normal', scale: 1 },
  roomy: { label: 'Roomy', scale: 1.25 },
} as const;

interface FontOption {
  label: string;
  /** Family list for the token. Null keeps the framework's own. */
  stack: string | null;
  /** Family and axes for Google Fonts. Null: a font of the system. */
  google: string | null;
}

// Cybercore names these four and loads none of them.
const ORBITRON = 'Orbitron:wght@400;500;600;700;800;900';
const RAJDHANI = 'Rajdhani:wght@400;500;600;700';
const EXO_2 = 'Exo+2:wght@300;400;500;600;700';
const JETBRAINS_MONO = 'JetBrains+Mono:wght@400;500;600';

export const FONTS = {
  display: {
    rajdhani: { label: 'Rajdhani', stack: null, google: RAJDHANI },
    orbitron: { label: 'Orbitron', stack: '"Orbitron", system-ui, sans-serif', google: ORBITRON },
    oxanium: {
      label: 'Oxanium',
      stack: '"Oxanium", system-ui, sans-serif',
      google: 'Oxanium:wght@400;500;600;700;800',
    },
    'chakra-petch': {
      label: 'Chakra Petch',
      stack: '"Chakra Petch", system-ui, sans-serif',
      google: 'Chakra+Petch:wght@400;500;600;700',
    },
    tektur: {
      label: 'Tektur',
      stack: '"Tektur", system-ui, sans-serif',
      google: 'Tektur:wght@400;500;600;700;800',
    },
    system: { label: 'System', stack: 'system-ui, sans-serif', google: null },
  },
  body: {
    'exo-2': { label: 'Exo 2', stack: null, google: EXO_2 },
    rajdhani: { label: 'Rajdhani', stack: '"Rajdhani", system-ui, sans-serif', google: RAJDHANI },
    'ibm-plex-sans': {
      label: 'IBM Plex Sans',
      stack: '"IBM Plex Sans", system-ui, sans-serif',
      google: 'IBM+Plex+Sans:wght@400;500;600;700',
    },
    'space-grotesk': {
      label: 'Space Grotesk',
      stack: '"Space Grotesk", system-ui, sans-serif',
      google: 'Space+Grotesk:wght@400;500;600;700',
    },
    system: { label: 'System', stack: 'system-ui, sans-serif', google: null },
  },
  mono: {
    'jetbrains-mono': { label: 'JetBrains Mono', stack: null, google: JETBRAINS_MONO },
    'share-tech-mono': {
      label: 'Share Tech Mono',
      stack: '"Share Tech Mono", ui-monospace, monospace',
      google: 'Share+Tech+Mono',
    },
    'ibm-plex-mono': {
      label: 'IBM Plex Mono',
      stack: '"IBM Plex Mono", ui-monospace, monospace',
      google: 'IBM+Plex+Mono:wght@400;500;600',
    },
    system: { label: 'System', stack: 'ui-monospace, monospace', google: null },
  },
} as const satisfies Record<string, Record<string, FontOption>>;

export type FontRole = keyof typeof FONTS;

/** Sliders: what a value multiplies, and the range the page and the URL accept. */
export const RANGES = {
  glow: { min: 0, max: 2, step: 0.1 },
  cut: { min: 0, max: 2, step: 0.25 },
  radius: { min: 0, max: 4, step: 0.5 },
} as const;

export type RangeName = keyof typeof RANGES;

export interface ThemeConfig {
  /** What leads: a framework theme, a hue, or a colour of one's own as `#rrggbb`. */
  accent: string;
  /** Changed 500 anchors by hue, as `#rrggbb`. */
  hues: Record<string, string>;
  surface: keyof typeof SURFACES;
  density: keyof typeof DENSITIES;
  glow: number;
  cut: number;
  radius: number;
  display: string;
  body: string;
  mono: string;
}

export const DEFAULT_CONFIG: ThemeConfig = {
  accent: 'cyan',
  hues: {},
  surface: 'void',
  density: 'normal',
  glow: 1,
  cut: 1,
  radius: 1,
  display: 'rajdhani',
  body: 'exo-2',
  mono: 'jetbrains-mono',
};

/** Hues that have a scale, in the framework's order. */
export function hueNames(source: ThemeSource): string[] {
  return Object.keys(source.tokens).flatMap((name) => {
    const hue = /^--cyber-([a-z]+)-500$/.exec(name)?.[1];
    return hue && hue !== 'void' && hue !== 'chrome' ? [hue] : [];
  });
}

/** Accents with a name: the framework's themes first, then hues no theme uses. */
export function accentNames(source: ThemeSource): string[] {
  return [...new Set([...Object.keys(source.accents), ...hueNames(source)])];
}

/** The hue whose anchor moves the accent, when a palette hue stands behind it. */
export function accentHue(config: ThemeConfig, source: ThemeSource): string | null {
  return hueNames(source).includes(config.accent) ? config.accent : null;
}

/** The accent as `#rrggbb`, with the theme applied. */
export function accentColor(config: ThemeConfig, source: ThemeSource): string {
  const color = resolveColor('var(--color-accent)', themeTokens(config, source), source);
  return color ? toHex(color) : '#000000';
}

export function anchorOf(config: ThemeConfig, source: ThemeSource, hue: string): string {
  return config.hues[hue] ?? source.tokens[`--cyber-${hue}-500`] ?? '#000000';
}

// ------------------------------------------------------------
// URL
// ------------------------------------------------------------

// Without the `#`, which would start the fragment.
const HEX_PARAM = /^[\da-f]{6}$/i;

function has<T extends object>(options: T, key: string): key is Extract<keyof T, string> {
  return Object.keys(options).includes(key);
}

export interface ParsedTheme {
  config: ThemeConfig;
  /** Parameters this page knows whose value it refused. */
  rejected: string[];
}

/**
 * Reads a shared theme. The query string is untrusted: every value has to be
 * on a list, a six-digit hex colour or a number in range, or the default stands.
 * What comes out is safe to print into a stylesheet.
 */
export function parseTheme(params: URLSearchParams, source: ThemeSource): ParsedTheme {
  const config: ThemeConfig = { ...DEFAULT_CONFIG, hues: {} };
  const rejected: string[] = [];
  const hues = hueNames(source);

  const read = (name: string, accept: (value: string) => boolean) => {
    const value = params.get(name);
    if (value !== null && !accept(value)) rejected.push(name);
  };

  read('accent', (value) => {
    if (accentNames(source).includes(value)) config.accent = value;
    else if (HEX_PARAM.test(value)) config.accent = `#${value.toLowerCase()}`;
    else return false;
    return true;
  });
  for (const hue of hues) {
    read(hue, (value) => {
      if (!HEX_PARAM.test(value)) return false;
      setHue(config, source, hue, `#${value}`);
      return true;
    });
  }
  read('surface', (value) => {
    if (!has(SURFACES, value)) return false;
    config.surface = value;
    return true;
  });
  read('density', (value) => {
    if (!has(DENSITIES, value)) return false;
    config.density = value;
    return true;
  });
  for (const name of Object.keys(RANGES) as RangeName[]) {
    read(name, (value) => {
      const { min, max, step } = RANGES[name];
      const number = /^\d(\.\d{1,2})?$/.test(value) ? Number(value) : NaN;
      if (!(number >= min && number <= max)) return false;
      config[name] = Number((Math.round(number / step) * step).toFixed(2));
      return true;
    });
  }
  for (const role of Object.keys(FONTS) as FontRole[]) {
    read(role, (value) => {
      if (!has(FONTS[role], value)) return false;
      config[role] = value;
      return true;
    });
  }
  return { config, rejected };
}

/** Records a changed anchor, or forgets it when it is the framework's own value again. */
export function setHue(config: ThemeConfig, source: ThemeSource, hue: string, hex: string): void {
  const value = hex.toLowerCase();
  if (value === source.tokens[`--cyber-${hue}-500`]?.toLowerCase()) delete config.hues[hue];
  else config.hues[hue] = value;
}

/** The query string of a theme: only what differs from the default. */
export function serializeTheme(config: ThemeConfig): string {
  const params = new URLSearchParams();
  for (const name of ['accent', 'surface', 'density', 'glow', 'cut', 'radius'] as const) {
    if (config[name] !== DEFAULT_CONFIG[name]) {
      params.set(name, String(config[name]).replace('#', ''));
    }
  }
  for (const [hue, value] of Object.entries(config.hues)) params.set(hue, value.slice(1));
  for (const role of Object.keys(FONTS) as FontRole[]) {
    if (config[role] !== DEFAULT_CONFIG[role]) params.set(role, config[role]);
  }
  return params.toString();
}

// ------------------------------------------------------------
// CSS
// ------------------------------------------------------------

type Declarations = Record<string, string>;

// How the framework derives a step from its anchor (abstracts/_tokens.scss, $shade-mix).
// The hand-tuned steps do not follow a changed anchor by themselves, so a theme restates them.
const SHADES = {
  100: '20%, white',
  200: '40%, white',
  300: '60%, white',
  400: '80%, white',
  600: '80%, black',
  700: '62%, black',
  800: '45%, black',
  900: '30%, black',
} as const;

function fontOption(role: FontRole, id: string): FontOption {
  const options: Record<string, FontOption> = FONTS[role];
  return options[id] ?? { label: id, stack: null, google: null };
}

/** The accent's three tokens: the framework theme's own, a hue's steps, or mixed from a colour. */
function accentTokens(source: ThemeSource, accent: string): Declarations {
  if (accent.startsWith('#')) {
    return {
      '--color-accent': accent,
      '--color-accent-light': `color-mix(in oklab, var(--color-accent) ${SHADES[300]})`,
      '--color-accent-dark': `color-mix(in oklab, var(--color-accent) ${SHADES[700]})`,
    };
  }
  return (
    source.accents[accent] ?? {
      '--color-accent': `var(--cyber-${accent}-500)`,
      '--color-accent-light': `var(--cyber-${accent}-300)`,
      '--color-accent-dark': `var(--cyber-${accent}-700)`,
    }
  );
}

/** Every token the theme sets on `:root`, in the order the export prints them. */
export function themeTokens(config: ThemeConfig, source: ThemeSource): Declarations {
  const tokens: Declarations = {};

  for (const [hue, value] of Object.entries(config.hues)) {
    tokens[`--cyber-${hue}-500`] = value;
    for (const [step, mix] of Object.entries(SHADES)) {
      const name = `--cyber-${hue}-${step}`;
      if (source.tokens[name]?.startsWith('#')) {
        tokens[name] = `color-mix(in oklab, var(--cyber-${hue}-500) ${mix})`;
      }
    }
  }
  if (config.accent !== DEFAULT_CONFIG.accent) {
    Object.assign(tokens, accentTokens(source, config.accent));
  }

  SURFACES[config.surface].steps?.forEach((value, index) => {
    tokens[`--cyber-void-${SURFACE_STEPS[index] ?? ''}`] = value;
  });

  if (config.glow !== 1) tokens['--glow-intensity'] = String(config.glow);
  if (config.cut !== 1) tokens['--cut-scale'] = String(config.cut);

  const scale = (pattern: RegExp, factor: number) => {
    for (const [name, value] of Object.entries(source.tokens)) {
      if (pattern.test(name)) tokens[name] = scaleLength(value, factor);
    }
  };
  if (config.radius !== 1) scale(/^--radius-(sm|md|lg|xl|2xl)$/, config.radius);
  if (config.density !== 'normal') {
    const factor = DENSITIES[config.density].scale;
    scale(/^--space-/, factor);
    // Controls move half as far as the space around them, so targets stay comfortable.
    scale(/^--control-height-/, 1 + (factor - 1) / 2);
  }

  for (const role of Object.keys(FONTS) as FontRole[]) {
    const { stack } = fontOption(role, config[role]);
    if (stack) tokens[`--font-${role}`] = stack;
  }
  return tokens;
}

function scaleLength(value: string, factor: number): string {
  const simple = /^(\d*\.?\d+)(px|rem)?$/.exec(value);
  if (!simple) return `calc(${value} * ${factor})`;
  const scaled = Number((Number(simple[1]) * factor).toFixed(4));
  return scaled === 0 ? '0' : `${scaled}${simple[2] ?? ''}`;
}

/** The theme as a stylesheet to load after the framework. Empty for the default theme. */
export function themeCss(config: ThemeConfig, source: ThemeSource): string {
  const tokens = Object.entries(themeTokens(config, source));
  if (tokens.length === 0) return '';
  return `:root {\n${tokens.map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}`;
}

/**
 * The Google Fonts stylesheet with every family the theme uses, in place of the one from the
 * install guide. `.cyber-nav__brand` asks for Orbitron whatever the theme says.
 */
export function themeFontsHref(config: ThemeConfig): string {
  const chosen = (['body', 'mono', 'display'] as const).map(
    (role) => fontOption(role, config[role]).google
  );
  const families = new Set([ORBITRON, ...chosen].filter((family) => family !== null));
  return `https://fonts.googleapis.com/css2?${[...families].map((family) => `family=${family}`).join('&')}&display=swap`;
}

// ------------------------------------------------------------
// Contrast
// ------------------------------------------------------------

/** A CSS colour with the theme applied. Follows `var()` and `color-mix()` in oklab and sRGB. */
export function resolveColor(
  value: string,
  overrides: Declarations,
  source: ThemeSource,
  depth = 0
): LinearRgb | null {
  if (depth > 8) return null;
  if (value === 'white') return [1, 1, 1];
  if (value === 'black') return [0, 0, 0];

  const variable = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  if (variable) {
    const next = overrides[variable] ?? source.tokens[variable];
    return next === undefined ? null : resolveColor(next, overrides, source, depth + 1);
  }
  const mix = /^color-mix\(in (oklab|srgb), (.+) (\d+)%, (.+)\)$/.exec(value);
  if (mix?.[2] && mix[4]) {
    const first = resolveColor(mix[2], overrides, source, depth + 1);
    const second = resolveColor(mix[4], overrides, source, depth + 1);
    const blend = mix[1] === 'srgb' ? mixSrgb : mixOklab;
    return first && second && blend(first, second, Number(mix[3]) / 100);
  }
  return parseHex(value);
}

interface Check {
  label: string;
  /** What to look at in the preview. */
  where: string;
  text: string;
  /** Every colour it lies on or next to. The lowest contrast counts. */
  on: string[];
  /** WCAG 2.2 AA minimum: 4.5 for text, 3 for large text and control boundaries. */
  min: 4.5 | 3;
  /** The hue to change when it fails. Null: the surface is the only lever. */
  hue: 'accent' | 'cyan' | 'magenta' | 'yellow' | 'green' | null;
}

const PAGE = 'var(--color-bg-primary)';
const PANEL = 'var(--color-bg-secondary)';
/** Inputs, and what is pressed or selected. */
const FILL = 'var(--color-bg-tertiary)';
/** Toasts and tooltips. */
const RAISED = 'var(--color-bg-elevated)';

/** The fills a component puts under text in their own colour. tests/demo-theme-config.test.ts compares. */
export const ownTints = (color: string) => ({
  badge: `color-mix(in srgb, ${color} 14%, ${PAGE})`,
  pressedTool: `color-mix(in srgb, ${color} 12%, ${PAGE})`,
  selectedTab: `color-mix(in srgb, ${color} 12%, ${PANEL})`,
});
const onPanelsAndTints = (token: string) => [
  PANEL,
  RAISED,
  ...Object.values(ownTints(`var(${token})`)),
];

const CHECKS: Check[] = [
  {
    label: 'Accent on the page',
    where: 'Links, ghost buttons, headings',
    text: '--color-accent',
    on: [PAGE],
    min: 4.5,
    hue: 'accent',
  },
  {
    label: 'Accent on panels and tints',
    where: 'Card titles, badges, tabs, pressed buttons',
    text: '--color-accent',
    on: onPanelsAndTints('--color-accent'),
    min: 4.5,
    hue: 'accent',
  },
  {
    label: 'Label on the accent',
    where: 'Filled buttons',
    text: '--color-text-on-accent',
    on: ['var(--color-accent)'],
    min: 4.5,
    hue: 'accent',
  },
  {
    label: 'Focus ring',
    where: 'Buttons, fields and tabs, on Tab',
    text: '--color-accent',
    on: [PAGE, PANEL],
    min: 3,
    hue: 'accent',
  },
  {
    label: 'Danger on panels and tints',
    where: 'Errors, magenta badges, tabs and toasts',
    text: '--color-danger',
    on: onPanelsAndTints('--color-danger'),
    min: 4.5,
    hue: 'magenta',
  },
  {
    label: 'Warning on panels and tints',
    where: 'Alerts, yellow badges, tabs and toasts',
    text: '--color-warning',
    on: onPanelsAndTints('--color-warning'),
    min: 4.5,
    hue: 'yellow',
  },
  {
    label: 'Success on panels and tints',
    where: 'Status, green badges, tabs and toasts',
    text: '--color-success',
    on: onPanelsAndTints('--color-success'),
    min: 4.5,
    hue: 'green',
  },
  {
    label: 'Info on panels and tints',
    where: 'Notices, cyan badges, tabs and toasts',
    text: '--color-info',
    on: onPanelsAndTints('--color-info'),
    min: 4.5,
    hue: 'cyan',
  },
  {
    label: 'Body text',
    where: 'Paragraphs, inputs, tooltips',
    text: '--color-text-primary',
    on: [PAGE, PANEL, FILL, RAISED],
    min: 4.5,
    hue: null,
  },
  {
    label: 'Secondary text',
    where: 'Hints, captions, toasts',
    text: '--color-text-secondary',
    on: [FILL, RAISED],
    min: 4.5,
    hue: null,
  },
  {
    label: 'Control borders',
    where: 'Inputs and switches',
    text: '--color-border-strong',
    on: [PAGE, PANEL, FILL],
    min: 3,
    hue: null,
  },
];

/** Set `hue` to `hex`. `accent` is the accent itself, for one without a palette hue. */
export interface ThemeFix {
  hue: string;
  hex: string;
}

export function applyFix(config: ThemeConfig, source: ThemeSource, fix: ThemeFix): ThemeConfig {
  if (fix.hue === 'accent') return { ...config, accent: fix.hex };
  const next = { ...config, hues: { ...config.hues } };
  setHue(next, source, fix.hue, fix.hex);
  return next;
}

export interface CheckResult {
  label: string;
  where: string;
  min: number;
  ratio: number;
  pass: boolean;
  foreground: string;
  background: string;
  /** When it fails: what to change, and its nearest lighter colour that passes. */
  fix: ThemeFix | null;
}

export function checkContrast(config: ThemeConfig, source: ThemeSource): CheckResult[] {
  const measure = (check: Check, overrides: Declarations) => {
    const foreground = resolveColor(`var(${check.text})`, overrides, source);
    if (!foreground) return null;
    const pairs = check.on.flatMap((color) => {
      const background = resolveColor(color, overrides, source);
      return background
        ? [{ foreground, background, ratio: contrast(foreground, background) }]
        : [];
    });
    return pairs.sort((a, b) => a.ratio - b.ratio)[0] ?? null;
  };
  const overrides = themeTokens(config, source);
  const targetOf = (check: Check) =>
    check.hue === 'accent' ? (accentHue(config, source) ?? 'accent') : check.hue;

  // Lightens the colour in small steps until every check that depends on it passes.
  const suggestFix = (hue: string): ThemeFix | null => {
    const start = parseHex(
      hue === 'accent' ? accentColor(config, source) : anchorOf(config, source, hue)
    );
    if (!start) return null;
    const dependent = CHECKS.filter((check) => targetOf(check) === hue);
    for (let share = 0.98; share >= 0; share -= 0.02) {
      const fix = { hue, hex: toHex(mixOklab(start, [1, 1, 1], share)) };
      const candidate = themeTokens(applyFix(config, source, fix), source);
      if (dependent.every((check) => (measure(check, candidate)?.ratio ?? 0) >= check.min)) {
        return fix;
      }
    }
    return null;
  };

  return CHECKS.flatMap((check) => {
    const measured = measure(check, overrides);
    if (!measured) return [];
    const pass = measured.ratio >= check.min;
    const target = targetOf(check);
    return [
      {
        label: check.label,
        where: check.where,
        min: check.min,
        ratio: measured.ratio,
        pass,
        foreground: toHex(measured.foreground),
        background: toHex(measured.background),
        fix: pass || !target ? null : suggestFix(target),
      },
    ];
  });
}
