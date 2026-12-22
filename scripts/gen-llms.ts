// Regenerates, from the compiled SCSS, the lists people and tools read in committed files.
//
// llms.txt: the prose, the snippets and the section order stay hand-written; only these change:
//   - the "- `cyber-…`" bullets under each `### <module>` heading (components, effects),
//   - the "- **<module>**" bullets under "## Utilities" (bundle first, then Sass-only),
//   - the "- `--…`" bullets and the "`--…`" component-property line under "## Tokens".
// src/cybercore.d.ts: the members of `CybercoreVariables`.
//
//   bun run docs:llms                  rewrite both
//   node scripts/gen-llms.ts --check   exit 1 when one is stale (bin/docs-check runs this)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  classesOf,
  compileModules,
  componentPropertiesOf,
  type Manifest,
  readManifest,
  ROOT,
  sorted,
  type Token,
  tokensOf,
} from './artifacts/sources.ts';
import { describe } from './artifacts/tokens.ts';

const SASS_ONLY_PREVIEW = 14;

interface Module {
  group: string;
  slug: string;
  classes: string[];
  properties: string[];
  inBundle: boolean;
}

const code = (names: string[]) => names.map((name) => `\`${name}\``).join(' ');

function readModules({ modules, sassOnly }: Manifest, tokens: Set<string>): Module[] {
  return modules.map((path) => {
    const [group = '', slug = ''] = path.split('/');
    const css = compileModules([path]);
    return {
      group,
      slug,
      classes: classesOf(css).filter((name) => name.startsWith('cyber-')),
      properties: componentPropertiesOf(css, tokens),
      inBundle: !sassOnly.includes(path),
    };
  });
}

/** `- \`cyber-btn\` · modifiers: … · elements: …`, one line per block. */
function blockLines(classes: string[]): string[] {
  const blocks = sorted(classes.map((name) => name.split(/__|--/)[0] ?? name));
  return blocks.map((block) => {
    const modifiers = classes.filter((name) => name.startsWith(`${block}--`));
    const elements = classes.filter((name) => name.startsWith(`${block}__`));
    let line = `- \`${block}\``;
    if (modifiers.length > 0) line += ` · modifiers: ${code(modifiers)}`;
    if (elements.length > 0) line += ` · elements: ${code(elements)}`;
    return line;
  });
}

function utilityLines(modules: Module[], inBundle: boolean): string[] {
  return modules
    .filter((module) => module.group === 'utilities' && module.inBundle === inBundle)
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map(({ slug, classes }) =>
      inBundle
        ? `- **${slug}**: ${code(classes)}`
        : `- **${slug}** (${classes.length} classes, \`@use "cybercore-css/scss/utilities/${slug}"\`): ${code(classes.slice(0, SASS_ONLY_PREVIEW))} …`
    );
}

/** Tokens grouped by family (`--color-<family>-*`, else `--<family>-*`); palettes collapsed. */
function tokenLines(tokens: string[]): string[] {
  const families = new Map<string, string[]>();
  for (const token of tokens) {
    const parts = token.slice(2).split('-');
    const palette = /^--cyber-([a-z]+)-(\d+)$/.exec(token);
    const key = palette
      ? `--cyber-${palette[1]}`
      : `--${parts.slice(0, parts[0] === 'color' ? 2 : 1).join('-')}`;
    families.set(key, [...(families.get(key) ?? []), token]);
  }
  return [...families.keys()].sort().map((key) => {
    const members = families.get(key) ?? [];
    if (!key.startsWith('--cyber-')) return `- ${code(members)}`;
    const steps = members.map((token) => token.slice(key.length + 1));
    steps.sort((a, b) => Number(a) - Number(b));
    return `- \`${key}-<step>\` with steps ${steps.join(', ')}`;
  });
}

/** Replaces the first run of lines matching `pattern` at or after `from`; returns the run's end. */
function replaceRun(lines: string[], from: number, pattern: RegExp, next: string[]): number {
  const start = lines.findIndex((line, index) => index >= from && pattern.test(line));
  if (start < 0) throw new Error(`llms.txt: no ${String(pattern)} list after line ${from + 1}`);
  let end = start;
  while (end < lines.length && pattern.test(lines[end] ?? '')) end += 1;
  lines.splice(start, end - start, ...next);
  return start + next.length;
}

function headingIndex(lines: string[], heading: string): number {
  const index = lines.indexOf(heading);
  if (index < 0) throw new Error(`llms.txt: no "${heading}" heading`);
  return index;
}

function updateLlms(text: string, modules: Module[], tokens: string[]): string {
  const lines = text.split('\n');
  const documented = modules.filter((module) => module.group !== 'utilities');
  const missing = documented.filter((module) => !lines.includes(`### ${module.slug}`));
  if (missing.length > 0) {
    const names = missing.map((module) => module.slug).join(', ');
    throw new Error(`llms.txt: no "### <module>" section with a "- \`cyber-" line for ${names}`);
  }

  for (const module of documented) {
    const heading = headingIndex(lines, `### ${module.slug}`);
    replaceRun(lines, heading, /^- `cyber-/, blockLines(module.classes));
  }

  const utilities = headingIndex(lines, '## Utilities');
  const afterBundle = replaceRun(lines, utilities, /^- \*\*/, utilityLines(modules, true));
  replaceRun(lines, afterBundle, /^- \*\*/, utilityLines(modules, false));

  const heading = headingIndex(lines, '## Tokens');
  replaceRun(lines, heading, /^- `--/, tokenLines(sorted(tokens)));
  const properties = sorted(modules.flatMap((module) => module.properties));
  replaceRun(lines, heading, /^`--/, [code(properties)]);

  return lines.join('\n');
}

/** One member per token, in source order, with a comment where the description changes. */
function updateTypes(text: string, tokens: Token[]): string {
  const members: string[] = [];
  let section: string | undefined;
  for (const { name } of tokens) {
    const description = describe(name) ?? 'Other tokens.';
    if (description !== section) {
      members.push(...(section === undefined ? [] : ['']), `  // ${description}`);
      section = description;
    }
    members.push(`  '${name}': string;`);
  }
  const body = /(?<=export interface CybercoreVariables \{\n)[^}]*(?=\n\})/;
  if (!body.test(text)) {
    throw new Error('src/cybercore.d.ts: no CybercoreVariables interface');
  }
  return text.replace(body, members.join('\n'));
}

const manifest = readManifest();
const tokens = tokensOf(compileModules(manifest.core));
const targets: [path: string, update: (text: string) => string][] = [
  ['src/cybercore.d.ts', (text) => updateTypes(text, tokens)],
  [
    'llms.txt',
    (text) =>
      updateLlms(
        text,
        readModules(manifest, new Set(tokens.map(({ name }) => name))),
        tokens.map(({ name }) => name)
      ),
  ],
];

for (const [path, update] of targets) {
  const file = resolve(ROOT, path);
  const current = readFileSync(file, 'utf8');
  const next = update(current);
  if (!process.argv.includes('--check')) {
    writeFileSync(file, next);
    console.log(next === current ? `${path}: already up to date` : `${path}: regenerated`);
  } else if (next === current) {
    console.log(`${path}: class and token lists match the SCSS`);
  } else {
    console.error(`✗ ${path} is stale: its class or token lists differ from the SCSS.`);
    console.error('  Regenerate it: bun run docs:llms');
    process.exitCode = 1;
  }
}
