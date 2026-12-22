# shellcheck shell=bash
# Shared helpers for the scripts in bin/. Sourced, never run.
# shellcheck disable=SC2034  # variables here are read by the scripts that source this file
#
# Exit codes used by every script:
#   0   success
#   75  an environment prerequisite is missing (Node, bun, node_modules, Docker) —
#       the script refused to run; fix the box (`bin/doctor` names every gap), not the code
#   *   the script ran and something failed

EX_ENV=75

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# State bin/stop needs to undo exactly what bin/dev --detach started.
DX_STATE_DIR="$ROOT/tmp/dx"
DEV_PID_FILE="$DX_STATE_DIR/dev.pid"
DEV_LOG_FILE="$DX_STATE_DIR/dev.log"

step() { printf '\n▸ %s\n' "$*"; }
ok() { printf '  ✔ %s\n' "$*"; }

# env_missing <what is missing> <how to fix it> — exits 75.
env_missing() {
  {
    printf '\nENVIRONMENT MISSING (exit %s): %s\n' "$EX_ENV" "$1"
    printf '  fix: %s\n' "$2"
  } >&2
  exit "$EX_ENV"
}

# The Node version .nvmrc names, without a leading "v": "22", "22.11" or "22.11.0".
wanted_node() {
  [ -f "$ROOT/.nvmrc" ] ||
    env_missing ".nvmrc is missing" "restore .nvmrc: it names the Node version for local runs and CI"
  local want
  want="$(tr -d '[:space:]' <"$ROOT/.nvmrc")"
  want="${want#v}"
  printf '%s' "$want" | grep -qE '^[0-9]+(\.[0-9]+){0,2}$' || {
    echo ".nvmrc must hold a numeric Node version (22, 22.11 or 22.11.0); it holds '$want'." >&2
    exit 1
  }
  printf '%s' "$want"
}

# The bun version package.json pins: "packageManager": "bun@1.5.0". It is written nowhere else.
wanted_bun() {
  local want
  want="$(sed -nE 's/^[[:space:]]*"packageManager"[[:space:]]*:[[:space:]]*"bun@([0-9]+\.[0-9]+\.[0-9]+)".*/\1/p' "$ROOT/package.json")"
  [ -n "$want" ] || {
    echo 'package.json must pin bun exactly: "packageManager": "bun@<x.y.z>".' >&2
    exit 1
  }
  printf '%s' "$want"
}

# use_mise <install|require> <tool> <version> — puts mise's copy of that version first on PATH,
# when mise is installed; `install` also installs it.
use_mise() {
  local action="$1" tool="$2" want="$3" dir
  command -v mise >/dev/null 2>&1 || return 0
  if [ "$action" = install ] && ! mise where "$tool@$want" >/dev/null 2>&1; then
    mise install "$tool@$want" ||
      env_missing "mise could not install $tool $want" "mise install $tool@$want"
  fi
  # The real bin dir, not the shim: a shim resolves the version from the caller's directory.
  if dir="$(mise where "$tool@$want" 2>/dev/null)"; then PATH="$dir/bin:$PATH"; fi
  export PATH
}

# Puts the Node named in .nvmrc first on PATH (mise, then nvm, then whatever is on PATH).
# `use_node install` also installs it; `use_node require` exits 75 when no usable Node exists.
# Without mise or nvm, a Node on PATH at least as new as .nvmrc's major is accepted: CI is the
# judge of the exact version, and a contributor should not need a version manager to send a fix.
use_node() {
  local action="$1" want have
  want="$(wanted_node)" || exit $?

  use_mise "$action" node "$want"
  if ! command -v mise >/dev/null 2>&1 && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
    # --no-use: sourced plainly, nvm.sh switches to .nvmrc's Node by itself and returns 3 when it
    # is not installed yet, which ends a `set -e` script without a word.
    # shellcheck disable=SC1091  # nvm lives outside the repo
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh" --no-use || true
    if [ "$action" = install ]; then
      nvm install "$want" >/dev/null ||
        env_missing "nvm could not install node $want" "nvm install $want"
    fi
    nvm use "$want" >/dev/null 2>&1 || true
  fi

  have="$(node -p 'process.versions.node' 2>/dev/null || true)"
  [ -n "$have" ] ||
    env_missing "node is not installed (.nvmrc wants $want)" "install Node $want or newer (https://nodejs.org, mise or nvm), then run bin/setup"
  [ "${have%%.*}" -ge "${want%%.*}" ] ||
    env_missing "node $have is active but .nvmrc wants $want or newer" "install Node $want (mise install node@$want, or nvm install $want), then run bin/setup"
}

# Makes sure a usable bun is on PATH: the version package.json pins or a newer one of the same
# major (an older one may not read bun.lock). `use_bun install` installs it when there is none, with
# mise or else with npm, so call it after use_node; `use_bun require` exits 75 instead.
use_bun() {
  local action="$1" want
  want="$(wanted_bun)" || exit $?

  bun_on_path "$want" || use_mise "$action" bun "$want"
  if [ "$action" = install ] && ! bun_on_path "$want"; then
    # From $HOME: here npm would warn that this project uses bun. The package needs its install script.
    (cd "$HOME" && npm install --global --allow-scripts=bun "bun@$want") || true
  fi
  bun_on_path "$want" ||
    env_missing "package.json wants bun $want or newer of the same major; found $(bun --version 2>/dev/null || echo none)" \
      "bin/setup, or by hand: curl -fsSL https://bun.com/install | bash -s bun-v$want"
}

# bun_on_path <version> — true when the bun on PATH is that version or a newer one of its major.
bun_on_path() { at_least "$(bun --version 2>/dev/null || echo 0)" "$1"; }

# at_least <have> <want> — both x.y.z (0 = none): same major, and have >= want.
at_least() {
  local have="${1%%[-+]*}" want="$2" h w
  [ "${have%%.*}" = "${want%%.*}" ] || return 1
  have="${have#*.}" want="${want#*.}"
  h="${have%%.*}" w="${want%%.*}"
  [ "$h" -eq "$w" ] || { [ "$h" -gt "$w" ]; return; }
  [ "${have#*.}" -ge "${want#*.}" ]
}

# Exit 75 unless node_modules is installed and matches bun.lock. A stale one (a pull changed the
# lockfile) is brought up to date from bun's cache; that takes milliseconds when nothing changed.
require_deps() {
  local out
  [ -d "$ROOT/node_modules/.bin" ] || env_missing "node_modules is not installed" "bin/setup"
  out="$(bun install --cwd "$ROOT" --frozen-lockfile --offline 2>&1)" || {
    printf '%s\n' "$out" >&2
    env_missing "node_modules does not match bun.lock, or bun.lock does not match package.json" \
      "bin/setup; after editing dependencies in package.json: bun install, and commit bun.lock"
  }
  case "$out" in
    *'(no changes)'*) ;;
    *) printf 'node_modules updated to match bun.lock\n' ;;
  esac
}

# Exit 75 unless a Docker daemon answers (workflow lint and the visual tests run in containers).
require_docker() {
  command -v docker >/dev/null 2>&1 ||
    env_missing "docker is not installed" "install Docker (https://docs.docker.com/get-docker/): workflow lint and visual tests run in it"
  docker info >/dev/null 2>&1 ||
    env_missing "the docker daemon does not answer" "start Docker: workflow lint and visual tests run in it"
}
