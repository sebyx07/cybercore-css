# Standards

How work is done here, and the check that enforces each rule. The rules themselves live in
`CLAUDE.md` (coding rules, preventive rules, never, PR conventions) and `src/scss/CLAUDE.md` (design
rules); this page is the map from rule to guard.

| Rule                                                                 | Enforced by                                      |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| Lint, format, typecheck, tests, icons, build, size, package, docs    | `bin/check`, and `CI OK` in CI                   |
| CI runs every step of `bin/check`; one lockfile, one bun version     | `bin/repo-guards`                                |
| `cyber-*` BEM names, property order, no unlayered rule               | stylelint (`bun run lint:css`)                   |
| A shipped class or token is not renamed or removed                   | `bin/api-diff`, the reviewer                     |
| A partial is registered in its group, the manifest and the entry     | `tests/css-modules.test.ts`                      |
| The CDN bundle stays under its gzip budget                           | `scripts/check-size.ts`                          |
| No runtime dependency, `dist/` not committed, versioned URLs current | `bin/repo-guards`                                |
| Agent-read files carry no HTML comment or invisible character        | `bin/repo-guards`                                |
| Every class and token a doc names exists                             | `bin/docs-check`                                 |
| Visible changes match the committed screenshots                      | `bun run test:visual`, CI's visual shard         |
| The demo behaves, with a keyboard too, in Chromium and WebKit        | `bun run test:behaviour`, CI's behaviour shard   |
| Actions pinned to a commit SHA; the release proves the commit first  | `bin/repo-guards`                                |
| The hash in the site's CDN snippet is the one of the published file  | `check:cdn` in the gate and before `npm publish` |
| Production serves the last release: npm, GitHub, the CDNs, the site  | `bin/live`, the last job of a release            |
| Conventional Commits; one concern per pull request                   | the reviewer (`.dz/maintainer/reviewer.md`)      |
