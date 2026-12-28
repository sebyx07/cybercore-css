# Repository score

Weekly, Tuesdays 05:00 UTC, fired by `schedules: repo-score` in `.dz/maintainer/maintainer.yml` as a read-only scout: files only, no shell, network or database, plus the Signals block (recent CI failures, failed tasks, old open pull requests and issues). The developerz.ai platform's standard score, adapted to cybercore-css: ten checks of whether this repository can be worked on unattended, 10 points each.

**Evidence or nothing.** Every failing row names a `path:line`, a path that is missing, or a Signals line. A row that neither the files nor the Signals block can answer is `not read`, never an estimate, and is left out of the total.

## The checks

1. **One-command gate.** `CLAUDE.md` names `bin/check`, and `full_steps` in `bin/check` still has the lint, the type check, the tests, the build and the guards.
2. **Default branch green.** The Signals block lists no failing CI job on `main`.
3. **Tests run in CI.** `tests/` holds unit tests, and nothing in the pipeline skips them wholesale.
4. **Agent file.** `CLAUDE.md` at the root (`AGENTS.md` is a symlink to it) opens with the rules and the commands and links the deeper docs. Fails when it is missing, a placeholder, or names a command or path the repository does not have.
5. **Direction page.** `docs/idea/direction.md` says what the product is for, what better means, what is out of bounds and what comes next. Fails when it is missing or empty; the handoff asks for a first draft from the README, the CHANGELOG and what merged recently, marked as a draft, and never invents a direction. A page still marked draft passes, and the report says it awaits the owner.
6. **No tracked secret or build artifact.** Fails on a committed secret, token, private key or filled environment file, and on committed `dist/`, `demo/dist/`, `node_modules/`, `playwright-report/` or `test-results/`. Quote the key name and the path, never the value.
7. **Dependency updates clear.** None open over 7 days.
8. **No stale pull requests.** No other one open over 7 days. Branches are not listed: say so.
9. **Issues are decided.** No issue open over 30 days with no triage decision.
10. **Deploy verdict wired.** `release.yml` (npm, the GitHub release, the site) and `deploy.yml` (the site) each report their outcome; a failed workflow run is that report, and `release.yml` ends with `bin/live`.

Checks 2, 7, 8 and 9 are graded from their Signals section; a missing one is `not read`. Ages count from opening, not from the last activity.

**Graded, never filed.** A tracked secret, and any failure whose fix changes CI configuration, the merge gate or a policy file, is scored and written in your answer for a person: a secret is rotated first, then removed from history. Never name a CI configuration file or a secret-shaped path in a handoff: a handoff naming one is refused whole.

## Rows

One per check; a handoff reports one failing row.

- `one-command-gate`: no single documented command runs the type check, the lint and the tests
- `default-branch-green`: a CI job is failing on the default branch
- `tests-in-ci`: there are no tests, or the pipeline does not run them
- `agent-file`: the agent instruction file is missing, a placeholder or wrong about the repository
- `direction-page`: `docs/idea/direction.md` is missing or empty
- `tracked-files`: a secret or a build artifact is committed
- `dependency-updates`: a dependency update pull request has been open over 7 days
- `stale-work`: a pull request has been open over 7 days
- `issues-decided`: an issue open over 30 days has no triage decision
- `deploy-verdict`: a deploy reports no outcome and no missing deploy target is stated

## How to judge

- Read the file that does the thing, not only one that mentions it.
- A check that does not apply here passes, and keeps its 10 points.
- One handoff per failing row: every site of the failure goes in it, worst first.
- A row that already has an open issue (its title) is scored, not filed again.

## Every finding

Besides the checkup rules' fields, each handoff carries these; one over any limit is dropped whole:

- **work**: one sentence naming the failure and the fix, at most 300 characters.
- **evidence**: at most 10 lines of at most 280 characters each, one `path:line: the code` or one missing path per site.
- **paths**: at most 20 files.
- **anchor**: the row id, then the worst file or what is missing, at most 120 characters.
- **metric**: the row's 10 points, at most 200 characters.

## Report

One line per check, `pass`, `fail` or `not read`, each fail with its evidence. Then the total, `N of 100`, or `N of M over K checks read`, with the change since the last checkup when the Signals block names one. Then what was graded and not filed, and what you could not read and why. A full score is a result: say so plainly, and file nothing.
