# .github/ — workflows, Dependabot, issue and pull-request forms

Read before editing anything here. A change under `.github/` never shares a pull request with framework or demo code, and outside contributors' changes to it are declined (owner only).

## What runs when

| File | Trigger | Does |
|---|---|---|
| `workflows/ci.yml` | every pull request, push to `main`, and `workflow_call` from `release.yml` | one `gate` job per shard of `bin/check`, in parallel: `static` (guards, linters, types, docs, workflow lint, audit), `test`, `build` (CSS, demo, size budget, `npm pack` + install), `visual` (the screenshots) and `behaviour` (the behaviour tests, two engines), both in a pinned Docker image; then the aggregate **`CI OK`** |
| `workflows/release.yml` | push to `main` touching `package.json`, or manual on `main` | publishes to npm only when the version is not on npm yet: `version` → `verify` (calls `ci.yml`) → `publish` (trusted publishing, environment `release`) → `github-release` (tag + release from CHANGELOG) → `site` (starts `deploy.yml`) → `live` (`bin/live --wait 20`). `publish` runs `check:cdn` first: the hash in `demo/src/data/cdn.json` must be the one of the file it is about to publish |
| `workflows/deploy.yml` | every push to `main`, or started by `release.yml` (pull requests build the demo in `ci.yml`, not here) | builds the CSS and the demo, deploys `demo/dist` to GitHub Pages; not while `cdn.json` names a version npm does not have: `release.yml` starts it then |
| `dependabot.yml` | weekly, Monday | bun and GitHub Actions: minor+patch as one PR per ecosystem, majors individually, at most 3 open version-update PRs per ecosystem, 14-day cooldown; no auto-merge workflow. Security updates exist for actions only: for bun, `bun audit` in the gate stands in |
| `zizmor.yml` | read by the gate's `zizmor` step | the one accepted zizmor exception, with its reason |

The release procedure, its failure modes and the one-time setup: `RELEASE.md`.

## Rules (each one has bitten somewhere)

- **`CI OK` is the only required check.** Add or rename jobs freely, but list every job in `ci-ok`'s `needs`, or it stops gating. On a change that touches only `*.md` or `docs/` the `visual` and `behaviour` jobs do nothing; the demo is still built, in the `build` shard, and nothing else is ever skipped. Never `continue-on-error`. Guard: `bin/repo-guards` (the job, its `needs`, and every `if:` with the step it is on: changing one means changing the list there).
- **The shards add up to `bin/check`.** The matrix names every shard and each job runs `bin/check --shard "$SHARD"`, never `bin/check fast` or a copy of the steps: that is what makes "green locally" mean "green in CI". A new step goes in `bin/check` (with a shard) and in `bin/repo-guards` (pinned, with the body of the `package.json` script it runs, so a script cannot be hollowed out); a new shard also goes in the matrix. Guard: `bin/repo-guards` compares the lists `bin/check --list` prints; `tests/check-parity.test.ts` proves it fails.
- **Pin every third-party action to a 40-character commit SHA**, with the tag as a trailing comment (`# v7.0.1`). Look one up: `gh api repos/<owner>/<action>/git/ref/tags/<tag> --jq .object.sha` (an annotated tag needs a second hop: `gh api repos/<owner>/<action>/git/tags/<sha> --jq .object.sha`). Guard: `bin/repo-guards`.
- **No cache** in `ci.yml`, `deploy.yml` or `release.yml` (`package-manager-cache: false` for setup-node, `no-cache: true` for setup-bun, which otherwise caches the bun binary): `release.yml` calls `ci.yml` before it publishes, and a cache a pull request wrote must never be restored in that chain. Guard: `bin/repo-guards`.
- **bun's version is written once**, in `package.json` `packageManager`; setup-bun reads it (`bun-version-file: package.json`). Guard: `bin/repo-guards`.
- **No token publishes, and npm does.** `release.yml` uses npm trusted publishing (`id-token: write`, environment `release`) with `npm publish`: `bun publish` has neither trusted publishing nor provenance. Only the `publish` job publishes, and it waits for `verify`. Never add `NPM_TOKEN` or `NODE_AUTH_TOKEN`. Guard: `bin/repo-guards`.
- **`permissions: contents: read` at the top** of every workflow; a job widens only what it needs. `persist-credentials: false` on every checkout. Never `pull_request_target`. Never an auto-merge workflow: the maintainer agent is the only merger.
- **The Playwright image is pinned in `scripts/visual.sh`** and must be the same minor version as `@playwright/test` in `package.json`. Bump both together, then re-render the baselines (`bun run build:demo && bun run test:visual:update`). Dependabot does not track the image.
- **`deploy.yml` keeps its file name**: the `repo-score` brief (`.dz/schedules/repo-score.md`) and Pages read it by name. Same for `ci.yml` and `release.yml`.
- **Untrusted input never reaches a `run:` line by interpolation.** Pass `${{ … }}` values through `env:` and quote the variable, as the existing steps do. zizmor enforces it.

## Lint a workflow change locally

```bash
bin/check --shard static   # actionlint, zizmor and bin/repo-guards among them
```

`bin/check --list` prints the exact actionlint and zizmor commands, to run one alone. Both images are pinned by digest in `bin/check` and `bin/repo-guards`.

## Issue and pull-request forms

`ISSUE_TEMPLATE/*.yml` ask for what triage needs (`.dz/maintainer/maintainer.yml` `required_fields`): minimal HTML, expected, actual, version, browser. The version placeholder in `bug_report.yml` is static text; a release pull request may refresh it. `PULL_REQUEST_TEMPLATE.md` mirrors the checklist in `CONTRIBUTING.md`: change both together. Keep the tone welcoming: these are the first thing a new contributor reads.
