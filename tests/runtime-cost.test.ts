// An endless animation runs for as long as the page is open. One that only moves or fades a layer
// is cheap; one that changes anything else repaints on every frame, unless it moves in steps.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

import { readManifest, SCSS } from '../scripts/artifacts/sources.ts';

const FREE = new Set([
  ...['transform', 'translate', 'rotate', 'scale', 'opacity'], // the compositor's work
  'animation-timing-function', // paints nothing
]);

/**
 * Loops that do repaint, because the look needs it: a glow that grows, light that runs along an
 * edge, slices cut out of a text. Traced in Chromium: datastream costs more as a moving layer, and
 * neon-border already has its own. A new entry needs the same: a trace that shows what it costs
 * and why it cannot move a layer.
 */
const KNOWN = {
  'components/badges': ['cyber-badge-pulse: box-shadow'],
  'components/nav': ['cyber-status-pulse: box-shadow'],
  'components/skeleton': ['skeleton-glow: box-shadow'],
  'effects/beam': ['cyber-beam: --beam-angle'],
  'effects/datastream': ['datastream: background-position'],
  'effects/glitch': [
    'cyber-glitch-1: clip-path',
    'cyber-glitch-2: clip-path',
    'cyber-glitch-intense-1: clip-path',
    'cyber-glitch-intense-2: clip-path',
    'glitch-1: clip-path',
    'glitch-2: clip-path',
  ],
  'effects/neon-border': ['neon-flow: background-position'],
  'utilities/animation': ['cyber-glow-pulse: box-shadow, filter'],
  'utilities/icons': ['cyber-icon-glitch: filter'],
};

const compile = (module: string) =>
  postcss.parse(sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css);

/** Endless animations of a module that repaint every frame: keyframes and what they change. */
function repaints(module: string): string[] {
  const root = compile(module);
  const changes = new Map<string, Set<string>>();
  root.walkAtRules('keyframes', (frames) => {
    const props = new Set<string>();
    frames.walkDecls(({ prop }) => {
      if (!FREE.has(prop)) props.add(prop);
    });
    changes.set(frames.params, props);
  });
  const found = new Set<string>();
  root.walkDecls(/^animation$/, ({ value }) => {
    for (const part of value.split(/,(?![^(]*\))/)) {
      if (!/\binfinite\b/.test(part) || /\bstep/.test(part)) continue;
      const name = part
        .trim()
        .split(/\s+/)
        .find((word) => changes.has(word));
      const props = [...(changes.get(name ?? '') ?? [])];
      if (props.length > 0) found.add(`${name}: ${props.join(', ')}`);
    }
  });
  return [...found].sort();
}

describe('endless animations', () => {
  it('repaint every frame only where it is known and measured', () => {
    const found = Object.fromEntries(
      readManifest()
        .modules.map((module) => [module, repaints(module)] as const)
        .filter(([, list]) => list.length > 0)
    );
    expect(found).toEqual(KNOWN);
  });

  it('the rolling scanlines move by one whole tile, so the loop has no seam', () => {
    const style = new Map<string, string>();
    const root = compile('effects/scanlines');
    root.walkRules('.cyber-scanlines--scroll::after', (rule) => {
      rule.walkDecls(({ prop, value }) => void style.set(prop, value));
    });
    const tile = /^100% (\d+)px$/.exec(style.get('background-size') ?? '')?.[1];
    expect(tile).toBeDefined();
    root.walkAtRules('keyframes', (frames) => {
      if (!frames.params.includes('scroll')) return;
      frames.walkDecls('background-position', ({ value }) => expect(value).toBe(`0 ${tile}px`));
    });
  });
});
