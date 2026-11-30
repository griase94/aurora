#!/usr/bin/env bash
# run-visual.sh — the ONE way to run apps/docs/tests/kit/visual.spec.ts, locally and in
# the kit job in CI.
#
# Screenshots are only comparable when they are rendered by the same browser
# build, fonts and rasteriser. So the spec never runs on the host: it runs
# inside mcr.microsoft.com/playwright at the version package.json pins, on
# linux/amd64 (what CI's runners are); on Apple silicon only with
# ALLOW_AMD64_EMULATION=1 (see below).
# A baseline taken anywhere else would differ in font rendering alone.
#
# Usage: bash apps/docs/tests/kit/run-visual.sh                    # compare
#        bash apps/docs/tests/kit/run-visual.sh --update-snapshots # (re)write baselines
# Needs: docker, a `pnpm kit:build` (storybook-static/), and node_modules.
#
# The container reuses the host's node_modules: @playwright/test and the static
# server are plain JavaScript, so nothing platform-specific is loaded. It does
# NOT call pnpm or git — the image has neither guaranteed — and it frees no
# port on the host: the server listens inside the container's own network.
set -euo pipefail

# The repository root (apps/docs/tests/kit → ../../../..): the container
# mounts it whole, for node_modules and the packages the build came from.
cd "$(dirname "$0")/../../../.."

STATIC_DIR="${KIT_STATIC_DIR:-apps/docs/storybook-static}"
if [ ! -f "$STATIC_DIR/index.json" ]; then
  printf '[kit-visual] %s/index.json is missing — run `pnpm kit:build` first.\n' "$STATIC_DIR" >&2
  exit 1
fi

# On Apple silicon the amd64 image runs under qemu emulation: several times
# the CPU of a native run on a shared laptop, and Chromium's GPU process is
# known to crash there. The comparison runs in the kit job in CI, and the
# repository's baselines workflow rewrites the baselines on an amd64 runner;
# ALLOW_AMD64_EMULATION=1 is the escape hatch for rewriting them locally
# anyway.
if [ -z "${CI:-}" ] && [ "$(uname -m)" = "arm64" ] && [ "${ALLOW_AMD64_EMULATION:-0}" != "1" ]; then
  # The command to print differs by repository, so find the baselines workflow
  # this checkout has. Only its NAME is used, for the message below; nothing of
  # the workflow is read, which is why this is a glob and no fixed path.
  BASELINES_WF=''
  for f in .github/workflows/*baselines*.yml; do
    if [ -f "$f" ]; then BASELINES_WF="${f##*/}"; break; fi
  done
  case "$BASELINES_WF" in
    update-visual-baselines.yml) BASELINES_CMD='gh workflow run update-visual-baselines.yml --ref <branch> -f suite=kit' ;;
    '') BASELINES_CMD='the baselines workflow of this repository on that branch' ;;
    *) BASELINES_CMD="gh workflow run $BASELINES_WF --ref <branch>" ;;
  esac
  printf '[kit-visual] refusing to emulate linux/amd64 on this arm64 machine: the kit visual step runs in the kit job in CI. To rewrite kit baselines, push the branch and run: %s (here anyway, slowly: ALLOW_AMD64_EMULATION=1 bash apps/docs/tests/kit/run-visual.sh --update-snapshots)\n' "$BASELINES_CMD" >&2
  exit 1
fi

# The machine-wide CPU budget (scripts/slot.mjs): queue for a `visual` lease.
if [ -z "${CI:-}" ] && [ -z "${SLOT_GRANT:-}" ]; then
  exec node scripts/slot.mjs run --class visual -- bash apps/docs/tests/kit/run-visual.sh "$@"
fi

VERSION="$(node -p 'require("@playwright/test/package.json").version')"
IMAGE="mcr.microsoft.com/playwright:v${VERSION}-noble"
printf '[kit-visual] %s (linux/amd64)\n' "$IMAGE"

exec docker run --rm --platform linux/amd64 --ipc=host \
  -v "$PWD:/work" -w /work \
  -e CI="${CI:-}" -e SLOT_GRANT="${SLOT_GRANT:-}" -e KIT_STATIC_DIR="$STATIC_DIR" -e KIT_PORT=6007 \
  "$IMAGE" \
  node node_modules/@playwright/test/cli.js test \
  --config apps/docs/playwright.kit.config.ts --grep @visual "$@"
