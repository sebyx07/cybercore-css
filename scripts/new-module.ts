// Scaffolds a component, effect or utility: run it as `bin/new` (its header has the usage).
//
// Writes the partial, a test and nothing else new; edits the three registrations that
// tests/css-modules.test.ts holds in step (group _index.scss, _manifest.scss, cybercore.scss) and
// the demo docs list. Works on the current directory, all or nothing: every edit is computed
// before the first file is written, and a write that fails undoes the ones before it.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import * as prettier from 'prettier';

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

function refuse(message: string, code = 1): never {
  console.error(`✗ bin/new: ${message}`);
  process.exit(code);
}

const usage = 'bin/new <component|effect|utility> <name> [--after <module>] [--sass-only]';

function readArgs() {
  try {
    return parseArgs({
      options: { after: { type: 'string' }, 'sass-only': { type: 'boolean', default: false } },
      allowPositionals: true,
    });
  } catch (error) {
    return refuse(`${(error as Error).message}\nusage: ${usage}`, 2);
  }
}

const { values, positionals } = readArgs();
const [kind, name] = positionals;
if (positionals.length !== 2 || !kind || !name || !(kind in KINDS)) {
  refuse(`usage: ${usage}`, 2);
}
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name) || name.startsWith('cyber-')) {
  refuse(`"${name}" must be kebab-case, without the cyber- prefix: data-grid`, 2);
}

const { group, docs } = KINDS[kind as Kind];
const module = `${group}/${name}`;
const partial = `src/scss/${group}/_${name}.scss`;
const test = `tests/${name}.test.ts`;
const index = `src/scss/${group}/_index.scss`;
const data = `demo/src/data/${group}.ts`;
const title = name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ');
// orbit-2 is orbit_2Doc: as orbit2Doc it would clash with the module orbit2.
const docName = `${name
  .replace(/-(\d)/g, '_$1')
  .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())}Doc`;

for (const file of [partial, test]) {
  if (existsSync(file)) refuse(`${file} already exists`);
}

const read = (file: string) => readFileSync(file, 'utf8');

/** `text` with `line` inserted after the only occurrence of `anchor`. */
function insertAfter(file: string, text: string, anchor: string, line: string): string {
  if (text.split(anchor).length !== 2) refuse(`${file}: expected exactly one ${anchor.trim()}`);
  return text.replace(anchor, () => `${anchor}${line}`);
}

// --- The manifest: the group's list, and $sass-only.
const manifest = read(MANIFEST);

function listOf(text: string, list: string) {
  const block = new RegExp(`^\\$${list}:\\s*\\(([^)]*)\\);`, 'm').exec(text);
  if (!block) return refuse(`${MANIFEST}: no $${list} list`);
  const modules = [...(block[1] ?? '').matchAll(/"([\w/-]+)"/g)].map((match) => match[1] ?? '');
  return { block: block[0], modules };
}

/** Adds the module to a list after `previous` (first when there is none). */
function addToList(text: string, list: string, previous: string | undefined): string {
  const { block } = listOf(text, list);
  const changed = previous
    ? // The last item has no comma: it gets one, and the new item none.
      block.replace(new RegExp(`"${previous}"(,?)`), `"${previous}",\n  "${module}"$1`)
    : block.replace('(', `(\n  "${module}",`);
  return text.replace(block, () => changed);
}

const siblings = listOf(manifest, group).modules;
if (siblings.includes(module)) refuse(`${MANIFEST} already lists ${module}`);
const previous = values.after ? `${group}/${values.after}` : siblings.at(-1);
if (!previous || !siblings.includes(previous)) {
  refuse(`--after ${values.after}: not a module of ${group}. There are: ${siblings.join(', ')}`);
}

const order = LISTS.flatMap((list) => listOf(manifest, list).modules);
const before = order.slice(0, order.indexOf(previous) + 1).reverse(); // nearest first
const sassOnly = listOf(manifest, 'sass-only').modules;

let newManifest = addToList(manifest, group, previous);
let newEntry: string | undefined;
if (values['sass-only']) {
  newManifest = addToList(
    newManifest,
    'sass-only',
    before.find((path) => sassOnly.includes(path))
  );
} else {
  const bundled = before.find((path) => !sassOnly.includes(path));
  newEntry = insertAfter(ENTRY, read(ENTRY), `@use "${bundled}";\n`, `@use "${module}";\n`);
}

const newIndex = insertAfter(
  index,
  read(index),
  `@forward "${previous.slice(group.length + 1)}";\n`,
  `@forward "${name}";\n`
);

// --- The demo docs entry: what the module's page shows.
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
const entry = `const ${docName}: ModuleDoc = {
  slug: '${name}',
  name: '${title}',
  summary: 'TODO: one sentence for the gallery card and the page lead.',${
    kind === 'utility' ? '' : "\n  behaviour: 'no-js',"
  }
  examples: [{ id: 'basic', title: '${title}', html: \`${example[kind as Kind].html}\` }],
  accessibility: ['${example[kind as Kind].accessibility}'],
};

`;
const dataSource = read(data);
const docsList = new RegExp(
  `^export const ${docs}: ModuleDoc\\[\\] = \\[([^\\]]*?),?\\s*\\];`,
  'm'
);
if (!docsList.test(dataSource)) refuse(`${data}: no "export const ${docs}: ModuleDoc[] = [...]"`);
const newData = await format(
  data,
  dataSource.replace(
    docsList,
    (_, items: string) => `${entry}export const ${docs}: ModuleDoc[] = [${items}, ${docName}];`
  )
);

/** Formats with this repository's Prettier config, wherever the files are. */
async function format(file: string, source: string): Promise<string> {
  const config = await prettier.resolveConfig(resolve(import.meta.dirname, '..', file));
  return prettier.format(source, { ...config, filepath: file });
}

// --- The partial. Small, but it already follows src/scss/CLAUDE.md.
const rule = `// ${'='.repeat(60)}`;
const scss: Record<Kind, string> = {
  component: `${rule}
// ${title} Component
// TODO: what it is and when to use it, with the markup:
// <div class="cyber-${name}">…</div>
${rule}

@layer components {
  .cyber-${name} {
    // The accent: a colour variant changes this and nothing else.
    --${name}-color: var(--color-accent, var(--cyber-cyan-500));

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

  @media (prefers-contrast: more) {
    .cyber-${name} {
      border-width: 2px;
    }
  }

  @media (forced-colors: active) {
    .cyber-${name} {
      border-color: CanvasText;
    }
  }
}
`,
  effect: `${rule}
// ${title} Effect
// TODO: what it draws. Decoration only, above the content:
// <div class="cyber-${name}">…</div>
${rule}

@layer components {
  .cyber-${name} {
    position: relative;

    &::after {
      content: "";
      position: absolute;
      border-radius: inherit;
      background: color-mix(in srgb, var(--color-accent, var(--cyber-cyan-500)) 12%, transparent);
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

  @media (prefers-reduced-motion: reduce) {
    .cyber-${name}::after {
      animation: none;
    }
  }

  // Set on an ancestor, or on the effect itself.
  [data-motion="reduce"] .cyber-${name}::after,
  .cyber-${name}[data-motion="reduce"]::after {
    animation: none;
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

// --- The test: what the generated partial promises. Extend it with what the module adds.
const assertions: Record<Kind, string> = {
  component: `
  it('takes its accent from the theme', () => {
    expect(declarations('.cyber-${name}')).toMatchObject({
      '--${name}-color': 'var(--color-accent, var(--cyber-cyan-500))',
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
  });

  it('stops under reduced motion, from the media query and from data-motion', () => {
    expect(declarations('.cyber-${name}::after', 'prefers-reduced-motion: reduce')).toEqual({
      animation: 'none',
    });
    for (const selector of [
      '[data-motion=reduce] .cyber-${name}::after',
      '.cyber-${name}[data-motion=reduce]::after',
    ]) {
      expect(declarations(selector)).toEqual({ animation: 'none' });
    }
  });`,
  utility: `
  it('sets one property, in the utilities layer', () => {
    expect(declarations('.cyber-${name}')).toEqual({ isolation: 'isolate' });
    expect(css).toMatch(/^@layer utilities \\{/);
  });`,
};
const usesMedia = kind === 'effect';
const newTest = await format(
  test,
  `import { join } from 'node:path';

import postcss from 'postcss';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

const { css } = sass.compile(join(__dirname, '../${partial}'));

/** The declarations of the rules that list this selector${usesMedia ? ', in this media query (default: none)' : ', outside any media query'}. */
function declarations(selector: string${usesMedia ? ", media = ''" : ''}): Record<string, string> {
  const found: Record<string, string> = {};
  postcss.parse(css).walkRules((rule) => {
    const parent = rule.parent?.type === 'atrule' ? (rule.parent as postcss.AtRule) : undefined;
    const query = parent?.name === 'media' ? parent.params : '';
    if (!rule.selectors.includes(selector) || ${usesMedia ? "(media ? !query.includes(media) : query !== '')" : "query !== ''"}) return;
    rule.walkDecls((declaration) => {
      found[declaration.prop] = declaration.value;
    });
  });
  return found;
}

describe('cyber-${name}', () => {${assertions[kind as Kind]}
});
`
);

const files: [string, string][] = [
  [partial, scss[kind as Kind]],
  [test, newTest],
  [MANIFEST, newManifest],
  [index, newIndex],
  ...(newEntry ? [[ENTRY, newEntry] as [string, string]] : []),
  [data, newData],
];
const created: string[] = [];
const changed: { file: string; original: string }[] = [];
try {
  for (const [file, content] of files) {
    if (file === partial || file === test) {
      // wx: fails on anything already there, a dangling link included
      writeFileSync(file, content, { flag: 'wx' });
      created.push(file);
    } else {
      changed.push({ file, original: read(file) });
      writeFileSync(file, content);
    }
  }
} catch (error) {
  for (const file of created) rmSync(file, { force: true });
  for (const { file, original } of changed) {
    // The file that failed may be untouched, and not writable now either.
    if (read(file) !== original) writeFileSync(file, original);
  }
  refuse(`${(error as Error).message}; nothing was changed`);
}

console.log(`${module}: written
${files.map(([file]) => `  ${file}`).join('\n')}

Now write it, following src/scss/CLAUDE.md (the skill add-component has the checklist), then:
  llms.txt                      a "### ${name}" section, then: bun run docs:llms
  CHANGELOG.md                  a line under [Unreleased], Added
  bin/check files ${partial} ${test} ${data}
  bin/dev                       look at /${module}
  bun run build:demo && bun run test:visual:update   its screenshot baseline
  bin/check`);
