// The stylesheet after a bundler has been over it. Vite minifies with Lightning CSS, which drops the
// rest of a list such as `.a, .a::picker(select) { … }` when a rule for `.a` stands right before it.
import { createRequire } from 'node:module';

import postcss from 'postcss';
import { expect, it } from 'vitest';

import { minify } from '../scripts/artifacts/css.ts';
import { compileModule } from './sass.ts';

type LightningCss = {
  transform: (options: {
    filename: string;
    minify: boolean;
    targets: Record<string, number>;
    code: Uint8Array;
  }) => { code: Uint8Array };
};
const fromVite = createRequire(createRequire(import.meta.url).resolve('vite'));
const { transform } = fromVite('lightningcss') as LightningCss;

const version = (major: number, minor = 0) => (major << 16) | (minor << 8);
/** Vite's default `build.target`. */
const targets = {
  chrome: version(111),
  edge: version(111),
  firefox: version(114),
  safari: version(16, 4),
  ios_saf: version(16, 4),
};
const throughVite = (css: string) =>
  new TextDecoder().decode(
    transform({ filename: 'a.css', minify: true, targets, code: new TextEncoder().encode(css) })
      .code
  );

/** The selectors that each rule of a stylesheet reaches, by a mark that was put into the rule. */
function reached(css: string): Map<string, string[]> {
  const marks = new Map<string, string[]>();
  postcss.parse(css).walkDecls(/^--rule-/, ({ parent, prop }) => {
    marks.set(prop, [...(marks.get(prop) ?? []), ...(parent as postcss.Rule).selectors].sort());
  });
  return marks;
}

it.each([
  ['cybercore.css', () => Promise.resolve(compileModule('cybercore'))],
  ['cybercore.min.css', () => minify(compileModule('cybercore'))],
])('Vite keeps every selector of %s', async (_, build) => {
  const root = postcss.parse(await build());
  // Every rule once more in a layer of its own, where it has no neighbour to be joined with
  const apart: string[] = [];
  root.walkRules((rule) => {
    if (/keyframes$/.test((rule.parent as postcss.AtRule).name)) return;
    const mark = `--rule-${apart.length}`;
    rule.append({ prop: mark, value: '1' });
    apart.push(`@layer l${apart.length}{${rule.selector}{${mark}:1}}`);
  });
  const together = reached(throughVite(root.toString()));
  const dropped = [...reached(throughVite(apart.join('')))].filter(
    ([mark, selectors]) => together.get(mark)?.join() !== selectors.join()
  );
  expect(apart.length).toBeGreaterThan(1000);
  expect(dropped.map(([, selectors]) => selectors.join(', '))).toEqual([]);
});
