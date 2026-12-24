#!/usr/bin/env bash
# run-kit-tests.sh — the ONE way to run the axe and links specs in apps/docs/tests/kit/,
# used by the kit job in CI. The screenshot spec (@visual) is excluded here: it only
# means anything inside the pinned Playwright container, so it has its own
# runner, apps/docs/tests/kit/run-visual.sh.
#
# It exists for three reasons, in order of how much they have cost:
#
#  1. FREEING THE PORT. Playwright checks the webServer port BEFORE it runs
#     globalSetup (measured, 2026-09-15), so a globalSetup that frees the port
#     never gets the chance, and `reuseExistingServer: false` then aborts the
#     whole run with "is already used". A rule that is stated twice and broken
#     twice is a tooling defect, not a discipline problem: the port-freeing
#     step belongs IN the runner. This is that runner.
#  2. A MISSING BUILD should say so. Without storybook-static the specs would
#     report a wall of 404s instead of "you did not run pnpm kit:build".
#  3. ONE CALL SITE. CI and a local run use the identical command.
#  4. SHARDS BY DURATION. `--shard=i/N` is not handed to Playwright, which
#     cuts the list into contiguous blocks and so gave the last shard nearly
#     every slow docs-page test (app#586). tests/_helpers/shard.ts deals the
#     tests longest first by the previous run's durations when KIT_TIMINGS
#     names a timings file (CI, app#741), round robin without one, writes the
#     shard's tests to a --test-list file and checks that Playwright selects
#     exactly those before the run starts.
#  5. AFFECTED BY DEFAULT, LOCALLY. The whole suite is about 4 CPU-hours. Outside
#     CI and without a target, the runner asks the selection engine
#     (scripts/ci-select/local.ts kit) which stories the change since
#     merge-base(origin/main) can affect, uncommitted edits included, and runs
#     those (shard.ts --select). Nothing affected: it says so and exits 0. A
#     global change (app.css, tokens, a config): CI runs the full suite, and
#     this runs a round-robin tenth of it as a sample. `--full` runs everything.
#     A target means you chose the tests yourself, and the runner runs exactly
#     those: a file filter (any bare argument, as Playwright reads it: `links`,
#     `axe-stories`, a spec path, `file:line`), -g/--grep, --test-list,
#     --last-failed, --only-changed, --ui, --list or --shard. Every other
#     Playwright option (--project, --workers, --reporter, ...) only modifies
#     the run, and so does its value. CI (CI set) runs what its matrix says:
#     the full suite, or with --select the units CI's kit gate chose.
#  6. --select FILE runs the units in FILE (story titles and kit spec files,
#     one per line, as `scripts/ci-select/local.ts kit --units` writes them),
#     in CI too: the kit job's shards pass the selection engine's kit units
#     this way, so a pull request runs only the stories its diff reaches, and
#     the list is narrowed before it is dealt, so --shard=i/N splits the
#     selection. A path from the repository root, or absolute.
#
# Usage: bash apps/docs/tests/kit/run-kit-tests.sh [--full] [--base REF] [--shard=i/N] [--select FILE] [extra playwright args...]
# Env:   KIT_PORT (or PORT) — the port to serve storybook-static on.
#        KIT_TIMINGS        — a timings file to deal the shards by (4.).
#        KIT_STATIC_DIR     — the directory to serve (default storybook-static).
#        KIT_NO_FREE_PORT=1 — skip step 1 (for debugging a squatting process).
#        KIT_SAMPLE         — the share a global change runs locally (default 1/10).
#        KIT_MECHANICS=0    — the older mechanics: a fresh page load per story
#                             and check, instead of one preview document per
#                             stories file and theme, one docs-page spec and
#                             settle on need (the default), see
#                             apps/docs/tests/kit/_helpers/mechanics.ts.
#        KIT_AB_LEDGER=dir  — write every finding to dir, to compare two runs
#                             finding by finding
#                             (apps/docs/tests/kit/_helpers/ab-ledger.ts).
set -euo pipefail

# Run from the worktree root whatever the caller's cwd is: the config, the
# static directory and the specs are all named relative to it, and so is
# every path a caller hands over (--select, KIT_TIMINGS, KIT_STATIC_DIR), as
# before the kit moved into apps/docs (app#663).
cd "$(git rev-parse --show-toplevel)"

# Our own flags come out of the argument list; the rest goes to Playwright.
# `--shard=i/N` (or `--shard i/N`) becomes a dealt --test-list (4.).
ORIG=("$@")
SHARD=""
FULL=0
BASE_REF=""
SELECT_FILE=""
TARGET=0
ARGS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --shard=*) SHARD="${1#--shard=}"; TARGET=1 ;;
    --shard) SHARD="${2:?--shard needs i/N}"; TARGET=1; shift ;;
    --full) FULL=1 ;;
    --select=*) SELECT_FILE="${1#--select=}"; TARGET=1 ;;
    --select) SELECT_FILE="${2:?--select needs a units file}"; TARGET=1; shift ;;
    --base=*) BASE_REF="${1#--base=}" ;;
    --base) BASE_REF="${2:?--base needs a git revision}"; shift ;;
    -g|--grep|--test-list|--ui-host|--ui-port)
      TARGET=1; ARGS+=("$1"); [ "$#" -gt 1 ] && { ARGS+=("$2"); shift; } ;;
    -g?*|--grep=*|--test-list=*|--last-failed|--ui|--ui=*|--ui-host=*|--ui-port=*|--list|--only-changed|--only-changed=*)
      TARGET=1; ARGS+=("$1") ;;
    # Playwright 1.60's options that take a separate value: the value is not
    # a file filter. `--project` takes several, up to the next option.
    -c|--config|--browser|--global-timeout|--grep-invert|-j|--workers|--max-failures|--output|--repeat-each|--reporter|--retries|--run-agents|--test-list-invert|--timeout|--trace|--tsconfig|--update-source-method)
      ARGS+=("$1"); [ "$#" -gt 1 ] && { ARGS+=("$2"); shift; } ;;
    --project)
      ARGS+=("$1")
      while [ "$#" -gt 1 ] && [ "${2#-}" = "$2" ]; do ARGS+=("$2"); shift; done ;;
    # Options with an optional value from a fixed list.
    -u|--update-snapshots)
      ARGS+=("$1")
      case "${2:-}" in all|changed|missing|none) ARGS+=("$2"); shift ;; esac ;;
    --debug)
      ARGS+=("$1")
      case "${2:-}" in inspector|cli) ARGS+=("$2"); shift ;; esac ;;
    -*) ARGS+=("$1") ;;
    # A bare argument is a Playwright file filter (`links`, `axe-stories`,
    # apps/docs/tests/kit/links.spec.ts, links.spec.ts:40): you chose the tests.
    *) TARGET=1; ARGS+=("$1") ;;
  esac
  shift
done

# 5. What to run, decided BEFORE queueing for a lease: "nothing is affected"
# should not wait in the CPU queue to say so. The re-exec below inherits
# KIT_SELECTION, so the engine runs once per call.
AFFECTED=0
if [ -z "${CI:-}" ] && [ "$FULL" = 0 ] && [ "$TARGET" = 0 ]; then
  AFFECTED=1
else
  # CI, --full or a target: whatever a parent's environment says.
  KIT_SELECTION=""
fi
if [ "$AFFECTED" = 1 ] && [ -z "${KIT_SELECTION:-}" ]; then
  UNITS="${KIT_UNITS_FILE:-test-results/kit-affected-units.txt}"
  rm -f "$UNITS"
  if [ -f scripts/ci-select/local.ts ]; then
    set +e
    pnpm exec tsx scripts/ci-select/local.ts kit --units "$UNITS" ${BASE_REF:+--base "$BASE_REF"}
    rc=$?
    set -e
  else
    # A repository without the change selector (the kit's own): the sample,
    # as when the selection cannot narrow the run.
    printf '[kit-test] no change selector here (scripts/ci-select/local.ts); running the sample. `--full` runs the whole suite.\n' >&2
    rc=11
  fi
  case "$rc" in
    0)
      if [ ! -s "$UNITS" ]; then
        printf '[kit-test] the selection named no units file (%s); `--full` runs the whole suite.\n' "$UNITS" >&2
        exit 1
      fi
      KIT_SELECTION="select:$UNITS" ;;
    10) exit 0 ;;
    11) KIT_SELECTION="sample" ;;
    *)
      printf '[kit-test] the selection failed (exit %s); fix it, or run `--full` or name the specs yourself.\n' "$rc" >&2
      exit "$rc" ;;
  esac
  export KIT_SELECTION
fi
# 6. Units chosen elsewhere (CI's kit gate): an empty or missing file is
# a broken selection, never a run of nothing.
if [ -n "$SELECT_FILE" ]; then
  if [ ! -s "$SELECT_FILE" ]; then
    printf '[kit-test] --select %s: no such file, or it names no unit.\n' "$SELECT_FILE" >&2
    exit 1
  fi
  KIT_SELECTION="select:$SELECT_FILE"
  export KIT_SELECTION
fi

# The machine-wide CPU budget (scripts/slot.mjs): queue for a `kit` lease
# first, then run all of this inside it, so the port is freed only once this
# run may start. CI has no budget; a parent that holds a lease hands it down.
if [ -z "${CI:-}" ] && [ -z "${SLOT_GRANT:-}" ]; then
  exec node scripts/slot.mjs run --class kit -- bash apps/docs/tests/kit/run-kit-tests.sh ${ORIG[@]+"${ORIG[@]}"}
fi

# KIT_PORT, then the lane's PORT; CI uses 6007, where nothing else listens.
# Locally the default is derived from this worktree's path, so two lanes that
# set neither never reach for the same port.
if [ -n "${KIT_PORT:-}" ]; then
  PORT="$KIT_PORT"
elif [ -z "${PORT:-}" ]; then
  if [ -n "${CI:-}" ]; then
    PORT=6007
  else
    PORT=$((47000 + $(pwd -P | cksum | cut -d' ' -f1) % 1000))
  fi
fi
STATIC_DIR="${KIT_STATIC_DIR:-apps/docs/storybook-static}"
CONFIG="${KIT_PW_CONFIG:-apps/docs/playwright.kit.config.ts}"

if [ ! -f "$STATIC_DIR/index.json" ]; then
  printf '[kit-test] %s/index.json is missing — run `pnpm kit:build` first.\n' "$STATIC_DIR" >&2
  exit 1
fi
# Absolute from here on: the static server runs in the config's folder.
case "$STATIC_DIR" in /*) ;; *) STATIC_DIR="$PWD/$STATIC_DIR" ;; esac

# Only ever by port, never by process name: a name pattern would reach across
# worktrees and SIGKILL another lane's run (CLAUDE.md, "Git, branches, worktrees").
# And only the LISTENER, and only when it was started in this worktree: a bare
# `lsof -ti :PORT` also lists every client connected to the port (another
# lane's Chromium mid-run) and listeners that belong to other lanes, and this
# script used to kill them all. A foreign listener stops the run instead.
# Every kill is logged with the offending command line, so this can never be a
# silent execution of someone else's server.
if [ "${KIT_NO_FREE_PORT:-0}" != "1" ] && command -v lsof >/dev/null 2>&1; then
  HERE="$(pwd -P)"
  for pid in $(lsof -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null || true); do
    cmd="$(ps -o command= -p "$pid" 2>/dev/null || echo '<gone>')"
    cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1)"
    # This worktree or a folder in it: the static server runs in the
    # config's folder, apps/docs (app#663).
    if [ "$cwd" != "$HERE" ] && [ "${cwd#"$HERE"/}" = "$cwd" ]; then
      printf '[kit-test] port %s is held by pid %s (%s), started in %s, not in this worktree. Leaving it alone: set KIT_PORT to a free port.\n' "$PORT" "$pid" "$cmd" "${cwd:-an unknown directory}" >&2
      exit 1
    fi
    printf '[kit-test] port %s held by pid %s (%s) from this worktree — terminating it.\n' "$PORT" "$pid" "$cmd"
    kill "$pid" 2>/dev/null || true
  done
  # Give the socket a moment to be released before Playwright probes it.
  sleep 1
fi

# 5. The engine's answer: its units narrow the list, a global change takes the
# round-robin sample. Both go through the --test-list path of 4.
SELECT=()
case "${KIT_SELECTION:-}" in
  select:*)
    SELECT=(--select "${KIT_SELECTION#select:}")
    SHARD="${SHARD:-1/1}" ;;
  sample)
    SHARD="${SHARD:-${KIT_SAMPLE:-1/10}}"
    printf '[kit-test] sample: bash apps/docs/tests/kit/run-kit-tests.sh --shard=%s\n' "$SHARD" ;;
esac

# The geometry lint opens every story and is meant for the night
# (geometry-lint.spec.ts); it runs here only for a caller who names its file.
SKIP="@visual|@geometry"
for a in ${ARGS[@]+"${ARGS[@]}"}; do
  case "$a" in *geometry-lint|*geometry-lint.spec.ts*) SKIP="@visual" ;;
    geometry) echo "[kit] the sweep over every story is left out; name it: geometry-lint.spec.ts" ;; esac
done
BASE=(--config "$CONFIG" --grep-invert "$SKIP")
if [ -n "$SHARD" ]; then
  # Outside test-results/kit: Playwright empties its outputDir when a run starts.
  LIST="test-results/kit-shard-${SHARD/\//-of-}.txt"
  if [ -n "${KIT_TIMINGS:-}" ]; then SELECT+=(--timings "$KIT_TIMINGS"); fi
  KIT_PORT="$PORT" KIT_STATIC_DIR="$STATIC_DIR" \
    pnpm exec tsx tests/_helpers/shard.ts "$SHARD" "$LIST" --label kit ${SELECT[@]+"${SELECT[@]}"} -- "${BASE[@]}" ${ARGS[@]+"${ARGS[@]}"}
  ARGS+=(--test-list "$LIST")
fi

printf '[kit-test] serving %s on 127.0.0.1:%s\n' "$STATIC_DIR" "$PORT"
KIT_PORT="$PORT" KIT_STATIC_DIR="$STATIC_DIR" \
  exec pnpm exec playwright test "${BASE[@]}" ${ARGS[@]+"${ARGS[@]}"}
