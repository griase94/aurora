#!/usr/bin/env bash
# Vercel "Ignored Build Step" for the aurora-atlas project (Root Directory
# apps/docs). Exit 0 = skip the build, exit 1 = build.
# Only the `main` branch deploys: every commit on main builds (a few minutes),
# so no list of build inputs can go stale. Other refs are skipped.
set -u

if [ "${VERCEL_GIT_COMMIT_REF:-}" = "main" ]; then
  echo "atlas-ignore-build: main, building"
  exit 1
fi

echo "atlas-ignore-build: ref '${VERCEL_GIT_COMMIT_REF:-}' is not main, skipping"
exit 0
