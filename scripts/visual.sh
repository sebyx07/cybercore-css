#!/usr/bin/env bash
# Visual regression in a pinned Playwright image, so the baselines in
# tests/visual/__snapshots__/ match on every machine and in CI, which runs this same script
# (bin/check --shard visual and --shard behaviour). Build the demo first.
#
#   bun run build:demo && scripts/visual.sh                      everything
#   bun run build:demo && scripts/visual.sh pages                only the screenshots and axe
#   bun run build:demo && scripts/visual.sh behaviour            only the behaviour tests, two engines
#   bun run build:demo && scripts/visual.sh --update-snapshots   accept the new rendering
#   scripts/visual.sh --pull                                     only fetch the image (1 GB, once)
#   scripts/visual.sh --has-image                                exit 0 when it is already here
#
# Uses the host's node_modules (no install in the container). IMAGE is written only here: bump it
# together with @playwright/test (same minor version), then re-render the baselines.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

IMAGE='mcr.microsoft.com/playwright:v1.65.1-noble@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579'

command -v docker >/dev/null || { echo "docker is required for visual tests" >&2; exit 75; }

has_image() { docker image inspect "$IMAGE" >/dev/null 2>&1; }
case "${1:-}" in
  --has-image) has_image; exit ;;
  --pull)
    if has_image; then echo "already here: $IMAGE"; else docker pull --quiet "$IMAGE"; fi
    exit
    ;;
esac

# The halves of the suite. bin/check runs them at the same time: on one machine they share the cores,
# in CI each has a machine of its own.
run=all
case "${1:-}" in
  pages) run=pages; shift; set -- --project=pages "$@" ;;
  behaviour) run=behaviour; shift; set -- --project=behaviour --project=webkit "$@" ;;
esac
# Before the arguments of the caller, whose own --workers wins.
if [ "$run" != all ] && [ -z "${CI:-}" ]; then set -- --workers=50% "$@"; fi

[ -f demo/dist/index.html ] || { echo "demo/dist is missing: run bun run build:demo first" >&2; exit 1; }

exec docker run --rm --ipc=host --init \
  --user "$(id -u):$(id -g)" -e HOME=/tmp -e CI=1 -e VISUAL_RUN="$run" \
  -v "$PWD:/work" -w /work \
  "$IMAGE" node_modules/.bin/playwright test "$@"
