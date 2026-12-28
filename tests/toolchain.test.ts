// The linter, type checker and formatter are bun's own, reading the ESLint, TypeScript and Prettier
// configurations. This plants errors in a copy of the configuration, so an update of bun or a change
// of the configuration that stops grading something fails here, not silently.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const CONFIGURATION = ['package.json', 'bunfig.toml', 'eslint.config.js', 'eslint.leaks.config.js']
  .concat(['tsconfig.json', 'demo/tsconfig.json', 'demo/tsconfig.node.json'])
  .concat(['demo/src/vite-env.d.ts'])
  .concat(['.prettierrc', '.prettierignore', '.gitignore']);
/** The three projects are never empty: that is an error of its own. */
const CLEAN = {
  'scripts/clean.ts': 'export const a = 1;\n',
  'demo/vite.config.ts': 'export const b = 1;\n',
  'demo/src/Clean.tsx':
    'export function Clean({ open }: { open: boolean }) {\n  return <p>{open && <b>1</b>}</p>;\n}\n',
};

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Runs a script of package.json on a project that holds only these files. */
function run(script: string, files: Record<string, string>, ...args: string[]) {
  const root = mkdtempSync(join(tmpdir(), 'cybercore-tools-'));
  dirs.push(root);
  for (const file of CONFIGURATION) cpSync(join(ROOT, file), join(root, file));
  symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'));
  for (const [file, text] of Object.entries({ ...CLEAN, ...files })) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  const { status, stdout, stderr } = spawnSync('bun', ['run', '--silent', script, ...args], {
    cwd: root,
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
}

it.each(['lint:js', 'lint:leaks', 'typecheck', 'format:check'])('%s passes clean files', (name) => {
  const { status, output } = run(name, {});
  expect(status, output).toBe(0);
});

describe('the linter', () => {
  const component = `import { useState } from 'react';

export function Bad({ items, open }: { items: string[]; open: boolean }) {
  if (open) useState(0);
  Promise.resolve(1);
  return (
    <div>
      {items.map((item) => <li>{item == 'a'}</li>)}
      <img src="a.png" />
      {items.length && <b>1</b>}
    </div>
  );
}
`;

  it('finds an error of every family of rules', () => {
    const { status, output } = run('lint:js', { 'demo/src/Bad.tsx': component }, '-f', 'unix');
    expect(status).toBe(1);
    for (const rule of [
      'eqeqeq',
      '@typescript-eslint/no-floating-promises', // needs types
      'react-hooks/rules-of-hooks',
      '@eslint-react/no-missing-key', // runs in JavaScript, as the next one
      'jsx-a11y-x/alt-text',
    ]) {
      expect(output).toContain(rule);
    }
  });

  it('leaves one rule to ESLint, which finds it', () => {
    const { status, output } = run('lint:leaks', { 'demo/src/Bad.tsx': component });
    expect(status).toBe(1);
    expect(output).toContain('@eslint-react/no-leaked-conditional-rendering');
    expect(output).toContain('1 problem');
  });
});

it.each(['scripts/bad.ts', 'demo/src/bad.ts', 'demo/vite/bad.ts'])(
  'the type checker finds an error in %s',
  (file) => {
    const { status, output } = run('typecheck', { [file]: 'export const a: number = "1";\n' });
    expect(status).toBe(1);
    expect(output).toContain('TS2322');
    expect(output).toContain(file);
  }
);

it('the formatter checks every kind of file, wherever this repository has them', () => {
  const files = {
    'src/scss/components/_bad.scss': '.a{top:0}',
    'src/icons/bad.ts': 'export const a={a:1}',
    'demo/src/bad.tsx': 'export const a=<p  />',
    'demo/scripts/bad.mjs': 'export const a={a:1}',
    'bad.config.js': 'export default {a:1}',
    'demo/bad.json': '{"a":1}',
    'docs/bad.md': '* a\n\n\n* b',
    '.github/workflows/bad.yml': 'a:   1',
  };
  const { status, output } = run('format:check', files);
  expect(status).toBe(1);
  for (const file of Object.keys(files)) expect(output).toContain(file);
});
