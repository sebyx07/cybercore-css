---
name: verify-change
description: Use when proving a change in cybercore-css before a commit or pull request, when bin/check, stylelint, eslint, prettier, vitest, the Sass build or a visual test fails, when a script exits 75, or when asked how to run the tests, the linters, the demo site or how to check that a class or token was not removed.
---

# Verify a change

`bin/check` is the gate. CI runs the same steps, so green locally is green there (`bin/repo-guards` fails when the two drift).

| Tier | Command | When |
|---|---|---|
| tightest | `bin/check files <paths>` | after each edit; the only tier allowed when agents share the checkout |
| fast | `bin/check fast` | after a slice works |
| full | `bin/check` | once, before the pull request |

`bin/check --list` prints every step of the full gate with its command and shard; `--help` says what `fast` and `files` do not see. Steps run in parallel, each step's output is printed whole when it ends, and a table with the timings closes the run. CI runs the same steps as five jobs: `bin/check --shard static|test|build|visual|behaviour` reproduces one. The full gate requires a running Docker daemon and registry access (`bin/doctor` checks the machine).

Other commands: `bin/docs-check [files]` (every class and token named in README, `llms.txt` and `docs/` exists; part of the full tier) · `bin/setup` (install, idempotent) · `bin/doctor` (what this machine lacks, with the fix) · `bin/dev [--detach]` (the demo, http://127.0.0.1:5173/cybercore-css/) · `bin/stop` · `bin/api-diff [version]` (classes and tokens removed or added against the published package).

## Exit codes

| Exit | Means | Do |
|---|---|---|
| 0 | green | commit |
| 75 | environment missing: Node, bun, `node_modules` or Docker. Nothing was graded | `bin/doctor` names every gap and its fix; `bin/setup` installs the dependencies. Then rerun. Never treat it as a failing change |
| other | a check ran and is red | read the `failing command` / `rerun` lines at the end of the output |

## Rules

1. Run from anywhere; the scripts `cd` to the repo root and pick the Node from `.nvmrc`.
2. Changed dependencies in `package.json` → `bun install`, and commit `bun.lock` with it (otherwise exit 75). A lockfile that a pull changed is installed by the next `bin/check` itself.
3. Fail one, fix one: rerun only the failing step (`bunx stylelint <file>`, `bunx vitest run <file>`, `bunx vitest run <file> -t "<name>"`, `bunx prettier --check <file>`), then the tier. `bun run lint:fix` and `bun run format` apply the autofixes.
4. A new class, modifier or token gets an assertion in `tests/` that it is in the built CSS. Write it first and see it fail: a green run that never went red proves nothing.
5. Changed or removed a selector or a custom property → `bin/api-diff`. Exit 1 means a published class or token is gone: that is a breaking change, stop and say so.
6. Red gate → fix the cause. Never a `stylelint-disable`, `eslint-disable`, loosened rule, skipped test, or a step removed from `bin/check`.
7. Never trust a piped exit code: `bin/check | tail` reports `tail`. Run it bare, or read `${PIPESTATUS[0]}`.
8. Sharing the checkout with other agents: `bin/check files <your paths>` only. Never bare `bin/check` or `fast` (they grade everyone's uncommitted work), never `bin/dev` on the default port (`PORT=<free port> bin/dev --detach`).

## Visible changes

Tests assert that rules exist, not how they look. After `bin/check`:

1. `bin/dev --detach`, open the changed component's page with the browser tools at 1440 and 390 wide.
2. Hand it to the `visual-a11y-reviewer` agent (contrast, focus, keyboard, reduced motion); fix every finding in one batch; recapture.
3. The full `bin/check` already runs visual regression in the pinned Playwright image CI uses. To rerun it separately, use `bun run build:demo && bun run test:visual` for the screenshots and `bun run test:behaviour` for the behaviour tests (both require Docker). A page with no baseline fails. Re-render a baseline only for an intended change (`bun run test:visual:update`) and say so in the pull request.
4. `bin/stop`.

A style that does not apply is almost always the cascade: the rule is in the wrong `@layer`, or the demo's own CSS outranks it. Check the computed style and the layer before raising specificity.
