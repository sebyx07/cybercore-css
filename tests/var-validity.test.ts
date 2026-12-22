// A var() with a value of the wrong type is not a parse error: the browser drops the declaration
// when it computes the style, and nothing says so. In 0.4.0 `transition-duration:
// var(--transition-base)`, a time and an easing, left .cyber-transition without any transition.
// This file puts every value a custom property can have into every declaration that reads it and
// lets Stylelint judge the result against the CSS grammar.
import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

import { readManifest, SCSS } from '../scripts/artifacts/sources.ts';

const css = [
  sass.compile(join(SCSS, 'cybercore.scss')).css,
  // Modules the bundle leaves out
  ...readManifest().modules.map(
    (module) => sass.compile(join(SCSS, module.replace('/', '/_') + '.scss')).css
  ),
].join('\n');

/** Every value each custom property is given, anywhere. */
function definitions(root: postcss.Root): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  root.walkDecls(/^--/, ({ prop, value }) => {
    const values = found.get(prop) ?? new Set();
    found.set(prop, values.add(value));
  });
  return found;
}

/** The first `var()` of a value: where it is, its name and its fallback. */
function firstVar(value: string) {
  const start = value.indexOf('var(');
  if (start === -1) return null;
  let end = start + 4;
  for (let depth = 1; depth > 0 && end < value.length; end++) {
    if (value[end] === '(') depth++;
    if (value[end] === ')') depth--;
  }
  const [, name = '', fallback] =
    /^\s*(--[\w-]+)\s*(?:,([\s\S]*))?$/.exec(value.slice(start + 4, end - 1)) ?? [];
  return { start, end, name, fallback };
}

/** What `value` becomes with one choice for every property it reads; null when one has no value. */
function substitute(
  value: string,
  choose: (name: string) => string | undefined,
  depth = 0
): string | null {
  const reference = firstVar(value);
  if (!reference) return value;
  if (depth > 100) return null; // a cycle: the longest value reads some 40 properties, one by one
  const given = choose(reference.name);
  const chosen = given === undefined || given === 'initial' ? reference.fallback : given;
  if (chosen === undefined) return null;
  return substitute(
    value.slice(0, reference.start) + chosen + value.slice(reference.end),
    choose,
    depth + 1
  );
}

/** Every custom property a value reads, through the definitions. */
function reads(
  value: string,
  defined: Map<string, Set<string>>,
  seen = new Set<string>()
): Set<string> {
  for (const [, name = ''] of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (seen.has(name)) continue;
    seen.add(name);
    for (const next of defined.get(name) ?? []) reads(next, defined, seen);
  }
  return seen;
}

/** Declarations that are invalid once their custom properties have a value. */
async function invalid(source: string): Promise<string[]> {
  const root = postcss.parse(source);
  const defined = definitions(root);
  const cases = new Map<string, string>();
  const found = new Set<string>();
  root.walkDecls((decl) => {
    if (decl.prop.startsWith('--') || !decl.value.includes('var(')) return;
    const rule = decl.parent as postcss.Rule;
    const where = `${rule.selector} { ${decl.prop}: ${decl.value} }`;
    const names = [...reads(decl.value, defined)];
    // The first value of everything, then every other value of one property at a time
    const choices = names.flatMap((name) =>
      [...(defined.get(name) ?? [])].map((one) => ({ name, one }))
    );
    // A fallback counts as a value too: the class that defines the property may not be there
    const absent = [...decl.value.matchAll(/var\(\s*(--[\w-]+)\s*,/g)].map(([, name = '']) => ({
      name,
      one: undefined,
    }));
    for (const { name, one } of [{ name: '', one: '' }, ...choices, ...absent]) {
      const text = substitute(decl.value, (wanted) =>
        wanted === name ? one : defined.get(wanted)?.values().next().value
      );
      if (text === null) found.add(`${where}: no value`);
      else cases.set(`${decl.prop}: ${text.replace(/\s+/g, ' ')}`, where);
    }
  });
  const lines = [...cases.keys()];
  const { results } = await stylelint.lint({
    code: lines.map((line) => `a { ${line} }`).join('\n'),
    config: { rules: { 'declaration-property-value-no-unknown': true } },
  });
  for (const { line } of results[0]?.warnings ?? []) {
    const text = lines[line - 1] ?? '';
    found.add(`${cases.get(text)} becomes "${text}"`);
  }
  return [...found];
}

describe('custom properties in the built CSS', () => {
  it('give every declaration that reads them a value it can use', async () => {
    expect(await invalid(css)).toEqual([]);
  }, 60_000);

  it.each([
    ['a transition as a duration', ':root { --t: 1s ease } a { transition-duration: var(--t) }'],
    ['a colour as a length', ':root { --c: #fff } a { padding: var(--c) }'],
    ['the wrong value in one modifier only', 'a { --w: 1px; width: var(--w) } a.b { --w: red }'],
    ['a property nothing defines', 'a { color: var(--nothing) }'],
    ['a fallback of the wrong type', '.a { --t: 1s } .b { transition-duration: var(--t, ease) }'],
  ])('are caught: %s', async (_, source) => {
    expect(await invalid(source)).toHaveLength(1);
  });
});
