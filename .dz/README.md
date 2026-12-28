# `.dz/`

Configuration of the [developerz.ai](https://developerz.ai) maintainer agent for this repository
([format](https://developerz.ai/docs/maintainer-yml)).

- `maintainer/maintainer.yml`: the policy (triage, pull requests, review, schedules). Its values are
  the owner's rulings.
- `maintainer/reviewer.md`: what a review here rejects, and what it never flags.
- `schedules/`: one brief per checkup. On: `release-due` (weekly), `improve` (monthly), `repo-census`
  and `repo-score` (weekly, read-only). Offered and off: `hygiene`, `devops`, `fix-sweep`.
- `pipeline/agent-pipeline.json`: the agent pipeline.
- `onboarding/scorecard.md`: written whole by each onboarding run; not edited by hand.

A release is one pull request that `bin/release` prepares (`RELEASE.md`), and `bin/live` says whether
it arrived. Outside contributors' CSS, demo and docs pull requests are welcome; changes to
`.github/`, `bin/`, `.dz/` and `.claude/` are the owner's. How to work on the code: `CLAUDE.md`.
