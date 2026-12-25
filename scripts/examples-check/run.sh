#!/usr/bin/env bash
#
# Builds one examples/* app exactly the way a consumer does: copied outside
# the repo (so nothing hoists from the monorepo's own node_modules), with
# its own package-lock.json.
#
#   --tarball  (default) keeps the committed package-lock.json and swaps only
#              `gissen` (and `gissen-mcp`, for mcp-agent) for tarballs packed
#              from this tree. Use it on pull requests: it checks the code in
#              the change together with the example's locked dependencies, so a
#              third-party release cannot turn a pull request red.
#   --npm      `npm ci` from the committed package-lock.json: exactly what a
#              clone gets today. Catches a new Node version or a registry
#              problem, nothing else, because every version is locked.
#   --fresh    deletes the lockfile and resolves every range again. Catches the
#              world changing without a commit here (a new Vite or Nuxt release
#              inside the declared ranges). Run it on a schedule.
#
# For mcp-agent, every mode also runs mcp-agent-live.mjs: three edits through
# gissen-mcp must each reach the running page without a reload.
#
# Usage: bash scripts/examples-check/run.sh <example-name> [--tarball|--npm|--fresh]
#        KEEP=1 bash scripts/examples-check/run.sh vite-basic --npm
set -euo pipefail

EXAMPLE="${1:-}"
MODE="${2:---tarball}"
if [[ -z "$EXAMPLE" ]]; then
  echo "Usage: $0 <example-name> [--tarball|--npm|--fresh]" >&2
  exit 2
fi
if [[ "$MODE" != "--tarball" && "$MODE" != "--npm" && "$MODE" != "--fresh" ]]; then
  echo "Usage: $0 <example-name> [--tarball|--npm|--fresh]" >&2
  exit 2
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
EXAMPLE_DIR="$REPO_ROOT/examples/$EXAMPLE"
if [[ ! -d "$EXAMPLE_DIR" ]]; then
  echo "No such example: $EXAMPLE_DIR" >&2
  exit 1
fi

SCRATCH="$(mktemp -d "${TMPDIR:-/tmp}/gissen-example-$EXAMPLE.XXXXXX")"
case "$SCRATCH" in
  "$REPO_ROOT"/*)
    echo "Refusing to run inside the repo: $SCRATCH" >&2
    exit 1
    ;;
esac

cleanup() {
  if [[ "${KEEP:-0}" == "1" ]]; then
    echo "KEEP=1: leaving $SCRATCH"
  else
    rm -rf "$SCRATCH"
  fi
}
trap cleanup EXIT

WORK="$SCRATCH/work"
mkdir -p "$WORK"
# Copy everything except what npm regenerates anyway, so a stale local
# node_modules in the repo checkout can't leak into the "clean clone" this
# check is supposed to be.
rsync -a --exclude node_modules --exclude .nuxt --exclude .output --exclude dist "$EXAMPLE_DIR/" "$WORK/"
cd "$WORK"

if [[ "$MODE" == "--tarball" ]]; then
  echo "==> packing packages from this tree"
  mkdir -p "$SCRATCH/pack"
  (cd "$REPO_ROOT" && pnpm --filter gissen --filter gissen-mcp build >/dev/null)
  # npm pack prints just the filename on its last stdout line; pnpm pack
  # prints the tarball's full absolute path instead (see
  # scripts/consumer-probe/run.sh, which hit this difference first).
  GISSEN_TARBALL="$SCRATCH/pack/$(cd "$REPO_ROOT/packages/core" && npm pack --silent --pack-destination "$SCRATCH/pack" | tail -n 1)"
  # gissen-mcp depends on `gissen: workspace:*` — `pnpm pack` is the one that
  # rewrites that to an installable version pin; `npm pack` would leave the
  # literal string `workspace:*`, uninstallable outside the workspace.
  MCP_TARBALL="$(cd "$REPO_ROOT/packages/mcp" && pnpm pack --pack-destination "$SCRATCH/pack" 2>/dev/null | tail -1)"

  node -e '
    const fs = require("node:fs")
    const [gissenTarball, mcpTarball] = process.argv.slice(1)
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"))
    if (pkg.dependencies?.gissen) pkg.dependencies.gissen = `file:${gissenTarball}`
    if (pkg.devDependencies?.["gissen-mcp"]) pkg.devDependencies["gissen-mcp"] = `file:${mcpTarball}`
    fs.writeFileSync("package.json", `${JSON.stringify(pkg, null, 2)}\n`)
  ' "$GISSEN_TARBALL" "$MCP_TARBALL"
  # The lockfile stays: npm re-resolves only the two packages whose spec
  # changed above and keeps every other dependency at its locked version.
  echo "==> npm install (tarballs over the committed lockfile)"
  npm install
elif [[ "$MODE" == "--fresh" ]]; then
  rm -f package-lock.json
  echo "==> npm install (no lockfile: every range resolved again)"
  npm install
else
  echo "==> npm ci (committed package-lock.json)"
  npm ci
fi

echo "==> typecheck + build"
if [[ "$EXAMPLE" == "nuxt-ssr" ]]; then
  npm run typecheck
  npm run build
else
  npm run build
fi

if [[ "$EXAMPLE" == "mcp-agent" ]]; then
  echo "==> live check: agent edits through gissen-mcp reach the running page"
  node "$REPO_ROOT/scripts/examples-check/mcp-agent-live.mjs" "$WORK"
fi

echo "OK: $EXAMPLE builds as a standalone consumer install ($MODE)"
