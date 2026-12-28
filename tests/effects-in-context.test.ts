// Effects in the places pages put them: a grid cell, forced colours, paper.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { conditions } from './css-selectors';
import { compileModule } from './sass';

const parse = (path: string) => postcss.parse(compileModule(path));
const print = parse('themes/print');

function declarations(root: postcss.Root, selector: string, inside = ''): Record<string, string> {
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector) || conditions(rule).join() !== inside) return;
    rule.walkDecls((declaration) => void (found[declaration.prop] = declaration.value));
  });
  return found;
}

describe('typing', () => {
  it('is as high as its text in a grid or a flex row, where the cursor stands at the bottom', () => {
    expect(declarations(parse('effects/typing'), '.cyber-typing').height).toBe('fit-content');
  });
});

describe('neon border', () => {
  it.each(['cyan', 'magenta', 'yellow', 'green'])('flows in %s as well', (colour) => {
    // The shorthand resets the size, and a gradient as wide as its box has nowhere to move to
    const variant = declarations(
      parse('effects/neon-border'),
      `.cyber-neon-border--${colour}::before`
    );
    expect(variant['background-image']).toMatch(/^linear-gradient/);
    expect(variant).not.toHaveProperty('background');
  });
});

describe('noise', () => {
  it('moves the grain inside its box, not the box over the page', () => {
    const noise = parse('effects/noise');
    const changed = new Set<string>();
    noise.walkAtRules('keyframes', (frames) => {
      frames.walkDecls(({ prop }) => void changed.add(prop));
    });
    expect([...changed]).toEqual(['background-position']);
    const moving = declarations(noise, '.cyber-noise--animated::before');
    // The size of the image itself: the browser keeps such a tile instead of drawing it every time
    expect(moving['background-size']).toBe('256px');
    expect(moving.animation).toMatch(/ step-end infinite$/);
  });

  it('is off in forced colours: an image is the one background they keep', () => {
    const forced = '@media (forced-colors: active)';
    expect(declarations(parse('effects/noise'), '.cyber-noise::before', forced)).toEqual({
      display: 'none',
    });
  });
});

describe('print', () => {
  it('leaves nothing of the neon border, which has no blur there', () => {
    expect(declarations(print, '.cyber-neon-border::before', '@media print').display).toBe('none');
  });

  it('turns every dark surface to paper: text on it prints black', () => {
    const paper = declarations(print, ':root', '@media print');
    const steps = new Set<string>();
    parse('core/variables').walkDecls(/^--cyber-void-/, ({ prop }) => void steps.add(prop));
    expect(steps.size).toBeGreaterThan(8);
    // 100 is the default border
    steps.delete('--cyber-void-100');
    for (const step of steps) expect(paper[step], step).toBe('#fff');
  });
});
