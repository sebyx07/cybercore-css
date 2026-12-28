# Brief: monthly improvement

Fired on the first Friday of the month (UTC days 1-7, `weeks_of_month: [1]`) by `schedules: improve` in `.dz/maintainer/maintainer.yml`, as a devops task (`mode: devops`): a shell on a checkout, delivering one pull request.

Once a month, leave cybercore-css measurably better for the people who use it: one improvement, finished. Read `CLAUDE.md` first: its invariants bind every change.

## 1. Pick one, from the first source that has something

| | Source | Look |
|---|---|---|
| 1 | A person waiting: a contributor's pull request or issue with no answer for 7 days | § 2 |
| 2 | Something broken for users: production, access, rendering | § 3 |
| 3 | A major version that blocks a security fix or a current Node | § 4 |
| 4 | The first line under `## Next` in `docs/idea/direction.md` that can be done now | that file: it is ranked. Skip a line marked *owner* |
| 5 | What moved outside: a CSS feature that became Baseline widely available and replaces a workaround here | § 5 |
| 6 | Something false or dead: a claim in `README.md`, `llms.txt`, `docs/` or the demo that the build contradicts; a command in `CLAUDE.md` or `CONTRIBUTING.md` that fails; a token, mixin, dependency or asset that nothing uses | `bin/docs-check` sees names, not claims: read |

Two more things found on the way, at most, each filed as its own ask with the evidence. An idea that is good but not for now becomes a line under `## Next`, at its rank, in this pull request. Nothing worth doing is a result: no pull request, no churn.

## 2. People

```bash
R=sebyx07/cybercore-css
gh pr list -R $R --state open --json number,title,author,isDraft,createdAt,updatedAt,reviewDecision,statusCheckRollup,mergeable
gh issue list -R $R --state open --json number,title,author,createdAt,updatedAt,labels,comments
```

A contributor's pull request that is green and reviewed waits for a person with write access: say so in the answer, and name whatever else holds it (a first-time contributor's CI run waiting for approval, a conflict, an unanswered question). One that is red on something its author cannot fix from a fork (a screenshot, a formatting rule) is yours: push the fix to their branch when the fork allows it, or open a follow-up that carries their commits with authorship kept, and thank them by handle. Never close a contributor's pull request to do it again under the bot's name. A merged outside contributor missing from the README's list is added (`gh api repos/$R/contributors --jq '.[].login'`).

## 3. Broken for users

`bin/live`, then `bin/check` (tests, build, screenshots), then the pages: `bin/dev --detach`, http://127.0.0.1:5173/cybercore-css/, with the browser tools of `.mcp.json`; `bin/stop` when done. The `visual-a11y-reviewer` agent does this pass:

- **Keyboard:** Tab through every example. Each control has a visible ring, in an order that follows the layout, and overlays open and close with the keys their page documents.
- **Contrast:** computed colours of text, placeholders and disabled states in each variant and theme: 4.5:1, and 3:1 for large text and the edges of controls. Dark text on a neon fill and dimmed ghost variants are where it fails.
- **Motion:** with `prefers-reduced-motion: reduce` nothing animates beyond a fade.
- **Room:** 390 px wide, and text at 200%: no sideways scrolling, nothing cut off.
- **Forced colours:** controls keep an edge, the current and selected one is marked.
- **Other engines:** `bun run test:behaviour` runs in Chromium and WebKit. Nothing runs in Firefox: look when a change touches masks, `calc()` in SVG properties or scroll timelines.

## 4. Majors

```bash
bun outdated
gh pr list -R $R --author app/dependabot --state open --json number,title,createdAt,statusCheckRollup
```

Minors, patches and the audit are Dependabot's and the gate's. Take one major, alone, with its migration guide read. Sass, PostCSS, cssnano and autoprefixer can change what ships: build before and after into two directories (`node scripts/build-css.ts --out <dir>`) and read the diff line by line. When a new LTS line of Node is the active one, move `.nvmrc`. Every dependency stays a devDependency.

## 5. New CSS

The floor is `BROWSERS` in `postcss.config.js` and the table in `README.md`. `curl -s https://unpkg.com/web-features/data.json | jq -r '.features | to_entries[] | select(.value.status.baseline=="high") | [.value.status.baseline_high_date, .key] | @tsv' | sort | tail -40` lists what became widely available. Adopt a feature when it removes a workaround or the need for a script; a newer one only behind `@supports`, with a fallback that works on the floor (`tests/css-output.test.ts` holds the list).

## 6. Done means

- A test that failed before the change and passes after it.
- A demo example, `llms.txt` (`bun run docs:llms` for the lists) and `docs/UTILITIES.md` for whatever is new, and a `CHANGELOG.md` `## [Unreleased]` line when users see a difference.
- For anything visible: looked at in the browser at 1440 and 390 wide, with the keyboard, with reduced motion and with forced colours; screenshots before and after in the pull request; baselines re-rendered only for the intended change (`bun run build:demo && bun run test:visual:update`).
- `bin/api-diff` reports nothing removed, `bun run check:size` is inside the budget, and the budget is not raised.
- `bin/check` is green.
- Work that came from `## Next`: its line is gone from there.
- One pull request, small enough to review, titled with what it changes; the body has the evidence (the contrast before and after, the screenshots, the bytes, the upstream page).

Not here: the version (`release-due`), `.dz/maintainer/`, a break of the public API or a raised floor (the owner's: file it). A change under `.github/` never shares a pull request with code: open it on its own and say that it changes CI. The platform's merge gate proves only an action pinned to a commit SHA or a narrowed permission, and holds every other workflow edit for the owner.

## Rows

- `community-waiting`: a contributor has waited more than 7 days (§ 2)
- `broken-for-users`: production, access or rendering is wrong (§ 3)
- `dep-major`: a major that Dependabot could not land, or does not propose (§ 4)
- `next-idea`: the first line of `## Next` that can be done now
- `platform-moved`: a CSS feature worth adopting (§ 5)
- `false-or-dead`: a claim the build contradicts, or code nothing uses
