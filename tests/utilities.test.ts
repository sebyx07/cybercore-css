import { compile } from 'sass';
import { beforeAll, describe, expect, it } from 'vitest';

// The default bundle and the two modules that both define the transition helpers.
const SOURCES = [
  'src/scss/cybercore.scss',
  'src/scss/utilities/_animation.scss',
  'src/scss/utilities/_transitions.scss',
];

const css = new Map<string, string>();

beforeAll(() => {
  for (const file of SOURCES) css.set(file, compile(file).css);
});

const declarations = (source: string, selector: string) =>
  source.match(new RegExp(`\\${selector} \\{([^}]*)\\}`))?.[1] ?? '';

describe('transition utilities', () => {
  // --transition-* holds "<duration> ease". As a transition-duration that is invalid at
  // computed-value time, so the duration becomes 0s and nothing ever animates.
  it.each(SOURCES)('%s never uses a transition shorthand token as a duration', (file) => {
    expect(css.get(file)).not.toMatch(/(transition|animation)-duration:\s*var\(--transition-/);
  });

  it('defines .cyber-transition the same way in both modules, so load order does not matter', () => {
    const [animation, transitions] = SOURCES.slice(1).map((file) =>
      declarations(css.get(file) ?? '', '.cyber-transition')
        .replace(/\s+/g, ' ')
        .trim()
    );
    expect(animation).toContain('transition-duration: var(--duration-base)');
    expect(animation).toBe(transitions);
  });
});
