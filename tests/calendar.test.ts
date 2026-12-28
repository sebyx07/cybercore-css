import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';
import { compileModule } from './sass';

const css = compileModule('components/calendar');
const core = compileModule('core');
const THEMES = ['cyan', 'magenta', 'acid', 'amber', 'violet', 'ice', 'scarlet'];
const HUES = ['magenta', 'yellow', 'green'];

/** The declarations of the rules that list this selector, outside any media query or in the named one. */
function declarations(selector: string, media = ''): Record<string, string> {
  const found: Record<string, string> = {};
  postcss.parse(css).walkRules((rule) => {
    const parent = rule.parent?.type === 'atrule' ? (rule.parent as postcss.AtRule) : undefined;
    const query = parent && parent.name !== 'layer' ? `${parent.name} ${parent.params}` : '';
    if (!rule.selectors.includes(selector) || !(media ? query.includes(media) : query === ''))
      return;
    rule.walkDecls((declaration) => {
      found[declaration.prop] = declaration.value;
    });
  });
  return found;
}

describe('cyber-calendar', () => {
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-calendar')).toMatchObject({
      '--calendar-color': 'var(--color-accent)',
    });
  });

  it.each(HUES)('%s changes the accent and nothing else', (colour) => {
    expect(declarations(`.cyber-calendar--${colour}`)).toEqual({
      '--calendar-color': `var(--cyber-${colour}-500)`,
    });
  });

  const ON = ':is([aria-pressed=true], :checked)';
  // On the link or button itself, or on the input in a label: what takes the focus says it is today
  const TODAY = ':is([aria-current=date], :has(> [aria-current=date]))';

  it('fills the days between the first and the last selected one, in every pair of weeks', () => {
    const band = {
      background:
        'color-mix(in srgb, var(--calendar-color, var(--color-accent)) 16%, var(--color-bg-primary))',
      'border-color': 'var(--calendar-color, var(--color-accent))',
      '--color-text-muted': 'var(--color-text-secondary)',
    };
    for (const cells of [
      `td:has(${ON}) ~ td:has(~ td ${ON})`, // both in this week
      `tr:has(${ON}) ~ tr td:has(~ td ${ON})`, // from an earlier week
      `tr:has(~ tr ${ON}) td:has(${ON}) ~ td`, // to a later week
      `tr:has(${ON}) ~ tr:has(~ tr ${ON}) td`, // a whole week in between
    ]) {
      expect(declarations(`.cyber-calendar--range ${cells}`), cells).toEqual(band);
    }
  });

  it.each(THEMES)('keeps days of another month readable in a period, theme %s', (theme) => {
    const tokens = tokensFor(core, [':root', `[data-theme=${theme}]`]);
    const band = declarations(`.cyber-calendar--range td:has(${ON}) ~ td:has(~ td ${ON})`);
    if (band['--color-text-muted']) tokens.set('--color-text-muted', band['--color-text-muted']);
    const { color = '' } = declarations('.cyber-calendar__day--outside');
    for (const hue of ['--color-accent', ...HUES.map((name) => `--cyber-${name}-500`)]) {
      tokens.set('--calendar-color', `var(${hue})`);
      expect(contrast(color, [band['background'] ?? ''], tokens), hue).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the border of a band on every day, so that no week grows when it shows', () => {
    expect(declarations('.cyber-calendar--range td')).toEqual({
      'border-block': '1px solid transparent',
    });
    expect(declarations('.cyber-calendar--range td', 'forced-colors')).toEqual({
      'border-color': 'Canvas',
    });
  });

  it('keeps the native input over the day instead of removing it', () => {
    const input = declarations('.cyber-calendar__day input');
    expect(input).toMatchObject({ position: 'absolute', inset: '0', opacity: '0%' });
    expect(input).not.toHaveProperty('display');
    expect(input).not.toHaveProperty('appearance');
  });

  it('shows focus on a day that is a link or button, and on one around an input', () => {
    for (const state of [':focus-visible', ':has(:focus-visible)']) {
      expect(declarations(`.cyber-calendar__day${state}`)['outline']).toMatch(
        /solid var\(--focus-ring-color/
      );
    }
  });

  it('tells today, a selected day and a closed day apart without colour', () => {
    const day = '.cyber-calendar__day';
    expect(declarations(`${day}${TODAY}::after`)).toHaveProperty('background-image');
    expect(declarations(`${day}${TODAY}`, 'forced-colors')).toEqual({
      border: '2px solid',
    });
    const chosen = `${day}:is([aria-pressed=true], :has(:checked))`;
    expect(declarations(`${chosen}::before`)).toHaveProperty('background-color');
    expect(declarations(chosen, 'forced-colors')).toMatchObject({
      '--calendar-color': 'Highlight',
      color: 'HighlightText',
    });
    expect(
      declarations(`${day}:is(:disabled, [aria-disabled=true], :has(:disabled))`)
    ).toMatchObject({ 'text-decoration': 'line-through' });
  });

  it('draws at most four marks for events', () => {
    expect(declarations('.cyber-calendar__events')['width']).toBe(
      'calc(min(var(--calendar-events, 1), 4) * 0.375rem - 0.125rem)'
    );
  });
});
