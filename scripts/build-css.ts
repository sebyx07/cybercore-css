// Builds the CSS the package ships. The one definition of the build: package.json's build:css*
// scripts, the gate and the tests all run this file; the tests pass --out to stay out of dist/.
//
//   bun run build:css                                   dist/cybercore.css + dist/cybercore.min.css
//   node scripts/build-css.ts [--out <dir>] [target]…   targets: expanded, minified, optimize
//
// expanded: the readable build with its source map. minified: the compressed build, then optimize,
// which runs PostCSS (autoprefixer and cssnano, postcss.config.js) over cybercore.min.css in place.
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const ENTRY = 'src/scss/cybercore.scss';
// Sass deprecations up to this version are errors.
const SASS = ['--fatal-deprecation=1.108.2'];

const { values, positionals } = parseArgs({
  options: { out: { type: 'string', default: 'dist' } },
  allowPositionals: true,
});
const css = join(values.out, 'cybercore.css');
const min = join(values.out, 'cybercore.min.css');

/** Runs a dependency's command line; rejects when it fails. Its output goes to the terminal. */
function run(bin: string, args: string[]): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(join(ROOT, 'node_modules/.bin', bin), args, {
      cwd: ROOT,
      stdio: 'inherit',
    });
    child.on('error', fail);
    child.on('close', (code) => {
      if (code === 0) done();
      else fail(new Error(`${bin} ${args.join(' ')} exited ${code}`));
    });
  });
}

// --config: postcss-cli looks for it beside the CSS file, and --out may be outside the repo.
const optimize = () =>
  run('postcss', [min, '-o', min, '--no-map', '--env', 'production', '--config', ROOT]);

const TARGETS = new Map<string, () => Promise<void>>([
  ['expanded', () => run('sass', [`${ENTRY}:${css}`, '--style=expanded', ...SASS])],
  [
    'minified',
    async () => {
      // --no-charset: no byte order mark. postcss.config.js writes the few symbols as escapes.
      const flags = ['--style=compressed', '--no-source-map', '--no-charset', ...SASS];
      await run('sass', [`${ENTRY}:${min}`, ...flags]);
      await optimize();
    },
  ],
  ['optimize', optimize],
]);

const names = new Set(positionals.length > 0 ? positionals : ['expanded', 'minified']);
// minified ends with optimize, on the same file: together they would race.
if (names.has('minified')) names.delete('optimize');
const unknown = [...names].filter((name) => !TARGETS.has(name));
if (unknown.length > 0) {
  console.error(`✗ unknown target ${unknown.join(', ')}; use ${[...TARGETS.keys()].join(', ')}`);
  process.exit(2);
}

// In parallel: the targets write different files.
const results = await Promise.allSettled([...names].map(async (name) => TARGETS.get(name)?.()));
for (const result of results) {
  if (result.status === 'rejected') {
    console.error(`✗ ${(result.reason as Error).message}`);
    process.exitCode = 1;
  }
}
