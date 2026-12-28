# Repository census

Weekly, Mondays 11:00 UTC, fired by `schedules: repo-census` in `.dz/maintainer/maintainer.yml` as a read-only scout: files only, no shell, network or database. The developerz.ai platform's standard census, adapted to cybercore-css: how the automated work here went this week against the week before, and what in the repository makes it fail.

**A report, never a change:** it files no handoff and asks for no work. **Evidence or nothing:** every number is a Signals line, with both weeks' counts; a section marked missing is `not read`, never an estimate.

## 1. Compare the two weeks

Read the failed tasks of the last 7 days beside the 7 days before that. Each line is `origin/kind count`; one missing from a week counts 0 there.

- **regressed**: at least 3 more than the week before, and at least double it. Only these get a cause.
- **rose**: present the week before and higher now, short of `regressed`.
- **new**: absent the week before, under 3 this week.
- **fell** or **steady**.

## 2. Find the cause

For each `regressed` kind, read the files a failure of that kind runs through: `bin/check` and its steps (`bin/repo-guards`, `bin/docs-check`, the scripts in `package.json`, `scripts/`), `bin/setup`, `.nvmrc`, `bun.lock`, the unit tests under `tests/`, the screenshots under `tests/visual/`, and the sources the failing test names. A cause is a `path:line` you read.

A `bin/check` that exited 75 graded nothing: Node, bun, `node_modules` or Docker was missing. Report it as environment, with `bin/doctor` and `bin/setup` as the remedy, never as a defect in the code. A failure this repository cannot cause or fix (a machine lost mid-run, a service outage) is reported as that. Failing CI jobs are evidence for a cause, never a finding alone.

## Rows

The one row this census reports on. It files no handoff for it.

- `task-failure`: a failed-task kind that regressed, with its cause in this repository

## Report

1. Every kind with both weeks' counts and its verdict, worst first.
2. Each regressed kind's cause: one line `path:line: the code` per site, and what it does to each run.
3. What you could not read, and why.

Nothing regressed is a result: say so plainly.
