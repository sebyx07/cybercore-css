# Releasing cybercore-css

`"version"` in `package.json` is the single source of truth. **Merging a pull
request that changes it is the release.** Nobody tags or runs `npm publish` by
hand: the tag is an output of the release, created only after npm has the
package.

## Cutting a release

On a clean checkout of the newest `main`, with `## [Unreleased]` in
`CHANGELOG.md` written for users (it becomes the GitHub release notes word for
word):

```bash
bin/api-diff                  # a class or token is gone: breaking, stop
bin/release 1.2.3 --dry-run   # what it would write
bin/release 1.2.3             # writes it, or changes nothing
bin/check
```

`bin/release` writes all that the pull request holds and prints the commands
that open it, titled `release: <version>`:

- the version in `package.json` and in every versioned URL of `README.md`
  and `llms.txt`;
- the section of the version in `CHANGELOG.md`, and an empty `Unreleased`;
- `demo/src/data/cdn.json`: the version and the hash in the CDN snippet that
  people copy from the site.

The hash can be there before npm has the file, because the build gives the same
bytes every time. `bun run check:cdn` proves it in the gate and again right
before `npm publish`. Nothing else goes into the pull request, and nothing else
is merged before it: a later change of the sources changes the file.

Versions follow Semantic Versioning. A prerelease (`1.3.0-rc.1`) is published
under the `next` dist-tag and marked as one on GitHub.

## What merging does

`.github/workflows/release.yml`, on a push to `main` that touches `package.json`,
or started by hand on `main`:

1. **version**: is the version on npm, does the GitHub release exist, does the
   changelog have its section? A tag of that name on another commit stops the
   run.
2. **verify**: the whole CI workflow.
3. **publish**: builds, runs `check:cdn`, then `npm publish --provenance` through
   npm trusted publishing (OIDC, environment `release`, no token).
4. **github-release**: the tag `v<version>` on the commit that was built, and the
   release with the changelog notes, the tarball that npm serves and the two CSS
   files from it.
5. **site**: starts `deploy.yml`. A push whose version npm does not have yet does
   not deploy, so the site never names a file that is not there.
6. **live**: `bin/live --wait 20` asks until npm, GitHub, both CDNs and the site
   have the version of this commit, and is red when they do not get there.

When npm has the version already, 2 and 3 are skipped; when the GitHub release
exists too, so is the rest. That is every `package.json` change that keeps the
version.

## If a release fails

`bin/live` says what users get at the moment. A version that npm has is never
published again or reused.

| What happened                                                                          | Do                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check:cdn` is red in the pull request: `main` changed the sources after `bin/release` | start again from the newest `main` (`git switch -C release/<version> origin/main`), run `bin/release <version>`, push with `--force-with-lease`                                                                                                                                                                   |
| the run stopped before npm had the version                                             | fix it on `main` and keep the version. If the fix changes what ships, commit it, then run `bin/release <version>` again and commit what it writes, in the same pull request: it refuses to build from uncommitted sources. Then `gh workflow run release.yml --ref main`, unless the merge touched `package.json` |
| npm has it, the GitHub release is missing                                              | `gh run rerun <run> --failed`, or `gh workflow run release.yml --ref main`. Do it before the next version is merged: the run reads the version from `main`. After that: `gh release create v<version> --target <the commit that set it>`                                                                          |
| the GitHub release is there, the site is behind or `live` is red                       | `gh run rerun <run> --failed`, or `gh workflow run deploy.yml --ref main`, then `bin/live --wait 20`. A new run of `release.yml` does nothing here: it has no release to create                                                                                                                                   |
| the snippet on the site is wrong all the same                                          | `node demo/scripts/sync-cdn.mjs` takes version and hash from both CDNs; a pull request with that one file                                                                                                                                                                                                         |
| the published version is broken                                                        | `npm deprecate cybercore-css@<version> "<why>"`, and a fixed patch version                                                                                                                                                                                                                                        |

## One-time setup

- npmjs.com → `cybercore-css` → Settings → Trusted publisher → GitHub Actions:
  organization or user `sebyx07`, repository `cybercore-css`, workflow filename
  `release.yml`, environment `release`. Then, under Publishing access, choose
  "Require two-factor authentication and disallow tokens" and revoke any old
  automation token.
- GitHub → Settings → Environments: an environment named `release` (deployment
  branches: `main` only). No secrets are needed; delete any old `NPM_TOKEN`
  secret.
- GitHub → Settings → Pages: source "GitHub Actions" (`deploy.yml` publishes the
  demo).
- Branch ruleset on `main`: require the `CI OK` status check.
