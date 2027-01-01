// bin/api-diff: what counts as a removal. The registry is a stub that hands out a package made here.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const NODE = spawnSync('node', ['-p', 'process.execPath'], { encoding: 'utf8' }).stdout.trim();
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

interface Framework {
  /** Modules of the default bundle, and the ones that ship as Sass only: name and CSS. */
  bundle: Record<string, string>;
  sassOnly?: Record<string, string>;
}

function write(scss: string, { bundle, sassOnly = {} }: Framework) {
  mkdirSync(join(scss, 'components'), { recursive: true });
  for (const [name, css] of Object.entries({ ...bundle, ...sassOnly })) {
    writeFileSync(join(scss, 'components', `_${name}.scss`), css);
  }
  const use = (names: string[], rule: string, path: string) =>
    names.map((name) => `@${rule} "${path}${name}";\n`).join('');
  const all = Object.keys({ ...bundle, ...sassOnly });
  writeFileSync(join(scss, 'cybercore.scss'), use(Object.keys(bundle), 'use', 'components/'));
  writeFileSync(join(scss, 'components/_index.scss'), use(all, 'forward', ''));
  for (const group of ['effects', 'utilities']) {
    mkdirSync(join(scss, group));
    writeFileSync(join(scss, group, '_index.scss'), '');
  }
}

/** Runs bin/api-diff on a checkout of `here`, with `published` on npm (null: npm fails). */
function diff(published: Framework | null, here: Framework, leaveFile = false) {
  const parent = mkdtempSync(join(tmpdir(), 'cybercore api-'));
  dirs.push(parent);
  const root = join(parent, 'checkout');
  const home = join(parent, 'home');
  const temp = join(parent, 'tmp');
  mkdirSync(home);
  mkdirSync(temp);
  for (const dir of ['bin', 'tools', 'registry/package']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  for (const file of ['api-diff', '_dx.sh']) {
    copyFileSync(join(ROOT, 'bin', file), join(root, 'bin', file));
  }
  symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'));
  writeFileSync(join(root, '.nvmrc'), '24\n');
  writeFileSync(
    join(root, 'package.json'),
    '{\n  "name": "cybercore-css",\n  "packageManager": "bun@1.5.0"\n}\n'
  );
  write(join(root, 'src/scss'), here);
  if (published) write(join(root, 'registry/package/src/scss'), published);
  const stubs = {
    bun: 'case "$1" in --version) echo 1.5.0 ;; *) echo "(no changes)" ;; esac',
    // On this VM, mise where creates .local and .cache in HOME even when it finds no Node.
    mise: 'mkdir -p "$HOME/.local" "$HOME/.cache"; exit 1',
    npm: `${leaveFile ? `touch '${root}/unexpected'\n` : ''}${
      published ? `tar -czf p.tgz -C '${root}/registry' package && echo p.tgz` : 'exit 1'
    }`,
  };
  for (const [name, body] of Object.entries(stubs)) {
    writeFileSync(join(root, 'tools', name), `#!/bin/bash\n${body}\n`);
    chmodSync(join(root, 'tools', name), 0o755);
  }
  symlinkSync(NODE, join(root, 'tools/node'));
  const before = readdirSync(root);
  const { status, stdout, stderr } = spawnSync('bash', [join(root, 'bin/api-diff')], {
    encoding: 'utf8',
    env: {
      // The mise stub cannot put a real npm before the registry stub.
      PATH: `${join(root, 'tools')}:/usr/bin:/bin`,
      HOME: home,
      TMPDIR: temp,
    },
  });
  // mktemp names them tmp.…; Node keeps a compile cache beside them.
  const left = readdirSync(temp).filter((name) => name.startsWith('tmp.'));
  expect(left, 'temporary files left behind').toEqual([]);
  expect(readdirSync(home)).toEqual(expect.arrayContaining(['.local', '.cache']));
  expect(readdirSync(root), 'files left in the checkout').toEqual(before);
  return { status, stdout, stderr };
}

const button = '.cyber-btn { --btn-size: 1px; }';

it('detects unexpected files left in the checkout', () => {
  expect(() => diff(null, { bundle: { btn: button } }, true)).toThrow('files left in the checkout');
});

it('accepts what is only added', () => {
  const more = { btn: `${button} .cyber-btn--big { top: 0; }` };
  const { status, stdout } = diff({ bundle: { btn: button } }, { bundle: more });
  expect(stdout).toContain('+ cyber-btn--big');
  expect(status).toBe(0);
});

it.each<[string, Framework, string]>([
  [
    'a class',
    { bundle: { btn: '.x { --btn-size: 1px; }' } },
    'cyber-btn (components, components/btn, cybercore)',
  ],
  [
    'a custom property',
    { bundle: { btn: '.cyber-btn { top: 0; }' } },
    '--btn-size (components, components/btn, cybercore)',
  ],
  ['a module from the bundle', { bundle: {}, sassOnly: { btn: button } }, 'cyber-btn (cybercore)'],
])('reports the removal of %s', (_, here, name) => {
  const { status, stdout } = diff({ bundle: { btn: button } }, here);
  expect(stdout.split('REMOVED (breaking):\n')[1]).toContain(`    - ${name}\n`);
  expect(status).toBe(1);
});

it('reports the removal of a class that ships as Sass only', () => {
  const published = { bundle: { btn: button }, sassOnly: { orb: '.cyber-orb { top: 0; }' } };
  const { status, stdout } = diff(published, { bundle: { btn: button } });
  expect(stdout).toContain('- cyber-orb');
  expect(status).toBe(1);
});

// A page can load one module file and not the others.
it.each(['bundle', 'sassOnly'] as const)(
  'reports a class that moves to another module (%s)',
  (list) => {
    const orb = '.cyber-orb { top: 0; }';
    const published = { bundle: { btn: button }, [list]: { btn: button, a: orb, b: '' } };
    const here = { bundle: { btn: button }, [list]: { btn: button, a: '', b: orb } };
    const { status, stdout } = diff(published, here);
    expect(stdout).toContain('- cyber-orb (components/a)\n');
    expect(stdout).toContain('+ cyber-orb (components/b)\n');
    expect(status).toBe(1);
  }
);

it('compares nothing, and says so, when the registry does not answer', () => {
  const { status, stderr } = diff(null, { bundle: { btn: button } });
  expect(status).toBe(75);
  expect(stderr).toContain('could not download');
});
