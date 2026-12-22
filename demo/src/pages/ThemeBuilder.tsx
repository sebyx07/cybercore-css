import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { NavigationType, useLocation, useNavigationType, useSearchParams } from 'react-router';
import data from 'virtual:cybercore-theme';

import CodeBlock from '../components/CodeBlock';
import CopyButton from '../components/CopyButton';
import PreviewFrame from '../components/PreviewFrame';
import { PRESETS } from '../data/theme-presets';
import { formatRatio } from '../lib/color';
import { titleCase } from '../lib/format';
import { BUNDLE_CSS } from '../lib/stylesheets';
import {
  accentColor,
  accentHue,
  accentNames,
  anchorOf,
  applyFix,
  checkContrast,
  DEFAULT_CONFIG,
  DENSITIES,
  FONTS,
  parseTheme,
  RANGES,
  serializeTheme,
  setHue,
  SURFACES,
  themeCss,
  themeFontsHref,
} from '../lib/theme-config';
import { PENDING, SITE_URL } from '../site';

import type { FontRole, RangeName, ThemeConfig, ThemeFix } from '../lib/theme-config';
import type { CSSProperties, ReactNode } from 'react';

const { source, preview } = data;
const ACCENTS = accentNames(source);
// The hues behind the colour variants and the status colours. Always worth tuning.
const VARIANT_HUES = ['cyan', 'magenta', 'yellow', 'green'];

const RANGE_LABEL: Record<RangeName, string> = {
  glow: 'Glow intensity',
  cut: 'Corner cut',
  radius: 'Corner radius',
};

const FONT_LABEL: Record<FontRole, string> = {
  display: 'Headings and labels',
  body: 'Body text',
  mono: 'Code and readouts',
};

function presetOf(query: string): ThemeConfig {
  return parseTheme(new URLSearchParams(query), source).config;
}

function ThemeBuilder() {
  const [params, setParams] = useSearchParams();
  const { key } = useLocation();
  const navigationType = useNavigationType();
  // The link is read once. After that the controls lead and the URL follows.
  const [link, setLink] = useState(() => parseTheme(params, source));
  const [config, setConfig] = useState(link.config);
  // Null until a control is used. `drag`: by a slider or a colour picker that is still moving.
  const [touched, setTouched] = useState<'drag' | 'once' | null>(null);

  // Another link, or the way back: it names a theme of its own, or none.
  const [visit, setVisit] = useState(key);
  if (key !== visit) {
    setVisit(key);
    if (navigationType !== NavigationType.Replace) {
      const next = parseTheme(params, source);
      setLink(next);
      setConfig(next.config);
      setTouched(null);
    }
  }

  const query = serializeTheme(config);
  const writtenRef = useRef<{ query: string | null; at: number }>({ query: null, at: 0 });
  useEffect(() => {
    if (!touched) {
      writtenRef.current.query = null;
      return;
    }
    if (writtenRef.current.query === query) return;
    const write = () => {
      writtenRef.current = { query, at: Date.now() };
      setParams(query, { replace: true, preventScrollReset: true });
    };
    // At once, so that a reload keeps the change. A drag sends a stream of them, though, and
    // Safari refuses more than 100 new addresses in 30 seconds.
    const wait = touched === 'drag' ? writtenRef.current.at + 350 - Date.now() : 0;
    if (wait <= 0) {
      write();
      return;
    }
    const timer = window.setTimeout(write, wait);
    return () => window.clearTimeout(timer);
  }, [query, touched, setParams]);

  const css = useMemo(() => themeCss(config, source), [config]);
  const checks = useMemo(() => checkContrast(config, source), [config]);
  const fonts = themeFontsHref(config);
  const failing = checks.filter((check) => !check.pass).length;
  const share = `${SITE_URL}/theme-builder/${query ? `?${query}` : ''}`;

  const update = (change: Partial<ThemeConfig>, by: 'drag' | 'once' = 'once') => {
    setTouched(by);
    setConfig((current) => ({ ...current, ...change }));
  };
  const updateHue = (hue: string, hex: string, by: 'drag' | 'once' = 'once') => {
    setTouched(by);
    setConfig((current) => {
      const next = { ...current, hues: { ...current.hues } };
      setHue(next, source, hue, hex);
      return next;
    });
  };

  const hue = accentHue(config, source);
  const custom = config.accent.startsWith('#');
  const tuned = [...new Set([...(hue ? [hue] : []), ...VARIANT_HUES])];

  return (
    <article className="site-wrap site-wide">
      <header className="site-wide__header">
        <h1 className="site-page__title">Theme builder</h1>
        <p className="site-page__lead">
          Turn the dials and real components follow. The address bar holds the theme, so a link
          shares it.
        </p>
        <div className="site-builder__presets" role="group" aria-label="Start from a preset">
          {PRESETS.map((preset) => {
            const theme = presetOf(preset.query);
            return (
              <button
                key={preset.name}
                type="button"
                className="site-preset"
                aria-pressed={serializeTheme(theme) === query}
                onClick={() => update(theme)}
              >
                <span
                  className="site-preset__chip"
                  style={{ background: accentColor(theme, source) }}
                />
                {preset.name}
              </button>
            );
          })}
        </div>
        {link.rejected.length > 0 && !touched && (
          <p className="cyber-alert cyber-alert--warning" role="status">
            This link carried values that are not valid for {link.rejected.join(', ')}. Those
            settings stayed at their defaults.
          </p>
        )}
      </header>

      <div className="site-builder">
        <form
          className="site-builder__controls"
          aria-label="Theme settings"
          onSubmit={(event) => event.preventDefault()}
        >
          <Group title="Accent">
            <div className="site-hues" role="radiogroup" aria-label="Accent hue">
              {ACCENTS.map((name) => (
                <Swatch
                  key={name}
                  name="accent"
                  label={titleCase(name)}
                  color={accentColor({ ...config, accent: name }, source)}
                  checked={config.accent === name}
                  onChange={() => update({ accent: name })}
                />
              ))}
              <Swatch
                name="accent"
                label="Custom"
                color={custom ? config.accent : 'transparent'}
                checked={custom}
                onChange={() => update({ accent: accentColor(config, source) })}
              />
            </div>
            {custom && (
              <ColorField
                label="Accent"
                value={config.accent}
                onChange={(accent, by) => update({ accent }, by)}
              />
            )}
          </Group>

          <Group title="Hue anchors">
            {tuned.map((name) => (
              <ColorField
                key={name}
                label={titleCase(name)}
                value={anchorOf(config, source, name)}
                onChange={(hex, by) => updateHue(name, hex, by)}
                onReset={
                  name in config.hues
                    ? () => updateHue(name, source.tokens[`--cyber-${name}-500`] ?? '')
                    : undefined
                }
              />
            ))}
          </Group>

          <Group title="Surface">
            <div className="site-hues" role="radiogroup" aria-label="Surface">
              {(Object.keys(SURFACES) as ThemeConfig['surface'][]).map((id) => (
                <Swatch
                  key={id}
                  name="surface"
                  label={SURFACES[id].label}
                  color={SURFACES[id].steps?.[1] ?? 'var(--cyber-void-200)'}
                  checked={config.surface === id}
                  onChange={() => update({ surface: id })}
                />
              ))}
            </div>
          </Group>

          <Group title="Shape and light">
            {(Object.keys(RANGES) as RangeName[]).map((name) => (
              <RangeField
                key={name}
                name={name}
                value={config[name]}
                onChange={(value) => update({ [name]: value }, 'drag')}
              />
            ))}
          </Group>

          <Group title="Density">
            <div
              className="cyber-segmented site-builder__density"
              role="radiogroup"
              aria-label="Density"
            >
              {(Object.keys(DENSITIES) as ThemeConfig['density'][]).map((id) => (
                <label key={id} className="cyber-segmented__option">
                  <input
                    type="radio"
                    name="density"
                    value={id}
                    checked={config.density === id}
                    onChange={() => update({ density: id })}
                  />{' '}
                  {DENSITIES[id].label}
                </label>
              ))}
            </div>
          </Group>

          <Group title="Fonts">
            {(Object.keys(FONTS) as FontRole[]).map((role) => (
              <FontField
                key={role}
                role={role}
                value={config[role]}
                onChange={(id) => update({ [role]: id })}
              />
            ))}
          </Group>

          <button
            type="button"
            className="cyber-btn cyber-btn--ghost"
            disabled={query === ''}
            onClick={() => update({ ...DEFAULT_CONFIG, hues: {} })}
          >
            Reset everything
          </button>
        </form>

        <div className="site-builder__stage">
          <PreviewFrame
            className="site-builder__preview"
            title="Theme preview"
            stylesheet={BUNDLE_CSS}
            html={preview}
            css={css}
            fonts={fonts}
          />
        </div>
      </div>

      <div className="site-builder__results">
        <section aria-labelledby="contrast-title">
          <h2 className="site-builder__title" id="contrast-title">
            Contrast
          </h2>
          <p className="site-builder__verdict" role="status">
            {failing === 0
              ? `All ${checks.length} pairs pass WCAG 2.2 AA.`
              : `${failing} of ${checks.length} pairs fail WCAG 2.2 AA.`}
          </p>
          <ul className="site-checks">
            {checks.map((check) => (
              <li key={check.label} className="site-check">
                <span
                  className="site-check__sample"
                  aria-hidden="true"
                  style={{ color: check.foreground, background: check.background }}
                >
                  Aa
                </span>
                <span className="site-check__text">
                  {check.label}
                  <span className="site-check__where">{check.where}</span>
                </span>
                <span className="site-check__ratio">
                  {formatRatio(check.ratio)}
                  <span className="site-check__where">needs {check.min}:1</span>
                </span>
                <span
                  className={
                    check.pass
                      ? 'cyber-badge cyber-badge--green'
                      : 'cyber-badge cyber-badge--magenta'
                  }
                >
                  {check.pass ? 'Pass' : 'Fail'}
                </span>
                {check.fix && (
                  <FixButton
                    fix={check.fix}
                    onFix={() => check.fix && update(applyFix(config, source, check.fix))}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="site-builder__export" aria-labelledby="export-title">
          <h2 className="site-builder__title" id="export-title">
            Take it with you
          </h2>
          {css === '' ? (
            <p className="site-example__text">
              This is the default theme: no CSS needed. Change a setting and the export appears
              here.
            </p>
          ) : (
            <>
              <p className="site-example__text">
                Load this after Cybercore. It is plain CSS and needs no build step.
                {config.cut !== 1 && PENDING && ` Corner cut: ${PENDING}`}
              </p>
              <CodeBlock
                code={`/* Cybercore CSS theme\n   ${share} */\n${css}`}
                language="css"
                title="theme.css"
              />
              <p className="site-example__text">
                Cybercore names its fonts and loads none. This link has every family of the theme
                and takes the place of the one in the install guide.
              </p>
              <CodeBlock
                code={`<link href="${fonts}" rel="stylesheet">`}
                language="html"
                title="Fonts"
              />
            </>
          )}
          <div className="site-builder__share">
            <span className="site-builder__link">{share}</span>
            <CopyButton text={share} label="Copy link to this theme" />
          </div>
        </section>
      </div>
    </article>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="site-builder__group">
      <legend className="site-builder__legend">{title}</legend>
      {children}
    </fieldset>
  );
}

interface SwatchProps {
  name: string;
  label: string;
  color: string;
  checked: boolean;
  onChange: () => void;
}

function Swatch({ name, label, color, checked, onChange }: SwatchProps) {
  return (
    <label className="site-hue">
      <input type="radio" name={name} value={label} checked={checked} onChange={onChange} />
      <span className="site-hue__chip" style={{ background: color }} />
      {label}
    </label>
  );
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string, by: 'drag' | 'once') => void;
  /** Missing while the colour is the framework's own. */
  onReset?: () => void;
}

function ColorField({ label, value, onChange, onReset }: ColorFieldProps) {
  const id = useId();
  // Half-typed text stays in the field until it is a colour.
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !/^#?[\da-f]{6}$/i.test(draft.trim());

  return (
    <div className="site-anchor">
      <input
        type="color"
        className="site-anchor__color"
        aria-label={`${label} colour`}
        value={value}
        onChange={(event) => {
          setDraft(null);
          onChange(event.target.value, 'drag');
        }}
      />
      <label className="site-anchor__name" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        className="cyber-input cyber-input--sm site-anchor__hex"
        value={draft ?? value}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={invalid}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          const digits = /^\s*#?([\da-f]{6})\s*$/i.exec(text)?.[1];
          if (digits) onChange(`#${digits}`, 'once');
        }}
        onBlur={() => setDraft(null)}
      />
      <button
        type="button"
        className="site-anchor__reset"
        disabled={!onReset}
        aria-label={`Reset ${label}`}
        onClick={onReset}
      >
        ↺
      </button>
    </div>
  );
}

interface RangeFieldProps {
  name: RangeName;
  value: number;
  onChange: (value: number) => void;
}

function RangeField({ name, value, onChange }: RangeFieldProps) {
  const id = useId();
  const { min, max } = RANGES[name];
  const text = value === 0 ? 'Off' : `${Math.round(value * 100)}%`;

  return (
    <div className="site-slider">
      <label htmlFor={id}>{RANGE_LABEL[name]}</label>
      <output className="site-slider__value" htmlFor={id}>
        {text}
      </output>
      <input
        id={id}
        type="range"
        className="cyber-range"
        {...RANGES[name]}
        value={value}
        style={{ '--range-value': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        aria-valuetext={text}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}

interface FontFieldProps {
  role: FontRole;
  value: string;
  onChange: (id: string) => void;
}

function FontField({ role, value, onChange }: FontFieldProps) {
  const id = useId();

  return (
    <div className="cyber-field">
      <label className="cyber-field__label" htmlFor={id}>
        {FONT_LABEL[role]}
      </label>
      <select
        id={id}
        className="cyber-select cyber-select--sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(FONTS[role]).map(([option, { label }]) => (
          <option key={option} value={option}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

function FixButton({ fix, onFix }: { fix: ThemeFix; onFix: () => void }) {
  return (
    <button type="button" className="site-check__fix" onClick={onFix}>
      <span className="site-preset__chip" style={{ background: fix.hex }} />
      Lighten {fix.hue} to {fix.hex}
    </button>
  );
}

export default ThemeBuilder;
