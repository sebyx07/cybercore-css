// bin/repo-guards, § Parity and § Toolchain: the shards ci.yml runs are the whole gate, and
// nothing can be dropped, skipped or forgiven silently. Each case runs the real script on a copy
// of the files it reads, with one thing broken.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import playwright from '../playwright.config';

const CHECK = 'bin/check';
const CI = '.github/workflows/ci.yml';
const RELEASE = '.github/workflows/release.yml';
const FILES = [
  CHECK,
  'bin/_dx.sh',
  'bin/repo-guards',
  '.dz/maintainer/reviewer.md',
  '.github/workflows',
  'CLAUDE.md',
  'README.md',
  'bun.lock',
  'llms.txt',
  'package.json',
];

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Runs the guards on a copy of the repository's files, after `edit` changed some of them. */
function guard(edit: Record<string, (source: string) => string> = {}, extra: string[] = []) {
  const root = mkdtempSync(join(tmpdir(), 'cybercore parity-'));
  dirs.push(root);
  for (const file of FILES) cpSync(file, join(root, file), { recursive: true });
  symlinkSync('CLAUDE.md', join(root, 'AGENTS.md'));
  for (const file of extra) writeFileSync(join(root, file), '');
  for (const [file, change] of Object.entries(edit)) {
    const source = readFileSync(join(root, file), 'utf8');
    const changed = change(source);
    expect(changed, `the edit of ${file} changes nothing`).not.toBe(source);
    writeFileSync(join(root, file), changed);
  }
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  return spawnSync('bash', ['bin/repo-guards'], { cwd: root, encoding: 'utf8' });
}

/** Expects the guards to fail and to say `message`. */
function rejects(edit: Record<string, (source: string) => string>, message: string) {
  const { status, stdout } = guard(edit);
  expect(stdout).toContain(message);
  expect(status).toBe(1);
}

const list = (...args: string[]) =>
  execFileSync('bash', [CHECK, '--list', ...args], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((line) => line.split('\t') as [shard: string, step: string, command: string]);
const listed = list();
const steps = listed.map(([, step]) => step);
const shards = [...new Set(listed.map(([shard]) => shard))];

/** The line of bin/check that defines a step. */
function definition(source: string, step: string): string {
  const line = source.split('\n').find((entry) => entry.trim().startsWith(`gate ${step} `));
  if (!line) throw new Error(`bin/check does not define ${step}`);
  return line;
}

describe('the full gate in bin/check', () => {
  it('is accepted as it stands', () => {
    const { status, stdout } = guard();
    expect(status, stdout).toBe(0);
  });

  /** The steps the guards name as lost after `edit`. */
  function lost(edit: (source: string) => string): string[] {
    const { status, stdout } = guard({ [CHECK]: edit });
    expect(status).toBe(1);
    const named = /these steps of the full gate: (.*)/.exec(stdout)?.[1] ?? '';
    return named.trim().split(' ').sort();
  }
  const edited = (source: string, change: (line: string, step: string) => string) =>
    steps.reduce((text, step) => {
      const line = definition(text, step);
      return text.replace(line, () => change(line, step));
    }, source);

  it('cannot lose a step', () => {
    expect(lost((s) => s.replace(definition(s, 'audit'), ''))).toEqual(['audit']);
    expect(lost((s) => s.replace(definition(s, 'audit'), (line) => `# ${line}`))).toEqual([
      'audit',
    ]);
    // Defined, but nothing reaches it.
    const dead = (source: string) => edited(source, (line) => `false && ${line.trim()}`);
    expect(lost((s) => dead(s))).toEqual([...steps].sort());
  });

  it('cannot keep the name of a step with a weaker command', () => {
    const weak = (source: string) => edited(source, (_, step) => `  gate ${step} static - true`);
    expect(lost(weak)).toEqual([...steps].sort());
    const forgiving = (s: string) => s.replace('--audit-level=low', '--audit-level=critical');
    expect(lost(forgiving)).toEqual(['audit']);
  });

  it('cannot gain a step that the guards do not pin', () => {
    rejects(
      { [CHECK]: (s) => s.replace('  gate guards ', '  gate extra static - true\n  gate guards ') },
      'does not pin: extra'
    );
  });

  it('is what `bun run check` runs, through scripts that exist', () => {
    rejects(
      { 'package.json': (s) => s.replace('"check": "bin/check"', '"check": "bin/check fast"') },
      '"check" script is not the gate'
    );
    rejects(
      { 'package.json': (s) => s.replace('"typecheck":', '"types":') },
      `package.json's "typecheck" script is not what the gate pins`
    );
  });

  const scripts = listed.flatMap(
    ([, , command]) => /^bun run --silent (\S+)$/.exec(command)?.[1] ?? []
  );
  it.each(scripts)('cannot run a script "%s" that checks nothing', (script) => {
    const body = new RegExp(`^( {4}"${script}": )".*"(,?)$`, 'm');
    rejects(
      { 'package.json': (s) => s.replace(body, '$1"true"$2') },
      `package.json's "${script}" script is not what the gate pins`
    );
  });

  it('cannot forgive a failing script, or define it twice', () => {
    const message = `package.json's "test" script is not what the gate pins`;
    rejects({ 'package.json': (s) => s.replace('"vitest run"', '"vitest run || true"') }, message);
    rejects(
      { 'package.json': (s) => s.replace(/^( {4}"clean": .*)$/m, '    "test": "true",\n$1') },
      message
    );
  });
});

describe('the shards in ci.yml', () => {
  const matrix = `shard: [${shards.join(', ')}]`;

  it.each(shards)('cannot lose the shard %s', (shard) => {
    const others = shards.filter((name) => name !== shard);
    // A shard brings along what its steps need, so a step can be in two of them.
    const kept = new Set(others.flatMap((name) => list('--shard', name)).map(([, step]) => step));
    const dropped = steps.filter((step) => !kept.has(step));
    const { status, stdout } = guard({
      [CI]: (s) => s.replace(/shard: \[.*\]/, `shard: [${others.join(', ')}]`),
    });
    expect(status).toBe(1);
    const named = /do not add up to the full gate; not run: (.*)/.exec(stdout)?.[1]?.trim();
    expect(named?.split(' ').sort()).toEqual([...dropped].sort());
  });

  it('cannot leave a new shard out', () => {
    rejects(
      { [CHECK]: (s) => s.replace('gate docs static', 'gate docs prose') },
      'do not add up to the full gate; not run: docs'
    );
  });

  it.each<[string, (source: string) => string]>([
    ['a smaller tier', (s) => s.replace('bin/check --shard "$SHARD"', 'bin/check fast')],
    ['a forgiven exit code', (s) => s.replace('--shard "$SHARD"', '--shard "$SHARD" || true')],
    ['a comment', (s) => s.replace('run: bin/check', '# run: bin/check')],
    ['a fixed shard', (s) => s.replace('${{ matrix.shard }}\n        run', 'static\n        run')],
  ])('cannot run %s instead of the gate', (_name, change) => {
    rejects({ [CI]: change }, 'does not run the gate');
  });

  /** ci.yml with another condition on the step named Gate. */
  const onGate = (source: string, condition: string) =>
    source.replace(/(- name: Gate\n\s+if: ).*/, (_, start: string) => `${start}${condition}`);
  const beforeStrategy = (source: string, line: string) =>
    source.replace('    strategy:', `    ${line}\n    strategy:`);

  it.each<[string, (source: string) => string]>([
    ['a skipped job', (s) => beforeStrategy(s, 'if: false')],
    ['a quoted key', (s) => beforeStrategy(s, '"if": false')],
    ['a tolerated failure', (s) => beforeStrategy(s, 'continue-on-error: true')],
    [
      'an excluded shard',
      (s) => s.replace(/( *)(shard: \[.*\])/, '$1$2\n$1exclude: [{ shard: test }]'),
    ],
    // Conditions that are right somewhere else, or nearly right.
    ['a gate for one shard only', (s) => onGate(s, "matrix.shard == 'visual'")],
    ['a gate after a failure only', (s) => onGate(s, "failure() && matrix.shard == 'visual'")],
    ['a gate for proven code only', (s) => onGate(s, "steps.changes.outputs.code == 'true'")],
    [
      'a docs-only skip of every shard',
      (s) => s.replace("        if: matrix.shard == 'visual' || matrix.shard == 'behaviour'\n", ''),
    ],
    ['a CI OK that is skipped with the gate', (s) => s.replace('    if: always()\n', '')],
  ])('cannot have %s', (_name, change) => {
    rejects({ [CI]: change }, 'could skip or forgive a shard');
  });

  it('are all behind CI OK, with any other job', () => {
    rejects(
      { [CI]: (s) => s.replace('needs: [gate]', 'needs: []') },
      "does not wait for the job 'gate'"
    );
    rejects(
      { [CI]: (s) => s.replace('\n  ci-ok:', '\n  extra:\n    runs-on: ubuntu-24.04\n\n  ci-ok:') },
      "does not wait for the job 'extra'"
    );
    rejects({ [CI]: (s) => s.replace('name: CI OK', 'name: Done') }, "no job named 'CI OK'");
  });

  it('match the matrix these tests edit', () => {
    const inFile = /shard: \[(.*)\]/.exec(readFileSync(CI, 'utf8'))?.[1]?.split(', ');
    expect(inFile?.sort(), matrix).toEqual([...shards].sort());
  });
});

describe('the release and the toolchain', () => {
  /** release.yml with another condition on the publish job. */
  function onPublish(source: string, condition: string): string {
    const [before = '', after = ''] = source.split('\n  publish:\n');
    return `${before}\n  publish:\n${after.replace(/^ {4}if: .*$/m, `    if: ${condition}`)}`;
  }
  const hotfix = `
  hotfix:
    runs-on: ubuntu-24.04
    steps:
      - run: npm publish
`;

  it.each<[string, (source: string) => string]>([
    [
      'without waiting for verify',
      (s) => s.replace('needs: [version, verify]', 'needs: [version]'),
    ],
    ['whatever verify said', (s) => onPublish(s, 'always()')],
    ['when verify was skipped', (s) => onPublish(s, '!failure()')],
    ['from another job', (s) => `${s}${hotfix}`],
  ])('cannot publish %s', (_name, change) => {
    rejects({ [RELEASE]: change }, 'can publish without the gate');
  });

  it('cannot stop publishing, or publish without provenance', () => {
    const message = 'does not publish the package';
    rejects({ [RELEASE]: (s) => s.replace('run: npm publish', 'run: npm pack') }, message);
    rejects({ [RELEASE]: (s) => s.replace(' --provenance', '') }, message);
    rejects(
      { [RELEASE]: (s) => s.replace('- name: Publish\n', '- name: Publish\n        if: false\n') },
      message
    );
  });

  it('cannot publish without the gate, or with a token', () => {
    rejects(
      {
        [RELEASE]: (s) =>
          s.replace('uses: ./.github/workflows/ci.yml', 'uses: ./.github/workflows/x.yml'),
      },
      'can publish without the gate'
    );
    rejects({ [RELEASE]: (s) => `${s}\n# x\nenv: NPM_TOKEN\n` }, 'uses an npm token');
  });

  it.each(['package-lock.json', 'yarn.lock'])('cannot have %s beside bun.lock', (lockfile) => {
    const { status, stdout } = guard({}, [lockfile]);
    expect(stdout).toContain('a second lockfile');
    expect(status).toBe(1);
  });

  it('cannot pin bun loosely or twice', () => {
    rejects(
      { 'package.json': (s) => s.replace(/"bun@[\d.]+"/, '"bun@latest"') },
      'does not pin bun'
    );
    rejects(
      { [CI]: (s) => s.replace('bun-version-file: package.json', "bun-version: '1.5.0'") },
      `${CI} sets up bun without`
    );
  });

  const workflows = readdirSync('.github/workflows').filter((file) =>
    readFileSync(join('.github/workflows', file), 'utf8').includes('oven-sh/setup-bun@')
  );
  it.each(workflows)('cannot cache the bun that %s downloads', (file) => {
    const workflow = `.github/workflows/${file}`;
    rejects(
      { [workflow]: (s) => s.replace(/^ *no-cache: true\n/m, '') },
      `${workflow} sets up bun`
    );
  });
});

describe('the browser tests', () => {
  it('run every file in one of the two halves', () => {
    const projects = playwright.projects ?? [];
    const half = (names: string[]) => projects.filter(({ name }) => names.includes(name ?? ''));
    // As scripts/visual.sh starts them
    const script = readFileSync('scripts/visual.sh', 'utf8');
    expect(script).toContain('--project=pages "$@"');
    expect(script).toContain('--project=behaviour --project=webkit "$@"');
    expect(projects.map(({ name }) => name).sort()).toEqual(['behaviour', 'pages', 'webkit']);
    // The first half takes all but one file, whatever it is called, and the second takes that one.
    expect(half(['pages'])).toMatchObject([{ testIgnore: 'behaviour.spec.ts' }]);
    expect(half(['pages'])[0]).not.toHaveProperty('testMatch');
    for (const project of half(['behaviour', 'webkit'])) {
      expect(project).toMatchObject({ testMatch: 'behaviour.spec.ts' });
    }
  });
});
