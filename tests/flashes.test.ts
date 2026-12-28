// WCAG 2.3.1: nothing flashes more than three times a second. A flash is light that goes up and
// comes down again, here as `opacity` in keyframes, against the time the animation takes. It holds
// for one that plays once as well: three quarters of a second is long enough for four of them.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compileModule, readManifest } from './sass';

/** `[percent, opacity]` of every step that sets one, in order. */
function steps(frames: postcss.AtRule): [number, number][] {
  const found: [number, number][] = [];
  frames.walkDecls('opacity', ({ parent, value }) => {
    if (!/^[\d.]+%?$/.test(value)) return; // an overlay as strong as its token: tests/theming
    for (const step of (parent as postcss.Rule).selector.split(/,\s*/)) {
      const at = step === 'from' ? 0 : step === 'to' ? 100 : Number.parseFloat(step);
      found.push([at, Number.parseFloat(value) * (value.endsWith('%') ? 1 : 100)]);
    }
  });
  return found.sort(([a], [b]) => a - b);
}

/** Seconds, from `0.8s` or `300ms`. */
const seconds = (time: string) => Number.parseFloat(time) / (time.endsWith('ms') ? 1000 : 1);

/** The most times the light comes down within one second. WCAG ignores a change under a tenth. */
function flashes(list: [number, number][], duration: number, endless: boolean): number {
  const falls: number[] = [];
  for (let run = 0; run < (endless ? Math.ceil(1 / duration) + 1 : 1); run++) {
    list.forEach(([at, light], i) => {
      const before = list[i - 1]?.[1];
      if (before !== undefined && before - light >= 10) falls.push((run + at / 100) * duration);
    });
  }
  return Math.max(0, ...falls.map((from) => falls.filter((t) => t >= from && t < from + 1).length));
}

describe('flashes', () => {
  it.each(readManifest().modules)('%s: three a second at most', (module) => {
    const root = postcss.parse(compileModule(module));
    const light = new Map<string, [number, number][]>();
    root.walkAtRules('keyframes', (frames) => void light.set(frames.params, steps(frames)));
    const fast: string[] = [];
    root.walkDecls('animation', ({ value }) => {
      for (const part of value.split(/,(?![^(]*\))/)) {
        const list = light.get(part.trim().split(/\s+/)[0] ?? '');
        const time = /(?<![\w-])[\d.]+m?s\b/.exec(part)?.[0];
        if (!list?.length || !time) continue;
        const count = flashes(list, seconds(time), part.includes('infinite'));
        if (count > 3) fast.push(`${part.trim()}: ${count}`);
      }
    });
    expect(fast).toEqual([]);
  });
});
