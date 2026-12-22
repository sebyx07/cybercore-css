# Stack

- **Framework:** Sass (`src/scss/`, `sass` with fatal deprecations) compiled to
  `dist/cybercore.css`; PostCSS with autoprefixer and cssnano for `dist/cybercore.min.css`. Icons
  are TypeScript modules under `src/icons/`, shipped as source.
- **Demo site:** React 19, React Router and Vite (`demo/`), TypeScript.
- **Tests:** vitest (`tests/`: the Sass compiles, classes and tokens are in the build, icons are
  valid); Playwright screenshots of every demo page (`tests/visual/`, run in a pinned Docker image
  by `scripts/visual.sh`).
- **Lint and format:** stylelint (BEM pattern, property order), ESLint, Prettier, `tsc`.
- **Toolchain:** bun installs the dependencies (`bun.lock`) and runs the scripts, at the version in
  `package.json` `packageManager`; Node 24 (`.nvmrc`) is the runtime of the tools. npm only packs and
  publishes. Using the package needs neither.
- **Gate:** `bin/check` locally; in CI the same steps as four parallel shards
  (`bin/check --shard <name>`, `.github/workflows/ci.yml`), then the `CI OK` job.
- **Runtime dependencies:** none, by rule (`bin/repo-guards`).

Exact versions are in `package.json`; Dependabot keeps them current.
