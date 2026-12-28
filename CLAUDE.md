# cybercore-css

Every agent run loads this file. Lead with the rule; load detailed guidance only when needed.

Pure CSS cyberpunk design framework: neon components, effects, utilities, tokens, SVG icons. Sass builds `dist/cybercore.css`; npm package `cybercore-css`, served by jsDelivr and unpkg. Demo: React and Vite, https://sebyx07.github.io/cybercore-css/. Public repository, default branch `main`, maintained by the developerz.ai agent (`.dz/`); companion: cybercore-charts.

## Working rules

| Rule | Required practice |
|---|---|
| Execute and report | Lead with the action or answer, no preamble. Disagree once with the reason when the request is wrong. Read code before claims; report verified facts, not assumptions. Keep commands, paths, classes and tokens exact. |
| Keep changes small | Solve the problem correctly; mirror the nearest partial. No abstraction before its second caller, dead code or shims. |
| Guard changes | Test every new class, modifier or token in the built CSS. Start a bug fix with a failing test where expressible. Fix red gates; never use a `stylelint-disable`, `eslint-disable`, skipped test, raised size budget or removed guard to get green. |
| Respect contributors | Finish outside contributors' pull requests rather than redo them; keep their authorship and thank them by handle. |

## The loop

| Tier | Command | When |
|---|---|---|
| tightest | `bin/check files <paths>`: linters, types and formatting of those files, and the tests about them | after each edit; the only tier allowed when agents share the checkout |
| yours | `bin/check changed`: the same for all that differs from `origin/main`, and the guards | before a commit |
| fast | `bin/check fast`: guards, linters, types, formatting, unit tests | after a slice works |
| full | `bin/check`: everything, with builds, size, package, docs, workflow lint, audit, screenshots | once, before the PR |

Exit 0 green. **75: prerequisite missing, nothing graded** (`bin/doctor` names the fix). Other exits print rerun commands. Do not trust piped exit codes. Full needs Docker and registry access. CI runs the same steps as shards (`bin/check --shard static|test|build|visual|behaviour`).

**Finding code:** ask the `ulsp` MCP server before grep: `explore`, `impact`.

## Invariants (the product's promises)

1. **Pure CSS, no JavaScript runtime.** The package ships CSS, SCSS sources and icon definitions; no script, no runtime dependency (`dependencies` stays empty). A component works from a `<link>` tag. State lives in HTML and CSS: native state (`:checked`, `:disabled`, `:focus-visible`, `<details>`, `<dialog>`, `popover`) and ARIA attributes (`[aria-selected="true"]`, `[aria-expanded="true"]`, `[aria-current="page"]`). Where a page must toggle an attribute itself, the framework styles the attribute and documents the markup; it never ships the script. The shipped state modifiers (`cyber-modal--open`, `cyber-dropdown--open`, `cyber-nav--open`) stay as API; add no new one where native state or ARIA can carry it.
2. **`cyber-*` BEM names are stable.** `.cyber-block`, `.cyber-block__element`, `.cyber-block--modifier`. A shipped class is never renamed or removed outside a major release: sites on a CDN `<link>` break silently. Guard: `bin/api-diff`.
3. **Tokens are public API.** Every custom property on `:root` (`--cyber-<hue>-<100..900>`, `--color-*`, `--space-*`, `--text-*`, `--duration-*`, …) is read and overridden by users. Add, never rename or remove; a changed default that restyles existing pages is a breaking change.
4. **Reduced motion is respected.** Duration tokens collapse to `0ms` under `prefers-reduced-motion: reduce` and `data-motion="reduce"`; every decorative keyframe animation is also guarded in its own partial. Nothing flashes more than three times a second.
5. **WCAG 2.2 AA.** Text 4.5:1, large text and control boundaries 3:1, in every colour variant; a visible `:focus-visible` ring on everything interactive; `prefers-contrast: more` and `forced-colors` keep controls usable.
6. **Layered and overridable.** Every rule sits in its cascade layer (reset, base, theme, components, utilities) with low specificity, so a user's unlayered one-class rule always wins. Dark-only by design.
7. **The CDN bundle has a size budget**, gzipped: `scripts/check-size.ts`.

Breaking any of 2, 3 or 6, or raising the browser-support floor, is the owner's decision: stop and ask.

## Commands

```bash
bin/setup                  # Node (.nvmrc) + bun (package.json) + bun install. Idempotent
bin/doctor                 # what this machine lacks, with the exact fix
bin/dev                    # demo site with hot reload, http://127.0.0.1:5173/cybercore-css/
PORT=5199 bin/dev --detach # background server for browser tools; bin/stop ends it
bin/new <component|effect|utility> <name>… # scaffold: partial, registrations, test, demo entry
bin/api-diff [version]     # classes and tokens removed/added against the published package
bin/docs-check             # every class and token named in README, llms.txt, docs/ exists
bin/live                   # production: npm, GitHub release, both CDNs, the site (read-only)
bun test --timeout=60000 ./tests/<file>.test.ts # one test file (-t "<name>" for one test)
bun run lint:fix && bun run format # autofix
bun run build:css          # dist/: the bundle, one file per module, tokens, types, icons
bun run build:demo && bun run test:visual # screenshots against baselines (Docker)
```

bun (pinned in `package.json` `packageManager`) installs, runs scripts and is the linter, type checker, formatter and test runner, reading the ESLint, TypeScript and Prettier configurations. Call the built-ins with `--no-script` (`bun lint --no-script <file>`): `lint` and `check` are scripts here. Node runs the build tools; npm only packs and publishes. No `.env` or secrets.

## Layout

```
src/scss/cybercore.scss   entry of the default bundle (what the CDN serves)
src/scss/abstracts/       Sass-only API: token maps, mixins, module manifest. Emits no CSS
src/scss/core/ themes/    layer order, custom properties, reset, typography; data-theme, contrast, motion
src/scss/components/      one partial per component; _kit.scss = shared mixins (frame, focus ring)
src/scss/effects/ utilities/  one partial per effect; single-purpose helper classes
src/icons/                SVG icon definitions + TypeScript helpers, shipped as source
dist/                     build output, NOT committed
tests/                    unit tests; tests/sass.ts compiles; tests/visual/ is Playwright
demo/ examples/           documentation site; standalone HTML previews. Not in the package
scripts/ bin/             what package.json scripts run; the commands above
docs/                     UTILITIES.md, idea/ (intent), standards/ (rule → guard)
.github/ .dz/             workflows; maintainer policy, reviewer prompt, scheduled briefs
llms.txt                  class and token reference for AI tools that use the framework
```

## Preventive rules (these bite before any symptom appears)

- **A partial nothing loads ships nothing.** `bin/new` registers it in the group `_index.scss`, `abstracts/_manifest.scss` and (unless `$sass-only`) `cybercore.scss`, in cascade order. Moving a module out of the entry removes its classes from the CDN build: breaking.
- **Unlayered CSS outranks every layer**, including users' layered overrides. Never write a rule outside `@layer`.
- **Hardcoded values break theming.** Colour, spacing, type, radius, duration and z-index come from tokens. No token for the value → add the token.
- **Duration tokens alone do not stop a keyframe loop.** An infinite animation needs `@include cyber.when-reduced-motion { animation: none; }` at the end of the partial.
- **`:focus` is not `:focus-visible`**, and `outline: none` without a replacement removes the ring for keyboard users. Use the kit's focus-ring mixin.
- **Overlay effects must not eat input**: `pointer-events: none`, under focus rings.
- **Versioned URLs follow `package.json`** in `README.md` and `llms.txt`; the demo's snippet and SRI hash come from `demo/src/data/cdn.json`, written by `bin/release`. The hash is the one of the built file (`check:cdn`, in the gate and before `npm publish`): sources that change after `bin/release` need it run again.
- **Docs are part of the change.** A class, token or usage change updates `llms.txt` (lists: `bun run docs:llms`), the demo docs (`demo/src/data/`), `docs/UTILITIES.md` for utilities, and `CHANGELOG.md` `## [Unreleased]`, in the same pull request.
- **Agent-read files are code.** `CLAUDE.md`, `.claude/`, `.dz/`, `.mcp.json`, `llms.txt`: no HTML comments, no invisible characters; this file stays under 12,000 characters (`bin/repo-guards`).

## Never

- **No git worktrees.** One checkout; parallel agents get disjoint file sets, run only `bin/check files <their paths>`, and do no git: the coordinator owns it.
- **Stage by path.** `git add <paths>`, never `-A` or `.`. Never `git stash` (one shared stack), never force-push `main`.
- **Never publish or tag by hand.** Merging a `package.json` version bump to `main` is the release: `release.yml` proves, publishes (OIDC, no npm token), tags. A published version is never republished. Procedure: `RELEASE.md`.
- **Never commit `dist/`** or a secret.
- **No runtime dependency, no shipped JavaScript**, no framework wrappers, no remote `url()` / `@import` / font in the framework.

## PR conventions

Branch `<type>/<slug>` off `main`. Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`). One concern per PR; a `.github/` change never shares a PR with code (in a large pull request of the owner it is a commit of its own); outside contributors' changes to `.github/`, `bin/`, `.dz/`, `.claude/` are owner-only. Visible change → before/after screenshots at 1440 and 390. User-visible change → a `CHANGELOG.md` line (credit contributors by handle). Required check: `CI OK`.

## Where to look (load on demand)

- Design rules (layers, naming, tokens, states, motion, contrast), how partials are wired → `src/scss/CLAUDE.md`
- Demo site: data files, routes, snippet rules → `demo/CLAUDE.md`
- Workflows, pinning, release lane → `.github/CLAUDE.md`, `RELEASE.md`
- Maintainer policy, scheduled checkups → `.dz/README.md`. Icons → `src/icons/README.md`
- Product intent (draft) → `docs/idea/`, index `docs/README.md`
- Skills: `verify-change`, `add-component`. Commands: `/release`, `/bug-sweep`. Agents: `visual-a11y-reviewer`, `svg-artist`
- What users are told: `README.md`, `llms.txt`, `docs/UTILITIES.md`, `CONTRIBUTING.md`
