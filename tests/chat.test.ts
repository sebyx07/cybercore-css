import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { contrast, tokensFor } from './css-color';
import { compileModule } from './sass';

const css = compileModule('components/chat');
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

describe('cyber-chat', () => {
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-chat')).toMatchObject({ '--chat-color': 'var(--color-accent)' });
  });

  it.each(['magenta', 'yellow', 'green'])('%s changes the accent and nothing else', (colour) => {
    expect(declarations(`.cyber-chat--${colour}`)).toEqual({
      '--chat-color': `var(--cyber-${colour}-500)`,
    });
  });

  it.each(['magenta', 'yellow', 'green'])('%s works on one message as well', (colour) => {
    expect(declarations(`.cyber-chat__message--${colour}`)).toEqual({
      '--chat-color': `var(--cyber-${colour}-500)`,
    });
  });

  it('opens the log at its last message, without script', () => {
    // A reversed column scrolls from its end. The list is one child, so its order stays.
    expect(declarations('.cyber-chat__log')).toMatchObject({
      display: 'flex',
      'flex-direction': 'column-reverse',
      overflow: 'auto',
    });
  });

  it('gives the log what a chat with a height has left, so the composer stays in view', () => {
    expect(declarations('.cyber-chat')).toMatchObject({ 'flex-direction': 'column' });
    expect(declarations('.cyber-chat__log')).toMatchObject({
      flex: '1 1 auto',
      'min-height': '0',
      'max-height': 'var(--chat-height, 26rem)',
    });
  });

  // A plain link takes its colour from --color-link, whatever the colour of the message is
  it.each(THEMES)('keeps a link in a message readable, theme %s', (theme) => {
    for (const bubble of [
      '.cyber-chat__bubble',
      '.cyber-chat__message--out > .cyber-chat__bubble',
    ]) {
      const own = declarations(bubble);
      const tokens = tokensFor(core, [':root', `[data-theme=${theme}]`]);
      if (own['--color-link']) tokens.set('--color-link', own['--color-link']);
      for (const hue of ['--color-accent', ...HUES.map((name) => `--cyber-${name}-500`)]) {
        tokens.set('--chat-color', `var(${hue})`);
        expect(
          contrast('var(--color-link)', [own['--frame-bg'] ?? ''], tokens),
          `${bubble}, ${hue}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('breaks a long word instead of pushing the messages out of the log', () => {
    expect(declarations('.cyber-chat__log > *')).toMatchObject({
      'grid-template-columns': 'minmax(0, 1fr)',
    });
    for (const part of ['notice', 'title', 'bubble']) {
      expect(declarations(`.cyber-chat__${part}`), part).toMatchObject({
        'overflow-wrap': 'anywhere',
      });
    }
  });

  it('moves the text of an attachment below its icon before it breaks a word', () => {
    expect(declarations('.cyber-chat__attachment')).toMatchObject({
      'flex-wrap': 'wrap',
      'overflow-wrap': 'break-word',
    });
    expect(declarations('.cyber-chat__attachment > :not(svg)')).toEqual({
      flex: '1 1 min-content',
      'min-width': '0',
    });
  });

  it('pulls the ring of the log inside: the box clips what sticks out', () => {
    expect(declarations('.cyber-chat__log:focus-visible')).toMatchObject({
      'outline-offset': '-2px',
    });
  });

  it('prints the whole log', () => {
    expect(declarations('.cyber-chat__log', 'print')).toEqual({
      'max-height': 'none',
      overflow: 'visible',
    });
  });

  it('sends the typing signal in steps, slower than three times a second, and stands still under reduced motion', () => {
    const signal = '.cyber-chat__typing::after';
    const { animation } = declarations(signal);
    expect(animation).toContain('steps(4, jump-none)');
    const [, seconds] = /([\d.]+)s\b/.exec(animation ?? '') ?? [];
    expect(Number(seconds)).toBeGreaterThan(1 / 3);
    expect(declarations(signal, 'prefers-reduced-motion')).toEqual({ animation: 'none' });
    // Drawn with a gradient, which forced colours drop, unless they are told not to
    expect(declarations(signal, 'forced-colors')).toMatchObject({ background: 'CanvasText' });
  });

  it('mirrors the bubble of the other side, in both directions of text', () => {
    const own = '.cyber-chat__bubble';
    const out = '.cyber-chat__message--out > .cyber-chat__bubble';
    expect(declarations(own)).not.toHaveProperty('scale');
    expect(declarations(`${own}:dir(rtl)::before`)).toEqual({ scale: '-1 1' });
    expect(declarations(`${out}::before`)).toEqual({ scale: '-1 1' });
    expect(declarations(`${out}:dir(rtl)::before`)).toEqual({ scale: '1' });
  });
});
