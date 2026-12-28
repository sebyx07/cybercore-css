// bin/check, with bin/_dx.sh, as a runner: which steps each mode runs, in what order, what it prints and how it
// exits. Every tool it calls is a stub that records its command line, so nothing is graded here.
// That CI runs all of it is tests/check-parity.test.ts.
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const FULL_STEPS = [
  'scripts/visual.sh --pull',
  'bun run --silent build:demo',
  'bun run --silent test:visual',
  'bun run --silent test:behaviour',
  'bun run --silent build:css',
  'bun run --silent check:size',
  'bun run --silent check:cdn',
  'bun run --silent check:package',
  'bun run --silent test',
  'bun run --silent lint:js',
  'bun run --silent lint:leaks',
  'bun run --silent typecheck',
  'bun run --silent format:check',
  'bun run --silent lint:css',
  'bun run --silent validate:icons',
  'bun audit --audit-level=low',
  'bin/docs-check',
  'bin/repo-guards',
];
const SHELL_TOOLS = ['dirname', 'tr', 'grep', 'sed', 'id', 'mktemp', 'mkfifo', 'rm', 'sort'].concat(
  ['getconf', 'sleep', 'cat', 'touch', 'git']
);

interface Options {
  /** A step whose command line contains this fails with exit 42. */
  fail?: string;
  /** Shell run by every stubbed step, after it was recorded and before it ends. */
  hook?: string;
  docker?: 'up' | 'down' | 'missing';
  bun?: string | null;
  /** What `bun install --frozen-lockfile --offline` prints; null: it fails. */
  install?: string | null;
  nodeModules?: boolean;
  jobs?: string;
  /** More files of the checkout. */
  files?: Record<string, string>;
  /** Commits the checkout as origin/main, then runs this shell in it. */
  since?: string;
  /** More environment variables. */
  env?: Record<string, string>;
  /** Changes bin/check itself, to see what the runner makes of a broken step table. */
  edit?: (source: string) => string;
}

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A checkout holding only bin/check and stubs, at a path that needs quoting. */
function fixture(options: Options) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'cyber check+[fixture]-')));
  dirs.push(root);
  const tools = join(root, 'tools');
  for (const dir of ['tools', 'bin', 'scripts']) mkdirSync(join(root, dir));
  for (const file of ['check', '_dx.sh']) {
    copyFileSync(join('bin', file), join(root, 'bin', file));
  }
  if (options.edit) {
    const check = join(root, 'bin/check');
    const source = readFileSync(check, 'utf8');
    const edited = options.edit(source);
    expect(edited === source, 'the edit of bin/check changes nothing').toBe(false);
    writeFileSync(check, edited);
  }
  if (options.nodeModules !== false)
    mkdirSync(join(root, 'node_modules/.bin'), { recursive: true });
  writeFileSync(join(root, '.nvmrc'), '24\n');
  writeFileSync(join(root, 'package.json'), '{\n  "packageManager": "bun@1.5.0"\n}\n');
  writeFileSync(join(root, 'sample.md'), 'sample');
  for (const [file, text] of Object.entries(options.files ?? {})) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }

  for (const tool of SHELL_TOOLS) symlinkSync(`/usr/bin/${tool}`, join(tools, tool));
  const stub = (path: string, body: string) => {
    writeFileSync(path, `#!/bin/bash\n${body}\n`);
    chmodSync(path, 0o755);
  };
  const step = (name: string) => `
call="${name}\${*:+ $*}"
echo "$call" >> "$LOG"
${options.hook ?? ''}
case "$call" in *"$FAIL"*) [ -z "$FAIL" ] || exit 42 ;; esac
exit 0`;

  stub(join(tools, 'node'), `case "$1" in -*) echo 24.0.0; exit 0 ;; esac${step('node')}`);
  if (options.bun !== null) {
    const install =
      options.install === undefined ? 'Checked 1 install (no changes)' : options.install;
    stub(
      join(tools, 'bun'),
      `case "$1" in
  --version) echo ${options.bun ?? '1.5.0'}; exit 0 ;;
  install) ${install === null ? 'echo "error: lockfile is frozen" >&2; exit 1' : `echo '${install}'; exit 0`} ;;
esac${step('bun')}`
    );
  }
  stub(join(tools, 'bunx'), step('bunx'));
  if (options.docker !== 'missing') {
    const info = options.docker === 'down' ? 'exit 1' : 'exit 0';
    stub(
      join(tools, 'docker'),
      `[ "$1" != info ] || ${info}\nprintf 'docker argument: <%s>\\n' "$@"${step('docker')}`
    );
  }
  stub(join(root, 'bin/repo-guards'), step('bin/repo-guards'));
  stub(join(root, 'bin/docs-check'), step('bin/docs-check'));
  stub(join(root, 'scripts/visual.sh'), step('scripts/visual.sh'));

  if (options.since !== undefined) {
    const commit = 'git init -q; git add -A; git -c user.name=t -c user.email=t@t commit -qm x';
    const main = 'git update-ref refs/remotes/origin/main HEAD';
    const script = `${commit}; ${main}\n${options.since}`;
    expect(spawnSync('/bin/bash', ['-ec', script], { cwd: root }).status).toBe(0);
  }

  const log = join(root, 'calls');
  const env = {
    PATH: tools,
    HOME: root,
    LOG: log,
    FAIL: options.fail ?? '',
    ROOT_DIR: root,
    ...(options.jobs ? { BIN_CHECK_JOBS: options.jobs } : {}),
    ...options.env,
  };
  const calls = () =>
    existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
  return { root, env, calls };
}

function runGate(args: string[] = [], options: Options = {}) {
  const { root, env, calls } = fixture(options);
  const result = spawnSync('/bin/bash', [join(root, 'bin/check'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env,
    timeout: 20_000,
  });
  return { ...result, root, env, calls: calls() };
}

const withoutDocker = (calls: string[]) => calls.filter((call) => !call.startsWith('docker '));

describe('bin/check, the full gate', () => {
  it('runs every step once, and the workflow linters from their pinned images', () => {
    const { status, stderr, stdout, calls, root } = runGate();
    expect(status, stderr).toBe(0);
    expect(withoutDocker(calls).sort()).toEqual([...FULL_STEPS].sort());
    const linters = calls.filter((call) => call.startsWith('docker '));
    expect(linters).toHaveLength(2);
    expect(linters.join('\n')).toMatch(/rhysd\/actionlint:1\.7\.12@sha256:[a-f0-9]{64} -color/);
    expect(linters.join('\n')).toMatch(
      /ghcr\.io\/zizmorcore\/zizmor:1\.33\.1@sha256:[a-f0-9]{64} --format=github \.github\/workflows/
    );
    // One argument, although the checkout path has a space and glob characters.
    expect(stdout).toContain(`docker argument: <${root}:/repo:ro>`);
    expect(stdout).toMatch(/bin\/check full: GREEN in \d+\.\ds/);
  });

  it('starts a step only when the steps it needs are green', () => {
    const { calls } = runGate();
    const at = (step: string) => calls.indexOf(`bun run --silent ${step}`);
    expect(at('test:visual')).toBeGreaterThan(at('build:demo'));
    expect(at('test:visual')).toBeGreaterThan(calls.indexOf('scripts/visual.sh --pull'));
    expect(at('check:size')).toBeGreaterThan(at('build:css'));
    expect(at('check:package')).toBeGreaterThan(at('build:css'));
  });

  it('runs steps side by side: two that wait for each other both finish', () => {
    // Each of the two waits for the file the other one writes when it starts.
    const waitFor = (tenths: number) => `case "$call" in
  *lint:css) mine=css other=js ;;
  *lint:js) mine=js other=css ;;
  *) mine='' ;;
esac
if [ -n "$mine" ]; then
  touch "$ROOT_DIR/$mine"
  for _ in {1..${tenths}}; do [ ! -e "$ROOT_DIR/$other" ] || break; sleep 0.1; done
  [ -e "$ROOT_DIR/$other" ] || exit 9
fi`;
    expect(runGate(['--shard', 'static'], { hook: waitFor(100), jobs: '4' }).status).toBe(0);
    expect(runGate(['--shard', 'static'], { hook: waitFor(2), jobs: '1' }).status).toBe(1);
  });

  it('prints the output of a step in one piece', () => {
    const hook = 'echo "first $call"; sleep 0.2; echo "last $call"';
    const lines = runGate([], { hook, jobs: '20' }).stdout.split('\n');
    for (const call of FULL_STEPS) {
      expect(lines[lines.indexOf(`first ${call}`) + 1]).toBe(`last ${call}`);
    }
  });

  it('fails when a step fails, whichever it is, and says how to rerun it', () => {
    // Every step that can start fails; the ones that need them cannot start.
    const { status, stdout } = runGate([], { hook: 'exit 42' });
    const blocked = ['test:visual', 'test:behaviour', 'check:size', 'check:cdn', 'check:package'];
    const failing = FULL_STEPS.filter((step) => !blocked.some((name) => step.endsWith(name)));
    expect(status).toBe(1);
    expect(stdout).toContain(
      `bin/check full: FAILED (${failing.length + 2} failed, ${blocked.length} not run)`
    );
    for (const command of failing) {
      expect(stdout).toContain(`failing command: ${command}\n`);
    }
    for (const linter of ['rhysd/actionlint', 'ghcr.io/zizmorcore/zizmor']) {
      expect(stdout).toMatch(new RegExp(`failing command: docker run [^\\n]*${linter}`));
    }
  });

  it('fails when only the last step of a chain fails', () => {
    for (const fail of ['test:visual', 'test:behaviour', 'check:package']) {
      const { status, stdout } = runGate([], { fail });
      expect(status).toBe(1);
      expect(stdout).toContain('FAILED (1 failed, 0 not run)');
      expect(stdout).toContain('(exit 42, ');
    }
  });

  it('keeps going after a failure, but not with the steps that needed the failed one', () => {
    const { status, stdout, calls } = runGate([], { fail: 'build:demo' });
    expect(status).toBe(1);
    expect(stdout).toContain('visual: not run because build:demo did not pass');
    expect(stdout).toContain('behaviour: not run because build:demo did not pass');
    expect(withoutDocker(calls).sort()).toEqual(
      FULL_STEPS.filter((step) => !/test:(visual|behaviour)$/.test(step)).sort()
    );
  });

  it('fails a step whose shell is killed before it reports, and does not wait for it', () => {
    const hook = `case "$call" in
  *lint:css) echo $$ > "$ROOT_DIR/pid"; kill -9 $PPID; sleep 60 ;;
esac`;
    const { status, stdout, root, calls } = runGate([], { hook });
    expect(status).toBe(1);
    expect(stdout).toContain('✗ lint:css (exit 137, ');
    expect(stdout).toContain('killed before it could report');
    expect(stdout).toMatch(/failing command: bun run --silent lint:css\n/);
    // The others were graded, and what the killed shell had started is gone.
    expect(withoutDocker(calls).sort()).toEqual([...FULL_STEPS].sort());
    const orphan = readFileSync(join(root, 'pid'), 'utf8').trim();
    const { stdout: stat } = spawnSync('ps', ['-o', 'stat=', '-p', orphan], { encoding: 'utf8' });
    expect(stat.replace(/^Z.*/, '').trim()).toBe('');
  });

  it('counts every step once when a read runs out of time in the middle of a line', () => {
    // What it has read by then is lost to the next one. It takes a step that ends just as the second
    // does; here it happens to the first line that arrives.
    const read = `() {
  case " $* " in *' -t '*)
    if [ -z "\${cut:-}" ] && builtin read -r -n 1 -t 5; then cut=1; return 142; fi ;;
  esac
  builtin read "$@"
}`;
    const { status, stdout, stderr } = runGate([], { env: { 'BASH_FUNC_read%%': read } });
    expect(stderr).toBe('');
    expect(stdout.match(/^ {2}✔ \S+ \(\d+\.\ds\)$/gm)).toHaveLength(FULL_STEPS.length + 2);
    expect(stdout).toMatch(/bin\/check full: GREEN in \d+\.\ds/);
    expect(status).toBe(0);
  });

  it('is never green when a step did not run, whatever the reason', () => {
    // A typo in the table: the step waits for one that does not exist.
    const { status, stdout, calls } = runGate([], {
      edit: (source) =>
        source.replace('gate check:size build build:css', 'gate check:size build typo'),
    });
    expect(calls).not.toContain('bun run --silent check:size');
    expect(stdout).toContain('check:size: not run because typo did not pass');
    expect(stdout).toContain('bin/check full: FAILED (0 failed, 1 not run)');
    expect(stdout).not.toContain('GREEN');
    expect(status).toBe(1);
    // An empty table, and a scheduler that starts nothing.
    for (const [from, to] of [
      ['  *) full_steps ;;', '  *) ;;'],
      ['\nstart_ready\nwhile', '\nwhile'],
    ] as const) {
      const broken = runGate([], { edit: (source) => source.replace(from, to) });
      expect(broken.stdout).not.toContain('GREEN');
      expect(broken.status).toBe(1);
      expect(broken.calls).toEqual([]);
    }
  });

  it('prints a rerun command that works as it stands', () => {
    const { stdout, root, env } = runGate([], { fail: 'rhysd/actionlint' });
    const rerun = /rerun:\s+(docker run[^\n]+)/.exec(stdout)?.[1];
    const replay = spawnSync('/bin/bash', ['-c', rerun ?? 'exit 1'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...env, FAIL: '' },
    });
    expect(replay.status).toBe(0);
    expect(replay.stdout).toContain(`docker argument: <${root}:/repo:ro>`);
  });

  it('leaves no step running when it is stopped', async () => {
    const { root, env } = fixture({ hook: 'echo $$ >> "$ROOT_DIR/pids"; sleep 60' });
    const gate = spawn('/bin/bash', [join(root, 'bin/check')], { cwd: root, env, stdio: 'ignore' });
    const pids = () =>
      existsSync(join(root, 'pids'))
        ? readFileSync(join(root, 'pids'), 'utf8').split('\n').filter(Boolean).map(Number)
        : [];
    await expect.poll(() => pids().length, { timeout: 10_000 }).toBeGreaterThan(0);
    const exited = new Promise((resolve) => gate.on('exit', resolve));
    gate.kill('SIGTERM');
    expect(await exited).toBe(143);
    // A zombie (Z) has ended; in a container without an init nothing reaps it.
    const alive = () =>
      spawnSync('ps', ['-o', 'stat=', '-p', pids().join(',')], { encoding: 'utf8' })
        .stdout.split('\n')
        .filter((stat) => stat && !stat.startsWith('Z'));
    await expect.poll(alive, { timeout: 5_000 }).toEqual([]);
  });
});

describe('bin/check, a missing environment (exit 75, nothing graded)', () => {
  it.each<[string, Options, string]>([
    ['the Docker daemon is down', { docker: 'down' }, 'docker daemon'],
    ['Docker is not installed', { docker: 'missing' }, 'docker is not installed'],
    ['bun is not installed', { bun: null }, 'found none'],
    ['bun is older than package.json pins', { bun: '1.4.9' }, 'found 1.4.9'],
    ['bun is another major', { bun: '2.0.0' }, 'found 2.0.0'],
    ['node_modules is missing', { nodeModules: false }, 'node_modules is not installed'],
    ['bun.lock and package.json disagree', { install: null }, 'lockfile is frozen'],
  ])('%s', (_name, options, message) => {
    const { status, stderr, calls } = runGate([], options);
    expect(status).toBe(75);
    expect(stderr).toContain(message);
    expect(stderr).toContain('fix:');
    expect(calls).toEqual([]);
  });

  it('accepts a newer bun of the same major', () => {
    expect(runGate(['fast'], { bun: '1.12.0' }).status).toBe(0);
  });
});

describe('bin/check, the smaller tiers', () => {
  it('fast runs the guards, the linters, types, formatting and the tests, without Docker', () => {
    const { status, stdout, calls } = runGate(['fast'], { docker: 'missing' });
    expect(status).toBe(0);
    expect(stdout).toContain('bin/check fast: GREEN');
    expect(calls.sort()).toEqual([
      'bin/repo-guards',
      'bun run --silent format:check',
      'bun run --silent lint:css',
      'bun run --silent lint:js',
      'bun run --silent lint:leaks',
      'bun run --silent test',
      'bun run --silent typecheck',
    ]);
  });

  it('files runs the tools on the named files only, without Docker', () => {
    const { status, calls } = runGate(['files', 'sample.md'], { docker: 'missing' });
    expect(status).toBe(0);
    expect(calls.sort()).toEqual([
      'bun fmt --no-script --check sample.md',
      'node scripts/related-tests.ts sample.md',
    ]);
  });

  // One of each kind, at paths that need quoting where the shell would split or expand them.
  const files = {
    'src/scss/_a b.scss': '',
    'src/icons/$x.ts': '',
    'demo/src/App.tsx': '{open && <Panel />}',
    'demo/src/Plain.tsx': '<Panel />',
    'demo/vite/plugin.ts': '',
    'tool.config.js': '',
    'bin/tool': '',
    'page.html': '',
    'art.png': '',
  };
  const graded = [
    'bunx --no-install eslint --quiet --config eslint.leaks.config.js demo/src/App.tsx',
    'bunx --no-install stylelint src/scss/_a b.scss',
    'bun check --no-script --no-follow-imports -p demo/tsconfig.json demo/src/App.tsx demo/src/Plain.tsx',
    'bun check --no-script --no-follow-imports -p demo/tsconfig.node.json demo/vite/plugin.ts',
    'bun check --no-script --no-follow-imports -p tsconfig.json src/icons/$x.ts',
    'bun lint --no-script src/icons/$x.ts demo/src/App.tsx demo/src/Plain.tsx demo/vite/plugin.ts tool.config.js',
  ];

  it('files gives each kind of file to the tools that read it', () => {
    const { status, stdout, calls } = runGate(['files', ...Object.keys(files)], { files });
    expect(status, stdout).toBe(0);
    for (const call of graded) expect(calls).toContain(call);
    expect(calls).toHaveLength(graded.length + 2);
    expect(stdout).toContain('not graded, no step reads them: art.png');
  });

  it('files asks for a test about a file that nothing else grades', () => {
    const paths = ['bin/tool', 'page.html', 'bunfig.toml', '.prettierrc'];
    const more = { ...files, 'bunfig.toml': '', '.prettierrc': '' };
    const { calls, stdout } = runGate(['files', ...paths], { files: more });
    expect(calls).toEqual([`node scripts/related-tests.ts --required ${paths.join(' ')}`]);
    expect(stdout).not.toContain('not graded');
  });

  it('files is not green when no step reads the file', () => {
    const { status, stderr, stdout, calls } = runGate(['files', 'art.png'], { files });
    expect(status).toBe(2);
    expect(stderr).toContain('no step reads art.png');
    expect(stdout).not.toContain('GREEN');
    expect(calls).toEqual([]);
  });

  it('changed grades what differs from origin/main: committed, uncommitted and new', () => {
    const since = `
      echo x >> tool.config.js; git add tool.config.js
      git -c user.name=t -c user.email=t@t commit -qm y
      echo x >> 'src/scss/_a b.scss'
      echo x > 'new file.md'
      rm sample.md`;
    const { status, stdout, calls } = runGate(['changed'], { files, since, docker: 'missing' });
    expect(status, stdout).toBe(0);
    expect(calls.sort()).toEqual([
      'bin/repo-guards',
      'bun fmt --no-script --check src/scss/_a b.scss tool.config.js new file.md',
      'bun lint --no-script tool.config.js',
      'bunx --no-install stylelint src/scss/_a b.scss',
      'node scripts/related-tests.ts src/scss/_a b.scss tool.config.js new file.md',
    ]);
  });

  it('changed says which staged content it did not see', () => {
    const since = `
      echo x >> sample.md; git add sample.md; git show HEAD:sample.md > sample.md
      echo x > gone.md; git add gone.md; rm gone.md
      echo x >> tool.config.js; git add tool.config.js`;
    const { stdout, calls } = runGate(['changed'], { files, since });
    expect(calls).not.toContain('bun fmt --no-script --check sample.md');
    expect(stdout).toMatch(/not graded, staged .*: gone\.md sample\.md \n/);
  });

  it('cuts short a failing command that names too many files to read', () => {
    const many = Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [`docs/a-long-name-${i}.md`, ''])
    );
    const { status, stdout } = runGate(['files', ...Object.keys(many)], {
      files: many,
      fail: 'bun fmt',
    });
    expect(status).toBe(1);
    expect(stdout).toMatch(/failing command: bun fmt --no-script --check .*…\n/);
    expect(stdout).toContain('rerun:           bin/check files <the files the output above names>');
    expect(Math.max(...stdout.split('\n').map((line) => line.length))).toBeLessThan(300);
  });

  it('changed runs the guards when nothing differs, and needs an origin/main', () => {
    expect(runGate(['changed'], { since: '' }).calls).toEqual(['bin/repo-guards']);
    const { status, stderr, calls } = runGate(['changed']);
    expect(status).toBe(75);
    expect(stderr).toContain('git fetch origin main');
    expect(calls).toEqual([]);
  });

  it('a shard runs its own steps, and needs Docker only when one of them does', () => {
    const { status, calls } = runGate(['--shard', 'build'], { docker: 'missing' });
    expect(status).toBe(0);
    expect(calls.sort()).toEqual([
      'bun run --silent build:css',
      'bun run --silent build:demo',
      'bun run --silent check:cdn',
      'bun run --silent check:package',
      'bun run --silent check:size',
    ]);
    expect(runGate(['--shard', 'visual'], { docker: 'missing' }).status).toBe(75);
    expect(runGate(['--shard', 'static'], { docker: 'missing' }).status).toBe(75);
  });

  it('a shard also runs the steps its own ones need from another shard', () => {
    expect(withoutDocker(runGate(['--shard', 'visual']).calls).sort()).toEqual([
      'bun run --silent build:demo',
      'bun run --silent test:visual',
      'scripts/visual.sh --pull',
    ]);
    expect(withoutDocker(runGate(['--shard', 'behaviour']).calls).sort()).toEqual([
      'bun run --silent build:demo',
      'bun run --silent test:behaviour',
      'scripts/visual.sh --pull',
    ]);
  });

  it.each(['0', '-1', '08', '1.5', 'two', ' ', '99999999999999999999'])(
    'rejects BIN_CHECK_JOBS=%j as a usage error',
    (jobs) => {
      const { status, stdout, stderr, calls } = runGate([], { jobs });
      expect(stdout).not.toContain('GREEN');
      expect(stderr).toContain('BIN_CHECK_JOBS');
      expect(status).toBe(2);
      expect(calls).toEqual([]);
    }
  );

  it.each([
    [['--shard', 'nope']],
    [['--shard']],
    [['files']],
    [['files', 'no-such-file']],
    [['changed', 'sample.md']],
    [['typo']],
  ])('rejects %j as a usage error', (args) => {
    const { status, calls } = runGate(args);
    expect(status).toBe(2);
    expect(calls).toEqual([]);
  });
});
