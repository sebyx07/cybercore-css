// Scaffolds components, effects or utilities: run it as `bin/new` (its header has the usage).
//
// Writes each partial and its test; edits the three registrations that tests/css-modules.test.ts
// holds in step (group _index.scss, _manifest.scss, cybercore.scss) and the demo docs list. All or
// nothing: every edit is computed before the first file is written, and a write that fails undoes
// the ones before it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const KINDS = {
  component: { group: 'components', docs: 'COMPONENT_DOCS' },
  effect: { group: 'effects', docs: 'EFFECT_DOCS' },
  utility: { group: 'utilities', docs: 'UTILITY_DOCS' },
} as const;
type Kind = keyof typeof KINDS;

const MANIFEST = 'src/scss/abstracts/_manifest.scss';
const ENTRY = 'src/scss/cybercore.scss';
/** The manifest's lists, in the order cybercore.scss loads them. */
const LISTS = ['core', 'themes', 'base', 'components', 'effects', 'utilities'];
const USAGE = 'usage: bin/new <component|effect|utility> <name>… [--after <module>] [--sass-only]';

/** Why nothing was written. `code` is the exit code of bin/new. */
export class Refusal extends Error {
  readonly code: number;
  constructor(message: string, code = 1) {
    super(message);
    this.code = code;
  }
}

/** Formats with this repository's configuration, wherever the file is going to be. */
const format = (file: string, input: string) =>
  execFileSync(
    'bun',
    [
      'fmt',
      '--no-script',
      `--config=${resolve(import.meta.dirname, '../.prettierrc')}`,
      `--stdin-filepath=${file}`,
    ],
    { input, encoding: 'utf8' }
  );

/** `text` with `line` inserted after the only occurrence of `anchor`. */
function insertAfter(file: string, text: string, anchor: string, line: string): string {
  if (text.split(anchor).length !== 2) {
    throw new Refusal(`${file}: expected exactly one ${anchor.trim()}`);
  }
  return text.replace(anchor, () => `${anchor}${line}`);
}

/** A list of the manifest: its source, and the modules in it. */
function listOf(manifest: string, list: string) {
  const block = new RegExp(`^\\$${list}:\\s*\\(([^)]*)\\);`, 'm').exec(manifest);
  if (!block) throw new Refusal(`${MANIFEST}: no $${list} list`);
  const modules = [...(block[1] ?? '').matchAll(/"([\w/-]+)"/g)].map((match) => match[1] ?? '');
  return { block: block[0], modules };
}

/** Adds a module to a list of the manifest after `previous` (first when there is none). */
function addToList(manifest: string, list: string, module: string, previous?: string): string {
  const { block } = listOf(manifest, list);
  const changed = previous
    ? // The last item has no comma: it gets one, and the new item none.
      block.replace(new RegExp(`"${previous}"(,?)`), `"${previous}",\n  "${module}"$1`)
    : block.replace('(', `(\n  "${module}",`);
  return manifest.replace(block, () => changed);
}

const titleOf = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ');

/** The partial. Small, but it already follows src/scss/CLAUDE.md. */
function partialOf(kind: Kind, name: string): string {
  const rule = `// ${'='.repeat(60)}`;
  const title = titleOf(name);
  const partials: Record<Kind, string> = {
    component: `${rule}
// ${title} Component
// TODO: what it is and when to use it, with the markup:
// <div class="cyber-${name}">…</div>
${rule}

@use "../abstracts/mixins" as cyber;

@layer components {
  .cyber-${name} {
    // The accent: a colour variant changes this and nothing else.
    --${name}-color: var(--color-accent);

    padding: var(--space-md);
    border: 1px solid var(--${name}-color);
    font-family: var(--font-body);
    color: var(--color-text-primary);
    background: var(--color-bg-secondary);

    &--magenta {
      --${name}-color: var(--cyber-magenta-500);
    }

    &--yellow {
      --${name}-color: var(--cyber-yellow-500);
    }

    &--green {
      --${name}-color: var(--cyber-green-500);
    }
  }

  // Preferences, after what they override. The tokens already raise the contrast of colours.
  .cyber-${name} {
    @include cyber.when-more-contrast {
      border-width: 2px;
    }
  }
}
`,
    effect: `${rule}
// ${title} Effect
// TODO: what it draws. Decoration only, above the content:
// <div class="cyber-${name}">…</div>
${rule}

@use "../abstracts/mixins" as cyber;

@layer components {
  .cyber-${name} {
    position: relative;

    &::after {
      content: "";
      position: absolute;
      border-radius: inherit;
      background: color-mix(in srgb, var(--color-accent) 12%, transparent);
      animation: cyber-${name} 4s var(--ease-in-out) infinite alternate;
      pointer-events: none;
      inset: 0;
    }
  }

  @keyframes cyber-${name} {
    from {
      opacity: 20%;
    }

    to {
      opacity: 100%;
    }
  }

  .cyber-${name} {
    @include cyber.when-reduced-motion {
      &::after {
        animation: none;
      }
    }
  }
}
`,
    utility: `${rule}
// ${title} Utilities
// TODO: one class per value, named .cyber-${name}-<value> after the token it reads.
${rule}

@layer utilities {
  .cyber-${name} {
    isolation: isolate;
  }
}
`,
  };
  return partials[kind];
}

/** The test: what the generated partial promises. Extend it with what the module adds. */
function testOf(kind: Kind, name: string): string {
  const assertions: Record<Kind, string> = {
    component: `
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-${name}')).toMatchObject({
      '--${name}-color': 'var(--color-accent)',
    });
  });

  it.each(['magenta', 'yellow', 'green'])('%s changes the accent and nothing else', (colour) => {
    expect(declarations(\`.cyber-${name}--\${colour}\`)).toEqual({
      '--${name}-color': \`var(--cyber-\${colour}-500)\`,
    });
  });`,
    effect: `
  it('does not take pointer input from the content under it', () => {
    expect(declarations('.cyber-${name}::after')).toMatchObject({ 'pointer-events': 'none' });
  });`,
    utility: `
  it('sets one property, in the utilities layer', () => {
    expect(declarations('.cyber-${name}')).toEqual({ isolation: 'isolate' });
    expect(css).toMatch(/^@layer utilities \\{/);
  });`,
  };
  return `// What only cyber-${name} promises. Reduced motion, contrast, themes and layers are checked for every
// module: tests/preferences.test.ts, theming.test.ts, states.test.ts, css-modules.test.ts.
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import { compileModule } from './sass';

const css = compileModule('${KINDS[kind].group}/${name}');

/** The declarations of the rules that list this selector, outside any media query. */
function declarations(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  postcss.parse(css).walkRules((rule) => {
    const parent = rule.parent as postcss.AtRule;
    if (parent.name === 'media' || !rule.selectors.includes(selector)) return;
    rule.walkDecls((declaration) => {
      found[declaration.prop] = declaration.value;
    });
  });
  return found;
}

describe('cyber-${name}', () => {${assertions[kind]}
});
`;
}

/** The demo docs entry, what the module's page shows, and the name of its constant. */
function docsOf(kind: Kind, name: string): { constant: string; entry: string } {
  // orbit-2 is orbit_2Doc: as orbit2Doc it would clash with the module orbit2.
  const constant = `${name
    .replace(/-(\d)/g, '_$1')
    .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())}Doc`;
  const title = titleOf(name);
  const example: Record<Kind, { html: string; accessibility: string }> = {
    component: {
      html: `<div class="cyber-${name}">${title}</div>`,
      accessibility: 'Say what the component needs: roles, names, keys.',
    },
    effect: {
      html: `<div class="cyber-${name} cyber-p-lg">\n  <p>Content under the effect.</p>\n</div>`,
      accessibility: 'The effect is decoration and stops under `prefers-reduced-motion: reduce`.',
    },
    utility: {
      html: `<div class="cyber-${name}">${title}</div>`,
      accessibility: 'Say what the utility changes for people who do not see it.',
    },
  };
  const entry = `const ${constant}: ModuleDoc = {
  slug: '${name}',
  name: '${title}',
  summary: 'TODO: one sentence for the gallery card and the page lead.',${
    kind === 'utility' ? '' : "\n  behaviour: 'no-js',"
  }
  examples: [{ id: 'basic', title: '${title}', html: \`${example[kind].html}\` }],
  accessibility: ['${example[kind].accessibility}'],
};

`;
  return { constant, entry };
}

export interface Options {
  /** The module of the same kind that the first new one follows in the cascade. */
  after?: string | undefined;
  sassOnly?: boolean | undefined;
}

interface Plan {
  /** Every file that the new modules add or change, with its new text. */
  files: Map<string, string>;
  /** What the ones that exist held when the plan was made. */
  originals: Map<string, string>;
}

function plan(root: string, kind: Kind, names: string[], options: Options): Plan {
  const { group, docs } = KINDS[kind];
  const files = new Map<string, string>();
  const originals = new Map<string, string>();
  const read = (file: string) => {
    const planned = files.get(file);
    if (planned !== undefined) return planned;
    const original = readFileSync(join(root, file), 'utf8');
    originals.set(file, original);
    return original;
  };
  const index = `src/scss/${group}/_index.scss`;
  const data = `demo/src/data/${group}.ts`;
  let after = options.after;

  for (const name of names) {
    const module = `${group}/${name}`;
    const partial = `src/scss/${module.replace('/', '/_')}.scss`;
    const test = `tests/${name}.test.ts`;
    for (const file of [partial, test]) {
      if (files.has(file) || existsSync(join(root, file))) {
        throw new Refusal(`${file} already exists`);
      }
    }

    const manifest = read(MANIFEST);
    const siblings = listOf(manifest, group).modules;
    if (siblings.includes(module)) throw new Refusal(`${MANIFEST} already lists ${module}`);
    const previous = after ? `${group}/${after}` : siblings.at(-1);
    if (!previous || !siblings.includes(previous)) {
      throw new Refusal(
        `--after ${after}: not a module of ${group}. There are: ${siblings.join(', ')}`
      );
    }
    const order = LISTS.flatMap((list) => listOf(manifest, list).modules);
    const before = order.slice(0, order.indexOf(previous) + 1).reverse(); // nearest first
    const sassOnly = listOf(manifest, 'sass-only').modules;

    let registered = addToList(manifest, group, module, previous);
    if (options.sassOnly) {
      const last = before.find((path) => sassOnly.includes(path));
      registered = addToList(registered, 'sass-only', module, last);
    } else {
      const bundled = before.find((path) => !sassOnly.includes(path));
      files.set(
        ENTRY,
        insertAfter(ENTRY, read(ENTRY), `@use "${bundled}";\n`, `@use "${module}";\n`)
      );
    }
    files.set(MANIFEST, registered);
    const sibling = `@forward "${previous.slice(group.length + 1)}";\n`;
    files.set(index, insertAfter(index, read(index), sibling, `@forward "${name}";\n`));
    files.set(partial, partialOf(kind, name));
    files.set(test, format(test, testOf(kind, name)));

    const { constant, entry } = docsOf(kind, name);
    const list = new RegExp(
      `^export const ${docs}: ModuleDoc\\[\\] = \\[([^\\]]*?),?\\s*\\];`,
      'm'
    );
    const source = read(data);
    if (!list.test(source)) {
      throw new Refusal(`${data}: no "export const ${docs}: ModuleDoc[] = [...]"`);
    }
    files.set(
      data,
      source.replace(
        list,
        (_, items: string) => `${entry}export const ${docs}: ModuleDoc[] = [${items}, ${constant}];`
      )
    );
    after = name;
  }
  files.set(data, format(data, read(data)));
  return { files, originals };
}

/** Writes all of the files, or none: not over what somebody saved since the plan was made. */
function writeAll(root: string, { files, originals }: Plan): void {
  const undo: (() => void)[] = [];
  try {
    for (const [name, text] of files) {
      const file = join(root, name);
      const original = originals.get(name);
      if (original !== undefined) {
        if (readFileSync(file, 'utf8') !== original) throw new Error(`${name} has just changed`);
        // The file that failed may be untouched, and not writable now either.
        undo.push(() => {
          if (readFileSync(file, 'utf8') !== original) writeFileSync(file, original);
        });
        writeFileSync(file, text);
      } else {
        // wx: fails on anything already there, a dangling link included
        writeFileSync(file, text, { flag: 'wx' });
        undo.push(() => rmSync(file, { force: true }));
      }
    }
  } catch (error) {
    for (const step of undo) step();
    throw new Refusal(`${(error as Error).message}; nothing was changed`);
  }
}

/** Runs `bin/new <args>` on the checkout at `root`; returns what to print. */
export function run(args: string[], root: string): string {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      options: { after: { type: 'string' }, 'sass-only': { type: 'boolean' } },
      allowPositionals: true,
    });
  } catch (error) {
    throw new Refusal(`${(error as Error).message}\n${USAGE}`, 2);
  }
  const { after, 'sass-only': sassOnly } = parsed.values;
  const [kind = '', ...names] = parsed.positionals;
  if (!Object.hasOwn(KINDS, kind) || names.length === 0) throw new Refusal(USAGE, 2);
  for (const name of names) {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name) || name.startsWith('cyber-')) {
      throw new Refusal(`"${name}" must be kebab-case, without the cyber- prefix: data-grid`, 2);
    }
  }

  const planned = plan(root, kind as Kind, names, { after, sassOnly });
  writeAll(root, planned);
  const { group } = KINDS[kind as Kind];
  return `Written:
${[...planned.files.keys()].map((file) => `  ${file}`).join('\n')}

Now write ${names.length > 1 ? 'them' : 'it'}, following src/scss/CLAUDE.md (the skill add-component has the checklist), then:
  llms.txt                      a "### <name>" section each, then: bun run docs:llms
  CHANGELOG.md                  a line under [Unreleased], Added
  bin/check changed
  bin/dev                       look at ${names.map((name) => `/${group}/${name}`).join(' ')}
  bun run build:demo && bun run test:visual:update   the screenshot baselines
  bin/check`;
}

if (import.meta.main) {
  try {
    console.log(run(process.argv.slice(2), process.cwd()));
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`✗ bin/new: ${error.message}`);
    process.exitCode = error.code;
  }
}
