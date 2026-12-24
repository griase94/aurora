#!/usr/bin/env node
/**
 * scripts/slot.mjs: a machine-wide CPU budget for tests and builds.
 *
 * Many agent lanes share one laptop. Each lane's runs are cheap alone; ten at
 * once bury the machine (load 80 to 228 on 14 cores, a job getting 17 % of a
 * core). Nothing macOS offers caps a process tree at a percentage, so this is
 * admission control: every heavy entry point holds a lease of CPU units before
 * it starts, and sizes its own parallelism (Playwright workers, Vitest
 * maxWorkers, bundler threads) from the units it was granted.
 *
 * One unit is one busy performance core. The budget is the only knob:
 *   env TEST_CPU_BUDGET (this shell) > ~/.config/<name>/test-budget
 *   (machine-wide; agents do not inherit the owner's shell) > 6.
 * `<name>` is the slot name: env SLOT_NAME, else `config.slotName` of the
 * package.json of the checkout this script sits in, else the machine-wide name
 * in ~/.config/slot/name (one line; put the same name there on a machine whose
 * repositories should share one budget), else `aurora`. Every checkout that
 * names the same slot shares one ledger and one budget.
 * Forms: `6` (units), `60%` (of the performance cores), `off`.
 *
 * Commands
 *   run --class C [opts] -- cmd args   queue, then run cmd inside a lease
 *   run --class C [opts] --sh 'script' [args]   the same for a shell script;
 *                                      args land at its end, as pnpm appends them
 *   acquire --class C --hold-pid P     queue, then write a lease held by pid P
 *                                      and print the grant as JSON (config guard)
 *   release --id ID                    drop a lease early (it is reaped anyway)
 *   watch-register --class C --pid P   list a watch-mode process (holds no units)
 *   status [--short] [--json]          budget, leases, queue, watchers, machine
 *   budget [N | N% | off | default]    print or set the machine-wide budget
 *   history [--since 1d] [--json]      per-job wall, CPU-s, peak RSS, queue wait
 *   calibrate [--since 7d]             propose class maxima from history
 *   ps                                 servers and runners in worktrees that
 *                                      hold no lease (an offer; it never kills)
 *
 * Options for run and acquire
 *   --no-wait          exit 75 at once if the job cannot start now
 *   --max-wait 8m      give up after this long in the queue (exit 75); default
 *                      SLOT_MAX_WAIT, else 8 min without a TTY (below an
 *                      agent's 10-min Bash cap), 60 min in a terminal
 *   --now              start at once, over budget (the user needs it now)
 *   --qos utility|default   override the class's QoS (macOS taskpolicy)
 *
 * `run` spots watch and UI modes in the wrapped command (`--ui`, `--watch`,
 * vitest without `run` in a terminal): those take no lease and one unit, as
 * at config load. If the limiter itself fails (anything but a queue give-up),
 * `run` says so loudly and runs the job with one unit and no lease, as the
 * config guard does.
 *
 * Environment
 *   CI                 set: every command runs its child directly (no ledger)
 *   SLOT_MAX_WAIT=2h   the queue wait limit when --max-wait is not given.
 *                      Package scripts hand --max-wait on to the tool, and an
 *                      agent's background task has no TTY either, so this is
 *                      how a background run waits longer than 8 min:
 *                      `SLOT_MAX_WAIT=2h pnpm test:e2e …` in run_in_background
 *   SLOT=off           run without a lease (logged to history)
 *   SLOT_GRANT         set by a wrapper or guard for its children; a nested
 *                      run or acquire inherits the parent's units, never queues
 *   SLOT_FAKE_PRESSURE=1   pretend memory pressure is high (acceptance tests)
 *   SLOT_PRESSURE_LEVEL    kern.memorystatus_level below this is pressure (20)
 *   SLOT_POLL_MS       queue poll interval (1000)
 *   SLOT_QOS=default   never clamp a class to the utility QoS
 *
 * Exit codes
 *   75 (EX_TEMPFAIL)   the job never started: --no-wait, --max-wait, or a
 *                      ledger written by a newer protocol (rebase onto main)
 *   otherwise          the child's own exit code (128 + n for a signal)
 *
 * Ledger: ~/.cache/<name>-slots/ (leases/, queue/, watchers/,
 * history.jsonl, VERSION, seq). Every admission runs under `lockf` (BSD
 * flock(2); `flock` on Linux): the kernel drops the lock when its holder
 * dies, `kill -9` included, so there is no stale lock to break. A lease or
 * ticket is live while its process lives with the same start time (guards PID
 * reuse); whoever scans next reaps the dead ones, so a crash self-heals
 * without a daemon.
 */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { cpus, homedir, tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** Bump on ANY change to the ledger's file format or admission semantics. */
export const PROTOCOL_VERSION = 1;
export const EX_TEMPFAIL = 75;
export const DEFAULT_BUDGET = 6;
export const DEFAULT_PRESSURE_LEVEL = 20;

/**
 * @typedef {{ min: number, max: number, qos: "default" | "utility", lease: boolean, note: string }} ClassSpec
 */

/**
 * Job classes. `min` is what the head of the queue waits for (clamped to the
 * budget, so `budget 1` still runs a build, alone); `max` is the most it is
 * granted when units are free. Starting values; `slot
 * calibrate` proposes replacements from history.
 *
 * @type {Readonly<Record<string, ClassSpec>>}
 */
export const CLASSES = Object.freeze({
  // One worker until the e2e slots land (PLAN 3.2); more units would sit idle.
  e2e: {
    min: 1,
    max: 1,
    qos: "default",
    lease: true,
    note: "playwright.config.ts",
  },
  kit: {
    min: 1,
    max: 4,
    qos: "utility",
    lease: true,
    note: "apps/docs/playwright.kit.config.ts, run-kit-tests.sh",
  },
  atlas: {
    min: 1,
    max: 2,
    qos: "utility",
    lease: true,
    note: "apps/docs/playwright.atlas.config.ts",
  },
  // Aurora's three consumer fixtures: small static apps, two workers.
  examples: {
    min: 1,
    max: 2,
    qos: "utility",
    lease: true,
    note: "playwright.examples.config.ts",
  },
  // The design-review smoke runs one worker against one answers file.
  studio: {
    min: 1,
    max: 1,
    qos: "utility",
    lease: true,
    note: "a local UI driver's Playwright config",
  },
  "vitest-fast": {
    min: 1,
    max: 4,
    qos: "default",
    lease: true,
    note: "vitest.fast.config.ts",
  },
  "vitest-db": {
    min: 1,
    max: 4,
    qos: "default",
    lease: true,
    note: "vitest.config.ts",
  },
  build: {
    min: 2,
    max: 4,
    qos: "default",
    lease: true,
    note: "vite build, storybook build",
  },
  // svelte-check is mostly single-threaded (148 CPU-s in 536 s measured).
  check: { min: 1, max: 1, qos: "default", lease: true, note: "svelte-check" },
  driver: {
    min: 1,
    max: 1,
    qos: "default",
    lease: true,
    note: "ad-hoc Playwright scripts (withSlot)",
  },
  visual: {
    min: 1,
    max: 2,
    qos: "utility",
    lease: true,
    note: "scripts/visual.sh",
  },
  watch: {
    min: 0,
    max: 1,
    qos: "utility",
    lease: false,
    note: "watch and UI modes: no lease, one worker",
  },
});

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested in tests/unit/slot.test.ts)
// ---------------------------------------------------------------------------

/**
 * @typedef {{ kind: "units", units: number } | { kind: "off" } | { kind: "invalid", reason: string }} Budget
 */

/**
 * Parse one budget value. `pCores` is the number of performance cores, the
 * base of a percentage (E-cores are slower and macOS routes background work
 * there, so they are not budgeted).
 *
 * @param {string | undefined | null} raw
 * @param {number} pCores
 * @returns {Budget}
 */
export function parseBudget(raw, pCores) {
  const text = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (text === "") return { kind: "invalid", reason: "empty" };
  if (text === "off") return { kind: "off" };
  const pct = /^(\d{1,3})\s*%$/.exec(text);
  if (pct) {
    const n = Number(pct[1]);
    if (n < 1 || n > 100)
      return { kind: "invalid", reason: `${text} is not between 1% and 100%` };
    return {
      kind: "units",
      units: Math.max(1, Math.floor((pCores * n) / 100)),
    };
  }
  if (/^\d{1,3}$/.test(text)) {
    const n = Number(text);
    if (n < 1)
      return {
        kind: "invalid",
        reason: "a budget is at least 1 unit (or off)",
      };
    return { kind: "units", units: n };
  }
  return { kind: "invalid", reason: `"${raw}" is neither N, N% nor off` };
}

/**
 * Resolve the budget: env > file > default. An invalid value is skipped with
 * a warning rather than blocking every job on a typo.
 *
 * @param {{ env: Record<string, string | undefined>, fileText: string | null, pCores: number }} input
 * @returns {{ budget: Budget, source: "env" | "file" | "default", warnings: string[] }}
 */
export function resolveBudget({ env, fileText, pCores }) {
  /** @type {string[]} */
  const warnings = [];
  const fromEnv = env["TEST_CPU_BUDGET"];
  if (fromEnv !== undefined && fromEnv.trim() !== "") {
    const b = parseBudget(fromEnv, pCores);
    if (b.kind !== "invalid") return { budget: b, source: "env", warnings };
    warnings.push(`TEST_CPU_BUDGET ignored: ${b.reason}`);
  }
  if (fileText !== null && fileText.trim() !== "") {
    const b = parseBudget(fileText.split("\n")[0], pCores);
    if (b.kind !== "invalid") return { budget: b, source: "file", warnings };
    warnings.push(`budget file ignored: ${b.reason}`);
  }
  return {
    budget: { kind: "units", units: DEFAULT_BUDGET },
    source: "default",
    warnings,
  };
}

/**
 * @param {string} cls
 * @returns {ClassSpec}
 */
export function classSpec(cls) {
  const spec = CLASSES[cls];
  if (!spec)
    throw new Error(
      `unknown class "${cls}" (known: ${Object.keys(CLASSES).join(", ")})`,
    );
  return spec;
}

/**
 * The admission rule for one ticket, decided under the ledger lock.
 *
 * - Only the head of the FIFO queue is admitted (no backfill: a stream of
 *   light jobs cannot starve a heavy one).
 * - It needs `min(class.min, budget)` free units.
 * - Under memory pressure it waits, unless none of our leases is live: the
 *   machine can delay our work but never deadlock it.
 * - The grant is elastic: `min(class.max, budget - used)`.
 * - `now` admits at once, over budget if need be.
 *
 * @param {{ cls: string, budget: number, used: number, liveLeases: number, isHead: boolean, pressure: boolean, now: boolean, versionOk: boolean }} s
 * @returns {{ admit: true, units: number, over: boolean } | { admit: false, reason: "version" | "queue" | "budget" | "pressure" }}
 */
export function decideAdmission(s) {
  const spec = classSpec(s.cls);
  if (!s.versionOk) return { admit: false, reason: "version" };
  const need = Math.max(1, Math.min(spec.min, s.budget));
  const free = s.budget - s.used;
  if (s.now) {
    const units = Math.max(need, Math.min(spec.max, free));
    return { admit: true, units, over: s.used + units > s.budget };
  }
  if (!s.isHead) return { admit: false, reason: "queue" };
  if (s.used + need > s.budget) return { admit: false, reason: "budget" };
  if (s.pressure && s.liveLeases > 0)
    return { admit: false, reason: "pressure" };
  return { admit: true, units: Math.min(spec.max, free), over: false };
}

/**
 * SLOT_GRANT is `<units>:<class>:<lease id or source>`, for example
 * `3:kit:000000000042-81234` or `4:kit:off`.
 *
 * @param {string} units
 * @param {string} cls
 * @param {string} id
 */
export function formatGrant(units, cls, id) {
  return `${units}:${cls}:${id}`;
}

/**
 * @param {string | undefined} raw
 * @returns {{ units: number, cls: string, id: string } | null}
 */
export function parseGrant(raw) {
  if (!raw) return null;
  const m = /^(\d+):([a-z0-9-]+):(\S+)$/.exec(raw.trim());
  if (!m) return null;
  const units = Number(m[1]);
  if (units < 1) return null;
  return { units, cls: m[2] ?? "", id: m[3] ?? "" };
}

/**
 * Whether a config is being loaded by a long-lived watch or UI process, which
 * must hold no units (it would pin them for hours), or by a quick listing.
 *
 * Vitest watches unless told `run` (or `--run`), or when stdin is not a TTY or
 * CI is set; `vitest watch` / `vitest dev` / `--watch` always watch.
 * Playwright's long-lived mode is `--ui`; `--list` only collects.
 *
 * @param {"vitest" | "playwright" | "other"} tool
 * @param {readonly string[]} args   argv after the script path
 * @param {boolean} stdinIsTTY
 * @returns {"watch" | "list" | "run"}
 */
export function detectMode(tool, args, stdinIsTTY) {
  if (tool === "vitest") {
    const words = args.filter((a) => !a.startsWith("-"));
    if (args.includes("--run") || words[0] === "run" || words[0] === "bench")
      return "run";
    if (words[0] === "list") return "list";
    if (
      words[0] === "watch" ||
      words[0] === "dev" ||
      args.includes("--watch") ||
      args.includes("-w")
    )
      return "watch";
    return stdinIsTTY ? "watch" : "run";
  }
  if (tool === "playwright") {
    if (
      args.some(
        (a) =>
          a === "--ui" ||
          a.startsWith("--ui-port") ||
          a.startsWith("--ui-host"),
      )
    )
      return "watch";
    if (args.includes("--list")) return "list";
    return "run";
  }
  return "run";
}

/**
 * The same question for a command `slot run` wraps, which may be a runner
 * script rather than the tool: `pnpm test:e2e --ui` arrives as
 * `playwright test --ui`, `run-kit-tests.sh --ui` as `bash … --ui`, and
 * pnpm appends the caller's flags to a `--sh` script. A long-lived session
 * must not hold units for hours.
 *
 * @param {{ sh?: string, cmd: readonly string[] }} o   as parsed for `run`
 * @param {boolean} stdinIsTTY
 * @returns {"watch" | "run"}
 */
export function wrappedMode(o, stdinIsTTY) {
  if (o.sh === undefined && o.cmd.length > 0) {
    const tool = toolFromArgv(o.cmd[0] ?? "");
    if (tool !== "other")
      return detectMode(tool, o.cmd.slice(1), stdinIsTTY) === "watch"
        ? "watch"
        : "run";
  }
  // A runner script or a shell script: its own arguments are the caller's.
  const args = o.sh === undefined ? o.cmd.slice(1) : o.cmd;
  if (
    detectMode("playwright", args, false) === "watch" ||
    args.includes("--watch")
  )
    return "watch";
  return "run";
}

/**
 * @param {string} argv1   process.argv[1]
 * @returns {"vitest" | "playwright" | "other"}
 */
export function toolFromArgv(argv1) {
  const p = argv1.replaceAll("\\", "/");
  if (/(^|\/)vitest(\.mjs)?$|\/vitest\/vitest\.mjs$|\/vitest\/dist\//.test(p))
    return "vitest";
  if (
    /(^|\/)playwright(\.js)?$|\/playwright(-core)?\/cli\.js$|\/@playwright\/test\/cli\.js$|\/playwright\/lib\//.test(
      p,
    )
  )
    return "playwright";
  return "other";
}

/**
 * "8m", "90s", "2h", "1d", "500ms" or a bare number of seconds.
 *
 * @param {string} text
 * @returns {number} milliseconds
 */
export function parseDuration(text) {
  const m = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)?$/.exec(String(text).trim());
  if (!m) throw new Error(`not a duration: "${text}" (use 90s, 8m, 2h, 1d)`);
  const n = Number(m[1]);
  /** @type {Record<string, number>} */
  const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Math.round(n * (unit[m[2] ?? "s"] ?? 1000));
}

/**
 * @param {number} ms
 */
export function formatDuration(ms) {
  if (ms < 60_000) return `${Math.max(0, Math.round(ms / 1000))} s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} min`;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * Parse `ps -o pid=,stat=,lstart=` output into pid -> {stat, lstart}.
 * lstart ("Mon Nov  2 18:10:00 2026") is normalised to single spaces.
 *
 * @param {string} text
 * @returns {Map<number, { stat: string, lstart: string }>}
 */
export function parsePsLstart(text) {
  /** @type {Map<number, { stat: string, lstart: string }>} */
  const out = new Map();
  for (const line of text.split("\n")) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 3) continue;
    const pid = Number(parts[0]);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    out.set(pid, { stat: parts[1] ?? "", lstart: parts.slice(2).join(" ") });
  }
  return out;
}

/**
 * @typedef {{ pid: number, lstart: string }} ProcRef
 * @typedef {{ v?: number, id: string, cls: string, units?: number, pid: number, lstart: string, child?: ProcRef, hold?: ProcRef, cwd?: string, since: number, over?: boolean, seq?: number, cmd?: string, nonce?: string }} Rec
 */

/**
 * A queued job whose waiter (or, for a guard's ticket, the config process)
 * is stopped, as by Ctrl-Z. It cannot claim its turn, so it is passed over
 * instead of blocking every lane behind it, and keeps its place: once
 * resumed (`fg`) it is next again. `ps` reports a stopped process with a
 * `T` in its state.
 *
 * @param {Rec} rec
 * @param {Map<number, { stat: string, lstart: string }>} procs
 */
export function isStopped(rec, procs) {
  return [rec.pid, rec.hold?.pid].some(
    (pid) => pid !== undefined && !!procs.get(pid)?.stat.includes("T"),
  );
}

/**
 * The pids of a record written with an unknown start time (`ps` failed
 * then, so it says ""). isLive counts each of them as live for as long as
 * the pid exists, so if that pid is reused by a long-lived process the
 * record stays, and a lease withholds its units until `slot release --id`.
 * `slot status` names them so that case is visible.
 *
 * @param {Rec} rec
 * @returns {number[]}
 */
export function unknownStartPids(rec) {
  return [{ pid: rec.pid, lstart: rec.lstart }, rec.child, rec.hold].flatMap(
    (ref) => (ref && Number.isInteger(ref.pid) && !ref.lstart ? [ref.pid] : []),
  );
}

/**
 * The tickets that compete for the head of the queue, in FIFO order: every
 * live ticket except the stopped ones. `self` always stays in, so a waiter
 * that the caller's (cached) view still saw as stopped finds its place.
 *
 * @template {{ id: string }} T
 * @param {readonly T[]} tickets   sorted by seq
 * @param {ReadonlySet<string>} stopped   ticket ids
 * @param {string} [self]
 * @returns {T[]}
 */
export function queueOrder(tickets, stopped, self) {
  return tickets.filter((t) => t.id === self || !stopped.has(t.id));
}

/**
 * A lease is live while its holder lives: the wrapper, or (when the wrapper
 * was killed and its job survived) the job's own process. A ticket is live
 * while the waiter lives and, for a guard's ticket, the config process it
 * waits for. Identity is pid AND start time, so a reused pid is dead; a
 * pid that exists but whose start time `ps` could not tell stays live.
 *
 * @param {Rec} rec
 * @param {"lease" | "ticket" | "watcher"} kind
 * @param {Map<number, { stat: string, lstart: string }>} procs
 */
export function isLive(rec, kind, procs) {
  /** @param {ProcRef | undefined} ref */
  const alive = (ref) => {
    const info = ref && procs.get(ref.pid);
    if (!ref || !info) return false;
    // An empty start time is unknown, never a mismatch: `ps` failed when the
    // record was written or when it was read, and the pid exists, so the
    // record counts as live. The cost is a slower reap; calling it dead
    // would be an over-grant.
    return info.lstart === "" || !ref.lstart || info.lstart === ref.lstart;
  };
  const self = alive({ pid: rec.pid, lstart: rec.lstart });
  if (kind === "ticket") return self && (rec.hold ? alive(rec.hold) : true);
  if (kind === "lease") return self || alive(rec.child);
  return self;
}

/**
 * Parse `/usr/bin/time -l` output (macOS) into CPU seconds and peak RSS.
 *
 * @param {string} text
 * @returns {{ realS: number, cpuS: number, maxRssMb: number } | null}
 */
export function parseTimeL(text) {
  const head = /([\d.]+)\s+real\s+([\d.]+)\s+user\s+([\d.]+)\s+sys/.exec(text);
  if (!head) return null;
  const rss = /(\d+)\s+maximum resident set size/.exec(text);
  return {
    realS: Number(head[1]),
    cpuS: Math.round((Number(head[2]) + Number(head[3])) * 10) / 10,
    maxRssMb: rss ? Math.round(Number(rss[1]) / 1048576) : 0,
  };
}

/**
 * Nearest-rank percentile.
 *
 * @param {number[]} values
 * @param {number} p  0..100
 */
export function percentile(values, p) {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(
    sorted.length,
    Math.max(1, Math.ceil((p / 100) * sorted.length)),
  );
  return /** @type {number} */ (sorted[rank - 1]);
}

/**
 * @typedef {{ ts: number, cls: string, outcome: string, units?: number, waitMs?: number, wallMs?: number, cpuS?: number, maxRssMb?: number, cwd?: string, cmd?: string, code?: number }} HistoryEntry
 */

/**
 * Per-class summary of finished jobs.
 *
 * @param {HistoryEntry[]} entries
 */
export function summarizeHistory(entries) {
  /** @type {Map<string, HistoryEntry[]>} */
  const by = new Map();
  for (const e of entries) {
    const list = by.get(e.cls) ?? [];
    list.push(e);
    by.set(e.cls, list);
  }
  /** @type {Record<string, { jobs: number, waited: number, gaveUp: number, waitP50: number, waitP90: number, wallP50: number, wallP90: number, cpuPctP90: number }>} */
  const out = {};
  for (const [cls, list] of by) {
    const finished = list.filter(
      (e) => typeof e.wallMs === "number" && e.wallMs > 0,
    );
    const waits = list.map((e) => e.waitMs ?? 0);
    const cpuPct = finished
      .filter((e) => typeof e.cpuS === "number")
      .map((e) => (100 * (e.cpuS ?? 0) * 1000) / (e.wallMs ?? 1));
    out[cls] = {
      jobs: list.length,
      waited: waits.filter((w) => w > 1000).length,
      gaveUp: list.filter((e) => e.outcome === "gave-up").length,
      waitP50: percentile(waits, 50),
      waitP90: percentile(waits, 90),
      wallP50: percentile(
        finished.map((e) => e.wallMs ?? 0),
        50,
      ),
      wallP90: percentile(
        finished.map((e) => e.wallMs ?? 0),
        90,
      ),
      cpuPctP90: percentile(cpuPct, 90),
    };
  }
  return out;
}

/**
 * `test 5/6 · q2` for a statusline.
 *
 * @param {{ used: number, budget: Budget, queued: number }} s
 */
export function formatShort(s) {
  const b = s.budget.kind === "units" ? String(s.budget.units) : "off";
  return `test ${s.used}/${b}${s.queued ? ` · q${s.queued}` : ""}`;
}

/**
 * A short label for a working directory: `worktrees/<slug>` for a lane,
 * else the last two path segments.
 *
 * @param {string | undefined} cwd
 */
export function placeLabel(cwd) {
  if (!cwd) return "?";
  const parts = cwd.split(sep).filter(Boolean);
  const i = parts.lastIndexOf("worktrees");
  if (i >= 0 && parts[i + 1]) return `worktrees/${parts[i + 1]}`;
  return parts.slice(-2).join("/");
}

/**
 * Environment a job derives its own parallelism from. Bundler thread caps
 * must be set before Node starts (Rolldown reads them at load), which is why
 * the wrapper sets them and vite.config.ts cannot. UV_THREADPOOL_SIZE stays
 * at libuv's default 4: it is the file-I/O pool, and shrinking it trades disk
 * latency for no CPU.
 *
 * A cap the caller set explicitly wins, capped at the grant: running the DB
 * lane serially (`VITEST_MAX_WORKERS=1 pnpm test --run`) keeps one worker,
 * and asking for more than the grant gets the grant. A value that is not a
 * positive integer is ignored.
 *
 * @param {string} cls
 * @param {number} units
 * @param {Record<string, string | undefined>} [callerEnv]
 * @returns {Record<string, string>}
 */
export function derivedEnv(cls, units, callerEnv = {}) {
  /** @param {string} name */
  const cap = (name) => {
    const raw = callerEnv[name]?.trim() ?? "";
    const explicit = /^[1-9]\d*$/.test(raw) ? Number(raw) : units;
    return String(Math.min(explicit, units));
  };
  /** @type {Record<string, string>} */
  const env = { SLOT_UNITS: String(units) };
  if (cls === "build") {
    env["ROLLDOWN_WORKER_THREADS"] = cap("ROLLDOWN_WORKER_THREADS");
    env["RAYON_NUM_THREADS"] = cap("RAYON_NUM_THREADS");
  }
  if (cls === "vitest-fast" || cls === "vitest-db")
    env["VITEST_MAX_WORKERS"] = cap("VITEST_MAX_WORKERS");
  return env;
}

// ---------------------------------------------------------------------------
// Machine and ledger I/O
// ---------------------------------------------------------------------------

const SELF = fileURLToPath(import.meta.url);

/** @param {Record<string, string | undefined>} env */
function isCI(env) {
  return !!env["CI"];
}

/** The slot name a checkout falls back to when nothing names one. */
export const NEUTRAL_SLOT_NAME = "aurora";

/**
 * Which ledger and budget file this copy of the script uses. Pure: the caller
 * passes the environment and the text of the nearest package.json.
 *
 * @param {{ env: Record<string, string | undefined>, packageJsonText: string | null, machineName?: string | null }} input
 * @returns {{ name: string, source: "env" | "package.json" | "machine" | "default" }}
 */
export function resolveSlotName({ env, packageJsonText, machineName = null }) {
  const ok = (/** @type {unknown} */ v) =>
    typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(v.trim());
  const fromEnv = env["SLOT_NAME"];
  if (ok(fromEnv)) return { name: String(fromEnv).trim(), source: "env" };
  if (packageJsonText !== null) {
    try {
      const configured = JSON.parse(packageJsonText)?.config?.slotName;
      if (ok(configured))
        return { name: String(configured).trim(), source: "package.json" };
    } catch {
      // an unreadable package.json names no slot; the neutral default applies
    }
  }
  if (ok(machineName))
    return { name: String(machineName).trim(), source: "machine" };
  return { name: NEUTRAL_SLOT_NAME, source: "default" };
}

/**
 * The ledger directory and the budget file of a slot name, under `home`.
 *
 * @param {string} home
 * @param {string} name
 */
export function slotPaths(home, name) {
  const dir = join(home, ".cache", `${name}-slots`);
  return {
    dir,
    leases: join(dir, "leases"),
    queue: join(dir, "queue"),
    watchers: join(dir, "watchers"),
    lock: join(dir, "ledger.lock"),
    seq: join(dir, "seq"),
    version: join(dir, "VERSION"),
    history: join(dir, "history.jsonl"),
    budgetFile: join(home, ".config", name, "test-budget"),
  };
}

/** The package.json of the checkout this script sits in (scripts/..). */
function nearestPackageJson() {
  try {
    return readFileSync(join(dirname(SELF), "..", "package.json"), "utf8");
  } catch {
    return null;
  }
}

/** The machine-wide slot name (~/.config/slot/name), or null. */
function machineSlotName() {
  try {
    return readFileSync(join(homedir(), ".config", "slot", "name"), "utf8");
  } catch {
    return null;
  }
}

function paths() {
  const { name } = resolveSlotName({
    env: process.env,
    packageJsonText: nearestPackageJson(),
    machineName: machineSlotName(),
  });
  return slotPaths(homedir(), name);
}

function ensureDirs() {
  const p = paths();
  for (const d of [p.leases, p.queue, p.watchers])
    mkdirSync(d, { recursive: true });
  return p;
}

/** @type {number | undefined} */
let pCoresCache;
function pCores() {
  if (pCoresCache !== undefined) return pCoresCache;
  let n = NaN;
  if (process.platform === "darwin") {
    const r = spawnSync("sysctl", ["-n", "hw.perflevel0.logicalcpu"], {
      encoding: "utf8",
    });
    n = Number(r.stdout?.trim());
  }
  pCoresCache = Number.isInteger(n) && n > 0 ? n : cpus().length;
  return pCoresCache;
}

/** @param {Record<string, string | undefined>} env */
function currentBudget(env) {
  const fileText = readOrNull(paths().budgetFile);
  return resolveBudget({ env, fileText, pCores: pCores() });
}

/** @type {{ tool: string, args: (file: string, cmd: string[]) => string[] } | null | undefined} */
let lockToolCache;
/**
 * `lockf` on macOS/BSD, `flock` on Linux; null when neither exists, in which
 * case the limiter steps aside (it never blocks a machine it cannot manage).
 */
function lockTool() {
  if (lockToolCache !== undefined) return lockToolCache;
  const has = (/** @type {string} */ bin) =>
    spawnSync("sh", ["-c", `command -v ${bin}`], { encoding: "utf8" })
      .status === 0;
  if (has("lockf")) {
    lockToolCache = {
      tool: "lockf",
      args: (file, cmd) => ["-k", "-t", "10", file, ...cmd],
    };
  } else if (has("flock")) {
    lockToolCache = {
      tool: "flock",
      args: (file, cmd) => [
        "-E",
        String(EX_TEMPFAIL),
        "-w",
        "10",
        file,
        ...cmd,
      ],
    };
  } else {
    lockToolCache = null;
  }
  return lockToolCache;
}

/** @param {number} pid */
function pidExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return /** @type {NodeJS.ErrnoException} */ (err).code === "EPERM";
  }
}

/**
 * pid -> {stat, lstart} for the given pids, in one `ps` call. `ps` itself
 * can fail (a fork failure under exactly the load this limiter is for), and
 * then it lists nothing: a pid it leaves out that `kill(pid, 0)` still finds
 * gets an unknown entry (empty stat and start time), which isLive counts as
 * live. Unknown never becomes dead. Unknown entries are not cached, so the
 * next scan asks `ps` again.
 *
 * @param {Iterable<number>} pids
 */
function procInfo(pids) {
  const list = [
    ...new Set([...pids].filter((p) => Number.isInteger(p) && p > 0)),
  ];
  if (list.length === 0) return new Map();
  const r = spawnSync(
    "ps",
    ["-o", "pid=,stat=,lstart=", "-p", list.join(",")],
    {
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C" },
    },
  );
  const out = parsePsLstart(r.stdout ?? "");
  const now = Date.now();
  for (const [pid, info] of out) procCache.set(pid, { ...info, at: now });
  for (const pid of list)
    if (!out.has(pid) && pidExists(pid)) out.set(pid, { stat: "", lstart: "" });
  return out;
}

/**
 * Start times `ps` reported, by pid. Exported for the tests only.
 *
 * @type {Map<number, { stat: string, lstart: string, at: number }>}
 */
export const procCache = new Map();

/**
 * The same answer as procInfo, cheaply enough to call on every queue poll:
 * `kill(pid, 0)` says whether a pid exists (no process spawned), and its
 * start time comes from a cache that `ps` refreshes every 30 s, for a pid
 * not seen before, and for a pid whose cached start time differs from the
 * one a record expects. That last refresh matters: a pid reused within the
 * 30 s still carries its predecessor's start time in the cache, and the new
 * process's records would look dead, which is an over-grant. The one case
 * the cache can still get wrong is the other way round, a dead record whose
 * pid was reused within the 30 s: it passes for live until the next
 * refresh, which only withholds units for a while.
 *
 * @param {Iterable<{ pid: number, lstart?: string }>} refs
 *   the pids to look up, each with the start time a record expects, if any
 */
export function procInfoCached(refs) {
  /** @type {Map<number, Set<string>>} */
  const expected = new Map();
  for (const { pid, lstart } of refs) {
    if (!Number.isInteger(pid) || pid <= 0) continue;
    const want = expected.get(pid) ?? new Set();
    if (lstart) want.add(lstart);
    expected.set(pid, want);
  }
  /** @type {Map<number, { stat: string, lstart: string }>} */
  const out = new Map();
  /** @type {number[]} */
  const stale = [];
  const now = Date.now();
  for (const [pid, want] of expected) {
    if (!pidExists(pid)) {
      procCache.delete(pid);
      continue;
    }
    const hit = procCache.get(pid);
    const agrees = [...want].every((lstart) => lstart === hit?.lstart);
    if (hit && now - hit.at < 30_000 && agrees) out.set(pid, hit);
    else stale.push(pid);
  }
  for (const [pid, info] of procInfo(stale)) out.set(pid, info);
  return out;
}

/**
 * The start time a new record is written with. When `ps` cannot tell for a
 * pid that exists, it tries twice more, 100 ms apart, then writes "" (an
 * unknown start time: isLive then goes by the pid alone).
 *
 * @param {number} pid
 */
function lstartOf(pid) {
  for (let attempt = 0; ; attempt++) {
    const info = procInfoCached([{ pid }]).get(pid);
    if (!info || info.lstart !== "" || attempt >= 2) return info?.lstart ?? "";
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }
}

/**
 * @param {string} dir
 * @returns {Rec[]}
 */
function readRecords(dir) {
  /** @type {Rec[]} */
  const out = [];
  /** @type {string[]} */
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    if (!name.endsWith(".json") || name.startsWith(".")) continue;
    try {
      out.push(JSON.parse(readFileSync(join(dir, name), "utf8")));
    } catch {
      // Half-written files cannot exist (writes are rename-atomic); an
      // unreadable one is foreign or corrupt and is ignored, not trusted.
    }
  }
  return out;
}

/**
 * @param {string} file
 * @returns {string | null}
 */
function readOrNull(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/**
 * @param {string} file
 * @param {unknown} data
 */
function writeAtomic(file, data) {
  const tmp = join(
    dirname(file),
    `.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`,
  );
  writeFileSync(tmp, typeof data === "string" ? data : JSON.stringify(data));
  renameSync(tmp, file);
}

/** @param {string} file */
function removeQuiet(file) {
  try {
    unlinkSync(file);
  } catch {
    // already gone
  }
}

/**
 * The ledger as seen without the lock. Dead verdicts made here stay true
 * (a dead process does not come back, and a reused pid has another start
 * time), so they are safe to hand to the locked transaction; live verdicts
 * may be stale, which only ever makes admission more conservative. A pid
 * whose start time `ps` could not tell is never a dead verdict (procInfo).
 *
 * @param {boolean} [fresh]  ask `ps` about every pid (status needs `stat`)
 */
function snapshot(fresh = false) {
  const p = ensureDirs();
  const leases = readRecords(p.leases);
  const tickets = readRecords(p.queue).sort(
    (a, b) => (a.seq ?? 0) - (b.seq ?? 0),
  );
  const watchers = readRecords(p.watchers);
  /** @type {ProcRef[]} */
  const refs = [];
  for (const r of [...leases, ...tickets, ...watchers]) {
    refs.push({ pid: r.pid, lstart: r.lstart });
    if (r.child) refs.push(r.child);
    if (r.hold) refs.push(r.hold);
  }
  const procs = fresh ? procInfo(refs.map((r) => r.pid)) : procInfoCached(refs);
  const liveLeases = leases.filter((r) => isLive(r, "lease", procs));
  // A ticket whose lease exists is already admitted (see txnMain): it is
  // stale, not queued, and goes to the transaction's reap list.
  const leaseIds = new Set(leases.map((l) => l.id));
  const liveTickets = tickets.filter(
    (r) => isLive(r, "ticket", procs) && !leaseIds.has(r.id),
  );
  const liveWatchers = watchers.filter((r) => isLive(r, "watcher", procs));
  const stopped = new Set(
    liveTickets.filter((t) => isStopped(t, procs)).map((t) => t.id),
  );
  const dead = [
    ...leases
      .filter((r) => !liveLeases.includes(r))
      .map((r) => `lease:${r.id}`),
    ...tickets
      .filter((r) => !liveTickets.includes(r))
      .map((r) => `ticket:${r.id}`),
    ...watchers
      .filter((r) => !liveWatchers.includes(r))
      .map((r) => `watcher:${r.id}`),
  ];
  const ledgerVersion =
    Number(readOrNull(p.version)?.trim()) || PROTOCOL_VERSION;
  return {
    liveLeases,
    liveTickets,
    liveWatchers,
    stopped,
    dead,
    procs,
    ledgerVersion,
  };
}

/**
 * kern.memorystatus_level is the kernel's own "how much memory is left"
 * percentage. It is the pressure signal; swap is not (macOS keeps swap
 * allocated long after pressure eases: 91 % swap was measured at level 65).
 *
 * @param {Record<string, string | undefined>} env
 */
function memoryPressure(env) {
  if (env["SLOT_FAKE_PRESSURE"] === "1")
    return { pressure: true, level: 0, fake: true };
  if (process.platform !== "darwin")
    return { pressure: false, level: NaN, fake: false };
  const r = spawnSync("sysctl", ["-n", "kern.memorystatus_level"], {
    encoding: "utf8",
  });
  const level = Number(r.stdout?.trim());
  const threshold =
    Number(env["SLOT_PRESSURE_LEVEL"]) || DEFAULT_PRESSURE_LEVEL;
  return {
    pressure: Number.isFinite(level) && level < threshold,
    level,
    fake: false,
  };
}

/**
 * Run one ledger transaction under the lock: `lockf … node slot.mjs _txn`.
 * The kernel holds the lock exactly as long as that process lives, so a
 * transaction killed half-way leaves at worst a lease or ticket written for
 * a request whose caller retries (both are idempotent by id).
 *
 * @param {string} op
 * @param {Record<string, unknown>} payload
 * @returns {any}
 */
function txn(op, payload) {
  const lt = lockTool();
  if (!lt) throw new Error("no lock tool");
  const p = ensureDirs();
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    const r = spawnSync(
      lt.tool,
      lt.args(p.lock, [process.execPath, SELF, "_txn", op]),
      {
        input: JSON.stringify(payload),
        encoding: "utf8",
        env: process.env,
      },
    );
    if (r.status === 0 && r.stdout) {
      try {
        return JSON.parse(r.stdout);
      } catch {
        // fall through to the retry
      }
    }
    // A transaction that failed by itself is a bug: say so at once. Retried
    // are a lock timeout (75), and a transaction killed by a signal: lockf
    // reports that as 70 (EX_SOFTWARE), flock as 128 + n.
    const killed =
      r.signal !== null ||
      r.status === EX_TEMPFAIL ||
      r.status === 70 ||
      (r.status !== null && r.status >= 128);
    if (!killed && r.status !== 0) {
      throw new Error(
        `slot: ledger transaction "${op}" failed (status ${r.status}): ${r.stderr?.trim() ?? ""}`,
      );
    }
    // Lock timeout (75) or a transaction killed by a signal: retry. Something
    // holding the ledger lock for minutes is a bug worth a loud error rather
    // than a silent bypass.
    if (Date.now() - started > 120_000) {
      throw new Error(
        `slot: ledger transaction "${op}" failed for 2 min (last status ${r.status}, ${r.stderr?.trim() ?? ""})`,
      );
    }
    sleepSync(20 + Math.random() * 80 * Math.min(attempt + 1, 10));
  }
}

/** @param {number} ms */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** @param {number} ms */
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * The locked side. Reads the request from stdin, prints the answer as JSON.
 *
 * @param {string} op
 */
function txnMain(op) {
  const p = ensureDirs();
  /** @type {any} */
  const req = JSON.parse(readFileSync(0, "utf8") || "{}");
  const testHook = process.env["SLOT_TEST_TXN_HOOK"];
  if (testHook) {
    // Acceptance tests only: prove mutual exclusion and survive kill -9
    // inside the critical section.
    testInsideCriticalSection(testHook);
  }
  // Reap what the caller saw dead before it took the lock.
  for (const key of /** @type {string[]} */ (req.dead ?? [])) {
    const [kind, id] = key.split(":");
    const dir =
      kind === "lease"
        ? p.leases
        : kind === "ticket"
          ? p.queue
          : kind === "watcher"
            ? p.watchers
            : null;
    if (dir && id && /^[\w.-]+$/.test(id)) removeQuiet(join(dir, `${id}.json`));
  }
  let ledgerVersion = Number(readOrNull(p.version)?.trim());
  const leases = readRecords(p.leases);
  // A ticket whose lease exists was admitted by a transaction that was
  // killed before it could remove the ticket. Left alone it would sit at the
  // head of the queue forever (its waiter lives on, holding the lease or
  // queueing again under a new ticket), so it goes now.
  const leaseIds = new Set(leases.map((l) => l.id));
  const tickets = readRecords(p.queue)
    .filter((t) => {
      if (!leaseIds.has(t.id)) return true;
      removeQuiet(join(p.queue, `${t.id}.json`));
      return false;
    })
    .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  if (
    !Number.isFinite(ledgerVersion) ||
    (ledgerVersion < PROTOCOL_VERSION && leases.length === 0)
  ) {
    // First use, or every older client has drained: this protocol owns the ledger.
    writeAtomic(p.version, `${PROTOCOL_VERSION}\n`);
    ledgerVersion = PROTOCOL_VERSION;
  }
  const versionOk = ledgerVersion === PROTOCOL_VERSION;

  let ticket = /** @type {Rec | undefined} */ (undefined);
  if (op === "enqueue") {
    // Idempotent by the caller's nonce: a transaction killed after it wrote
    // the ticket (or the lease) is retried, and must find what it wrote
    // instead of queueing a second ticket behind an orphaned first one.
    const nonce = String(req.ticket?.nonce ?? "");
    const leased = nonce ? leases.find((l) => l.nonce === nonce) : undefined;
    if (leased) {
      process.stdout.write(
        JSON.stringify({
          admitted: true,
          units: leased.units,
          id: leased.id,
          over: !!leased.over,
        }),
      );
      return;
    }
    ticket = nonce ? tickets.find((t) => t.nonce === nonce) : undefined;
  }
  if (op === "enqueue" && !ticket) {
    const seq = (Number(readOrNull(p.seq)?.trim()) || 0) + 1;
    writeAtomic(p.seq, String(seq));
    /** @type {Rec} */
    const fresh = {
      ...req.ticket,
      seq,
      id: `${String(seq).padStart(12, "0")}-${req.ticket.pid}`,
    };
    writeAtomic(join(p.queue, `${fresh.id}.json`), fresh);
    tickets.push(fresh);
    ticket = fresh;
  } else if (op === "enqueue") {
    // found by nonce above
  } else if (op === "admit") {
    ticket = tickets.find((t) => t.id === req.id);
    const existing = leases.find((l) => l.id === req.id);
    if (existing) {
      // A previous admit committed the lease and was killed before it could
      // answer: finish it, never admit twice.
      removeQuiet(join(p.queue, `${req.id}.json`));
      process.stdout.write(
        JSON.stringify({
          admitted: true,
          units: existing.units,
          id: existing.id,
          over: !!existing.over,
        }),
      );
      return;
    }
    if (!ticket) {
      process.stdout.write(JSON.stringify({ admitted: false, lost: true }));
      return;
    }
  } else {
    throw new Error(`unknown txn op ${op}`);
  }

  if (!ticket) throw new Error("unreachable: no ticket");
  const theTicket = ticket;
  const used = leases.reduce((sum, l) => sum + (l.units ?? 0), 0);
  // A stopped waiter (Ctrl-Z) cannot take its turn: the caller's view names
  // it, and it is passed over without losing its place.
  const stopped = new Set(
    /** @type {string[]} */ (Array.isArray(req.stopped) ? req.stopped : []),
  );
  const position = queueOrder(tickets, stopped, theTicket.id).findIndex(
    (t) => t.id === theTicket.id,
  );
  const decision = decideAdmission({
    cls: ticket.cls,
    budget: Number(req.budget),
    used,
    liveLeases: leases.length,
    isHead: position === 0,
    pressure: !!req.pressure,
    now: !!req.now,
    versionOk,
  });
  if (decision.admit) {
    /** @type {Rec} */
    const lease = {
      v: PROTOCOL_VERSION,
      id: ticket.id,
      cls: ticket.cls,
      units: decision.units,
      pid: ticket.hold ? ticket.hold.pid : ticket.pid,
      lstart: ticket.hold ? ticket.hold.lstart : ticket.lstart,
      cwd: ticket.cwd,
      cmd: ticket.cmd,
      nonce: ticket.nonce,
      since: Date.now(),
      over: decision.over,
    };
    writeAtomic(join(p.leases, `${lease.id}.json`), lease);
    if (testHook) testAfterLeaseWrite(testHook);
    removeQuiet(join(p.queue, `${ticket.id}.json`));
    process.stdout.write(
      JSON.stringify({
        admitted: true,
        units: decision.units,
        id: lease.id,
        over: decision.over,
        used: used + decision.units,
      }),
    );
    return;
  }
  process.stdout.write(
    JSON.stringify({
      admitted: false,
      id: ticket.id,
      reason: decision.reason,
      position: position + 1,
      queued: tickets.length,
      used,
      ledgerVersion,
    }),
  );
}

/**
 * Acceptance-test instrumentation (scripts/slot-acceptance.mjs). A marker
 * file proves that no two transactions are ever inside at once; a short
 * pause gives the harness a window to `kill -9` the holder.
 *
 * @param {string} hookDir
 */
function testInsideCriticalSection(hookDir) {
  const marker = join(hookDir, "inside");
  try {
    const holder = Number(readFileSync(marker, "utf8"));
    let alive = false;
    try {
      process.kill(holder, 0);
      alive = true;
    } catch {
      alive = false;
    }
    if (alive)
      appendFileSync(
        join(hookDir, "violations"),
        `${process.pid} entered while ${holder} was inside\n`,
      );
  } catch {
    // no marker: nobody inside
  }
  writeFileSync(marker, String(process.pid));
  writeFileSync(join(hookDir, "txn.pid"), String(process.pid));
  process.on("exit", () => removeQuiet(marker));
  sleepSync(Number(process.env["SLOT_TEST_TXN_PAUSE_MS"] ?? 3));
}

/** @param {string} hookDir */
function testAfterLeaseWrite(hookDir) {
  sleepSync(Number(process.env["SLOT_TEST_TXN_PAUSE_MS"] ?? 3));
  void hookDir;
}

/**
 * @param {HistoryEntry} entry
 */
function recordHistory(entry) {
  try {
    const p = ensureDirs();
    appendFileSync(p.history, `${JSON.stringify(entry)}\n`);
    // Keep the file bounded: past 5 MB, keep the newest half.
    const size = statSync(p.history).size;
    if (size > 5 * 1024 * 1024) {
      const lines = readFileSync(p.history, "utf8").split("\n").filter(Boolean);
      writeAtomic(
        p.history,
        `${lines.slice(Math.floor(lines.length / 2)).join("\n")}\n`,
      );
    }
  } catch {
    // History is a report, never a reason to fail a job.
  }
}

/** @returns {HistoryEntry[]} */
function readHistory() {
  try {
    return readFileSync(paths().history, "utf8")
      .split("\n")
      .filter(Boolean)
      .flatMap((l) => {
        try {
          return [JSON.parse(l)];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Acquire and release
// ---------------------------------------------------------------------------

/**
 * @typedef {{ units: number, cls: string, id: string, source: "leased" | "inherited" | "ci" | "off" | "budget-off" | "unavailable" | "watch" | "now" | "error", waitMs: number, over?: boolean }} Grant
 * @typedef {{ cls: string, holdPid?: number, noWait?: boolean, maxWaitMs?: number, now?: boolean, cmd?: string, env?: Record<string, string | undefined>, log?: (line: string) => void }} AcquireOptions
 */

class QueueGiveUp extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = "QueueGiveUp";
  }
}

/** The most one round of the queue counts as waiting; a longer one was not a wait. */
const LONGEST_ROUND_MS = 60_000;

/**
 * How long a job has waited, without the time the machine slept. The wall
 * clock runs on through a sleep: a job that had queued for minutes when the
 * lid closed gave up at the wake, "after 10 h 48 min", before it looked at the
 * queue again. Read once per round of the queue (about a second); a round
 * that took longer than a minute was a sleep, or this process was stopped,
 * and counts as a minute, so a wait still ends.
 *
 * @param {() => number} [now] the wall clock
 * @returns {() => number} milliseconds waited so far
 */
export function waitClock(now = Date.now) {
  let last = now();
  let waited = 0;
  return () => {
    const at = now();
    waited += Math.min(Math.max(at - last, 0), LONGEST_ROUND_MS);
    last = at;
    return waited;
  };
}

/**
 * The queue wait limit when no --max-wait was given: SLOT_MAX_WAIT, else
 * 8 min without a TTY (an agent's foreground Bash call is cut at 10 min) and
 * 60 min in a terminal. An agent's background task has no TTY either, so it
 * sets SLOT_MAX_WAIT to wait longer. A malformed value is an error, never a
 * silent fallback to 8 min.
 *
 * @param {Record<string, string | undefined>} env
 * @param {boolean} isTTY
 * @returns {number} milliseconds
 */
export function defaultMaxWait(env, isTTY) {
  const raw = env["SLOT_MAX_WAIT"];
  if (raw) {
    try {
      return parseDuration(raw);
    } catch {
      throw new Error(
        `slot: SLOT_MAX_WAIT="${raw}" is not a duration (for example 2h, 90m or 600)`,
      );
    }
  }
  return isTTY ? 60 * 60_000 : 8 * 60_000;
}

/**
 * Queue for a lease and wait until admitted. Never returns a lease the
 * budget does not allow (except `now`); throws QueueGiveUp on --no-wait or
 * --max-wait.
 *
 * @param {AcquireOptions} opts
 * @returns {Promise<Grant>}
 */
export async function acquire(opts) {
  const env = opts.env ?? process.env;
  const cls = opts.cls;
  const spec = classSpec(cls);
  const log = opts.log ?? ((line) => process.stderr.write(`${line}\n`));

  if (isCI(env))
    return { units: spec.max || 1, cls, id: "ci", source: "ci", waitMs: 0 };
  const inherited = parseGrant(env["SLOT_GRANT"]);
  if (inherited)
    return {
      units: inherited.units,
      cls,
      id: inherited.id,
      source: "inherited",
      waitMs: 0,
    };
  if (!spec.lease)
    return { units: 1, cls, id: "watch", source: "watch", waitMs: 0 };
  if (env["SLOT"] === "off") {
    recordHistory({
      ts: Date.now(),
      cls,
      outcome: "off",
      cwd: process.cwd(),
      cmd: opts.cmd,
    });
    return { units: spec.max, cls, id: "off", source: "off", waitMs: 0 };
  }
  if (!lockTool()) {
    log(
      "slot: neither lockf nor flock is installed, so this runs without the CPU budget.",
    );
    return {
      units: spec.max,
      cls,
      id: "unavailable",
      source: "unavailable",
      waitMs: 0,
    };
  }

  const waitedMs = waitClock();
  const me = { pid: process.pid, lstart: lstartOf(process.pid) };
  /** @type {ProcRef | undefined} */
  let hold;
  if (opts.holdPid && opts.holdPid !== process.pid) {
    hold = { pid: opts.holdPid, lstart: lstartOf(opts.holdPid) };
    // An empty start time means `ps` could not tell, not that the pid is
    // gone: only a pid that `kill(pid, 0)` cannot find is not running. The
    // lease is then written with an unknown start time (isLive goes by the
    // pid), because refusing it would send the guard on unleased.
    if (!hold.lstart && !pidExists(opts.holdPid))
      throw new Error(`slot: --hold-pid ${opts.holdPid} is not running`);
  }
  const maxWaitMs =
    opts.maxWaitMs ?? defaultMaxWait(env, !!process.stderr.isTTY);
  const pollMs = Number(env["SLOT_POLL_MS"]) || 1000;

  const nonce = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  /** @type {string | null} */
  let ticketId = null;
  let lastLog = 0;
  let firstWaitLogged = false;
  /** @type {Set<string>} */
  const warned = new Set();
  const cancel = () => {
    if (ticketId) removeQuiet(join(paths().queue, `${ticketId}.json`));
    ticketId = null;
  };
  const onSignal = (/** @type {NodeJS.Signals} */ sig) => {
    cancel();
    process.exit(sig === "SIGINT" ? 130 : sig === "SIGHUP" ? 129 : 143);
  };
  for (const sig of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"]))
    process.on(sig, onSignal);

  try {
    for (;;) {
      const resolved = currentBudget(env);
      for (const w of resolved.warnings) {
        if (!warned.has(w)) log(`slot: ${w}`);
        warned.add(w);
      }
      if (resolved.budget.kind === "off") {
        cancel();
        recordHistory({
          ts: Date.now(),
          cls,
          outcome: "budget-off",
          cwd: process.cwd(),
          cmd: opts.cmd,
          waitMs: waitedMs(),
        });
        return {
          units: spec.max,
          cls,
          id: "budget-off",
          source: "budget-off",
          waitMs: waitedMs(),
        };
      }
      if (resolved.budget.kind !== "units") throw new Error("unreachable");
      const budget = resolved.budget.units;
      const snap = snapshot();
      const pressure = memoryPressure(env);
      const payload = {
        budget,
        pressure: pressure.pressure,
        now: !!opts.now,
        dead: snap.dead,
        stopped: [...snap.stopped],
      };

      /** @type {any} */
      let answer;
      if (!ticketId) {
        answer = txn("enqueue", {
          ...payload,
          ticket: {
            v: PROTOCOL_VERSION,
            cls,
            pid: me.pid,
            lstart: me.lstart,
            hold,
            cwd: process.cwd(),
            cmd: opts.cmd,
            since: Date.now(),
            nonce,
          },
        });
        ticketId = answer.id;
      } else {
        // Lockless pre-check: only the head, or a waiter whose view has dead
        // records to reap, pays for a locked transaction.
        const order = queueOrder(
          snap.liveTickets,
          snap.stopped,
          ticketId ?? undefined,
        );
        const head = order[0];
        const used = snap.liveLeases.reduce((s, l) => s + (l.units ?? 0), 0);
        const need = Math.max(1, Math.min(spec.min, budget));
        const worth =
          opts.now ||
          snap.dead.length > 0 ||
          (head?.id === ticketId && used + need <= budget) ||
          !snap.liveTickets.some((t) => t.id === ticketId);
        answer = worth
          ? txn("admit", { ...payload, id: ticketId })
          : {
              admitted: false,
              reason:
                head?.id === ticketId
                  ? used + need > budget
                    ? "budget"
                    : "pressure"
                  : "queue",
              position: order.findIndex((t) => t.id === ticketId) + 1,
              queued: snap.liveTickets.length,
              used,
              ledgerVersion: snap.ledgerVersion,
            };
      }

      if (answer.admitted) {
        ticketId = null;
        const waitMs = waitedMs();
        if (firstWaitLogged)
          log(
            `slot: ${cls} admitted after ${formatDuration(waitMs)} with ${answer.units} unit${answer.units === 1 ? "" : "s"}.`,
          );
        if (answer.over) log(`slot: ${cls} started over budget (--now).`);
        return {
          units: answer.units,
          cls,
          id: answer.id,
          source: opts.now ? "now" : "leased",
          waitMs,
          over: !!answer.over,
        };
      }
      if (answer.lost) {
        // Our ticket was reaped (we looked dead, e.g. a stopped clock): requeue.
        ticketId = null;
        continue;
      }

      const waited = waitedMs();
      const versionNote =
        answer.reason !== "version"
          ? ""
          : answer.ledgerVersion > PROTOCOL_VERSION
            ? `the ledger speaks slot protocol ${answer.ledgerVersion}, this checkout speaks ${PROTOCOL_VERSION}: rebase onto main`
            : `jobs of the older slot protocol ${answer.ledgerVersion} still run; this checkout (protocol ${PROTOCOL_VERSION}) starts once they finish`;
      if (opts.noWait) {
        throw new QueueGiveUp(
          `slot: ${cls} cannot start now (${versionNote || describeWait(answer, budget, snap)}); --no-wait, so nothing ran.`,
        );
      }
      if (waited > maxWaitMs) {
        throw new QueueGiveUp(
          `slot: ${cls} gave up after ${formatDuration(waited)} in the queue (${versionNote || describeWait(answer, budget, snap)}). Nothing ran. ` +
            "Agents: rerun it as `SLOT_MAX_WAIT=2h <command>` with run_in_background (a background task has no TTY either, so without SLOT_MAX_WAIT it gives up after 8 min again). " +
            "In a terminal: the same SLOT_MAX_WAIT=2h, or `pnpm slot status` to see who runs.",
        );
      }
      if (!firstWaitLogged || Date.now() - lastLog >= 30_000) {
        log(
          `slot: ${firstWaitLogged ? "still " : ""}waiting: ${versionNote || describeWait(answer, budget, snap)}.`,
        );
        firstWaitLogged = true;
        lastLog = Date.now();
      }
      if (hold && !procInfoCached([hold]).has(hold.pid)) {
        cancel();
        throw new QueueGiveUp(
          `slot: the process this lease was for (pid ${hold.pid}) is gone.`,
        );
      }
      await sleep(pollMs * (0.75 + Math.random() * 0.5));
    }
  } finally {
    cancel();
    for (const sig of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"]))
      process.off(sig, onSignal);
  }
}

/**
 * One line: position, what runs, estimated wait.
 *
 * @param {any} answer
 * @param {number} budget
 * @param {ReturnType<typeof snapshot>} snap
 */
function describeWait(answer, budget, snap) {
  const now = Date.now();
  const holders = snap.liveLeases
    .map(
      (l) =>
        `${l.cls} ×${l.units} in ${placeLabel(l.cwd)} (${formatDuration(now - l.since)})`,
    )
    .join(", ");
  const why =
    answer.reason === "pressure"
      ? "memory pressure is high"
      : answer.reason === "queue"
        ? `position ${answer.position} of ${answer.queued}`
        : `${answer.used}/${budget} units in use`;
  const est = estimateWait(snap);
  return `${why}; running: ${holders || "nothing"}${est ? `; est. wait ~${est}` : ""}`;
}

/**
 * From history: the time until the earliest-expected holder finishes.
 *
 * @param {ReturnType<typeof snapshot>} snap
 */
function estimateWait(snap) {
  const stats = summarizeHistory(readHistory().slice(-2000));
  const now = Date.now();
  const remaining = snap.liveLeases
    .map((l) => {
      const p50 = stats[l.cls]?.wallP50;
      return p50 && Number.isFinite(p50)
        ? Math.max(0, p50 - (now - l.since))
        : NaN;
    })
    .filter((n) => Number.isFinite(n));
  if (remaining.length === 0) return "";
  return formatDuration(Math.min(...remaining));
}

/**
 * Drop a lease. Lockless on purpose: unlinking our own file is atomic, and a
 * concurrent admission sees the units either still taken or already free.
 *
 * @param {string} id
 */
export function release(id) {
  if (!/^[\w.-]+$/.test(id)) return;
  removeQuiet(join(paths().leases, `${id}.json`));
}

/**
 * For throwaway Playwright drivers (review drivers, benchmarks):
 *
 *   import { withSlot } from "<repo>/scripts/slot.mjs";
 *   await withSlot("driver", async () => { const browser = await chromium.launch(); ... });
 *
 * Takes one `driver` unit for the life of the callback; launch the browser
 * once inside it and loop.
 *
 * @template T
 * @param {string} cls
 * @param {(grant: Grant) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withSlot(cls, fn) {
  const grant = await acquire({
    cls,
    holdPid: process.pid,
    cmd: process.argv.slice(1).join(" ").slice(0, 200),
  });
  const prev = process.env["SLOT_GRANT"];
  if (grant.source === "leased" || grant.source === "now") {
    process.env["SLOT_GRANT"] = formatGrant(String(grant.units), cls, grant.id);
  }
  try {
    return await fn(grant);
  } finally {
    if (grant.source === "leased" || grant.source === "now") release(grant.id);
    if (prev === undefined) delete process.env["SLOT_GRANT"];
    else process.env["SLOT_GRANT"] = prev;
  }
}

// ---------------------------------------------------------------------------
// run: the wrapper behind the package scripts
// ---------------------------------------------------------------------------

/**
 * @param {string[]} argv
 */
function parseRunArgs(argv) {
  /** @type {{ cls: string, noWait: boolean, maxWaitMs?: number, now: boolean, qos?: string, holdPid?: number, sh?: string, cmd: string[], id?: string, pid?: number, short: boolean, json: boolean, since?: number }} */
  const o = {
    cls: "",
    noWait: false,
    now: false,
    cmd: [],
    short: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = /** @type {string} */ (argv[i]);
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === "--") {
      o.cmd = argv.slice(i + 1);
      break;
    } else if (a === "--class") o.cls = next();
    else if (a === "--no-wait") o.noWait = true;
    else if (a === "--max-wait") o.maxWaitMs = parseDuration(next());
    else if (a === "--now") o.now = true;
    else if (a === "--qos") o.qos = next();
    else if (a === "--hold-pid") o.holdPid = Number(next());
    else if (a === "--id") o.id = next();
    else if (a === "--pid") o.pid = Number(next());
    else if (a === "--short") o.short = true;
    else if (a === "--json") o.json = true;
    else if (a === "--since") o.since = parseDuration(next());
    else if (a === "--sh") {
      o.sh = next();
      o.cmd = argv.slice(i + 1);
      break;
    } else throw new Error(`unknown option ${a}`);
  }
  return o;
}

/**
 * Build the child command: the script or command, under `/usr/bin/time -l`
 * (macOS) so history gets real CPU seconds and peak RSS, under
 * `taskpolicy -c utility` for patient classes.
 *
 * @param {{ sh?: string, cmd: string[] }} o
 * @param {string} qos
 * @param {string | null} timeFile
 */
function childCommand(o, qos, timeFile) {
  /** @type {string[]} */
  let cmd =
    o.sh !== undefined
      ? ["sh", "-c", `${o.sh} "$@"`, "sh", ...o.cmd]
      : [...o.cmd];
  if (cmd.length === 0)
    throw new Error("slot run: nothing to run (use -- cmd or --sh 'script')");
  if (timeFile) cmd = ["/usr/bin/time", "-l", "-o", timeFile, ...cmd];
  if (
    qos === "utility" &&
    process.platform === "darwin" &&
    existsSync("/usr/sbin/taskpolicy")
  ) {
    cmd = ["/usr/sbin/taskpolicy", "-c", "utility", ...cmd];
  }
  return cmd;
}

/**
 * Spawn and wait. The child stays in the caller's process group, so Ctrl-C,
 * Ctrl-Z and an agent's tool timeout reach the whole job as they did before
 * the wrapper existed. A kill -9'd wrapper leaves the child running, and the
 * lease stays live through the child's pid (`attach`), so the units stay
 * accounted for until the job really ends.
 *
 * @param {string[]} cmd
 * @param {Record<string, string | undefined>} env
 * @param {(child: import("node:child_process").ChildProcess) => void} [onSpawn]
 * @returns {Promise<number>}
 */
function runChild(cmd, env, onSpawn) {
  return new Promise((resolvePromise) => {
    const [file, ...args] = cmd;
    const child = spawn(/** @type {string} */ (file), args, {
      stdio: "inherit",
      env,
    });
    // SIGINT from a terminal reaches the child directly (same group); a
    // SIGTERM or SIGHUP sent to the wrapper alone is passed on.
    const forward = (/** @type {NodeJS.Signals} */ sig) => {
      try {
        child.kill(sig);
        // The real job sits under taskpolicy/time: reach it too.
        const kids =
          spawnSync("pgrep", ["-P", String(child.pid)], { encoding: "utf8" })
            .stdout ?? "";
        for (const k of kids.split("\n").filter(Boolean)) {
          try {
            process.kill(Number(k), sig);
          } catch {
            // gone
          }
        }
      } catch {
        // gone
      }
    };
    const ignoreInt = () => {};
    process.on("SIGINT", ignoreInt);
    process.on("SIGTERM", forward);
    process.on("SIGHUP", forward);
    child.on("error", (err) => {
      process.stderr.write(`slot: cannot start ${file}: ${err.message}\n`);
      resolvePromise(127);
    });
    child.on("spawn", () => onSpawn?.(child));
    child.on("exit", (code, signal) => {
      process.off("SIGINT", ignoreInt);
      process.off("SIGTERM", forward);
      process.off("SIGHUP", forward);
      if (signal) {
        /** @type {Record<string, number>} */
        const nums = {
          SIGHUP: 1,
          SIGINT: 2,
          SIGQUIT: 3,
          SIGKILL: 9,
          SIGTERM: 15,
        };
        resolvePromise(128 + (nums[signal] ?? 1));
      } else resolvePromise(code ?? 1);
    });
  });
}

/**
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
async function cmdRun(argv) {
  const o = parseRunArgs(argv);
  const spec = classSpec(o.cls);
  const env = process.env;
  const cmdText = (o.sh ?? o.cmd.join(" ")).slice(0, 200);

  if (isCI(env)) return runChild(childCommand(o, "default", null), env);

  // Usage errors fail before anything runs: a malformed SLOT_MAX_WAIT is a
  // typo to fix, not a reason to run unleased.
  const maxWaitMs = o.maxWaitMs ?? defaultMaxWait(env, !!process.stderr.isTTY);
  // `pnpm test:e2e --ui`, `run-kit-tests.sh --ui`: a session, not a job.
  const watch = spec.lease && wrappedMode(o, !!process.stdin.isTTY) === "watch";
  const cls = watch ? "watch" : o.cls;
  const runSpec = watch ? classSpec("watch") : spec;

  /** @type {Grant} */
  let grant;
  try {
    grant = await acquire({
      cls,
      noWait: o.noWait,
      maxWaitMs,
      now: o.now,
      cmd: cmdText,
      env,
    });
  } catch (err) {
    if (err instanceof QueueGiveUp) {
      process.stderr.write(`${err.message}\n`);
      recordHistory({
        ts: Date.now(),
        cls: o.cls,
        outcome: "gave-up",
        cwd: process.cwd(),
        cmd: cmdText,
        code: EX_TEMPFAIL,
      });
      return EX_TEMPFAIL;
    }
    // The limiter failed, not the job: the same policy as the config guard.
    // Say so loudly and run small, so a limiter bug never stops a build.
    process.stderr.write(
      `slot: the limiter failed (${err instanceof Error ? err.message : String(err)}); running with one unit and no lease.\n`,
    );
    grant = { units: 1, cls, id: "error", source: "error", waitMs: 0 };
  }
  if (watch && grant.source === "watch")
    process.stderr.write(
      `slot: ${o.cls} in watch or UI mode holds no units and runs one worker.\n`,
    );

  const leased = grant.source === "leased" || grant.source === "now";
  const childEnv = {
    ...env,
    ...derivedEnv(o.cls, grant.units, env),
    SLOT_GRANT: formatGrant(String(grant.units), cls, grant.id),
  };
  const qos = env["SLOT_QOS"] === "default" ? "default" : (o.qos ?? spec.qos);
  const measure =
    process.platform === "darwin" &&
    existsSync("/usr/bin/time") &&
    grant.source !== "inherited";
  const timeFile = measure
    ? join(tmpdir(), `slot-time-${process.pid}-${Date.now()}.txt`)
    : null;
  const started = Date.now();

  if (!runSpec.lease) registerWatcher(cls, process.pid);

  const code = await runChild(
    childCommand(o, qos, timeFile),
    childEnv,
    (child) => {
      if (leased && child.pid) attachChild(grant.id, child.pid);
    },
  );

  if (leased) release(grant.id);
  if (!runSpec.lease)
    removeQuiet(join(paths().watchers, `${process.pid}.json`));
  if (grant.source !== "inherited") {
    let usage = null;
    if (timeFile) {
      try {
        usage = parseTimeL(readFileSync(timeFile, "utf8"));
      } catch {
        usage = null;
      }
      removeQuiet(timeFile);
    }
    recordHistory({
      ts: Date.now(),
      cls: o.cls,
      outcome:
        grant.source === "leased"
          ? code === 0
            ? "ok"
            : "failed"
          : grant.source,
      units: grant.units,
      waitMs: grant.waitMs,
      wallMs: Date.now() - started,
      cpuS: usage?.cpuS,
      maxRssMb: usage?.maxRssMb,
      cwd: process.cwd(),
      cmd: cmdText,
      code,
    });
  }
  return code;
}

/**
 * Record the job's own pid in its lease, so the lease outlives a kill -9'd
 * wrapper while the job still runs. Only the wrapper writes its lease, so
 * this needs no lock.
 *
 * @param {string} id
 * @param {number} childPid
 */
function attachChild(id, childPid) {
  const file = join(paths().leases, `${id}.json`);
  try {
    const lease = JSON.parse(readFileSync(file, "utf8"));
    lease.child = { pid: childPid, lstart: lstartOf(childPid) };
    writeAtomic(file, lease);
  } catch {
    // released or reaped meanwhile
  }
}

/**
 * @param {string} cls
 * @param {number} pid
 */
function registerWatcher(cls, pid) {
  try {
    const p = ensureDirs();
    writeAtomic(join(p.watchers, `${pid}.json`), {
      v: PROTOCOL_VERSION,
      id: String(pid),
      cls,
      pid,
      lstart: lstartOf(pid),
      cwd: process.cwd(),
      since: Date.now(),
      cmd: process.argv.slice(2).join(" ").slice(0, 200),
    });
  } catch {
    // listing only
  }
}

// ---------------------------------------------------------------------------
// Reporting commands
// ---------------------------------------------------------------------------

/** @param {string[]} argv */
async function cmdStatus(argv) {
  const o = parseRunArgs(argv);
  const env = process.env;
  const resolved = currentBudget(env);
  const snap = snapshot(true);
  const used = snap.liveLeases.reduce((s, l) => s + (l.units ?? 0), 0);
  if (o.short) {
    process.stdout.write(
      `${formatShort({ used, budget: resolved.budget, queued: snap.liveTickets.length })}\n`,
    );
    return 0;
  }
  // Reap what is dead, so `status` is also "one scan".
  if (snap.dead.length && lockTool()) {
    for (const key of snap.dead) {
      const [kind, id] = key.split(":");
      const p = paths();
      const dir =
        kind === "lease" ? p.leases : kind === "ticket" ? p.queue : p.watchers;
      if (id) removeQuiet(join(dir, `${id}.json`));
    }
  }
  const stats = summarizeHistory(readHistory().slice(-5000));
  const mem = memoryPressure(env);
  const util = await utilisation();
  const swap = swapUsage();
  const now = Date.now();
  const leases = snap.liveLeases.map((l) => {
    const age = now - l.since;
    const p90 = stats[l.cls]?.wallP90;
    const stat =
      snap.procs.get(l.pid)?.stat ??
      snap.procs.get(l.child?.pid ?? -1)?.stat ??
      "";
    /** @type {string[]} */
    const warn = [];
    if (stat.includes("T"))
      warn.push("process is stopped (Ctrl-Z?): its units stay taken");
    if (
      p90 &&
      Number.isFinite(p90) &&
      (stats[l.cls]?.jobs ?? 0) >= 5 &&
      age > 3 * p90
    ) {
      warn.push(
        `running ${formatDuration(age)}, over 3x its class's p90 (${formatDuration(p90)})`,
      );
    }
    if (!l.child && l.pid !== undefined && snap.procs.get(l.pid) === undefined)
      warn.push("holder not found");
    const unknownStart = unknownStartPids(l);
    if (unknownStart.length)
      warn.push(
        `${unknownText(unknownStart)}; if that pid now belongs to another process, free the units with \`pnpm slot release --id ${l.id}\``,
      );
    return { ...l, age, warn, unknownStart };
  });
  const queue = snap.liveTickets.map((t) => ({
    ...t,
    stopped: snap.stopped.has(t.id),
    unknownStart: unknownStartPids(t),
  }));
  const watchers = snap.liveWatchers.map((w) => ({
    ...w,
    unknownStart: unknownStartPids(w),
  }));
  if (o.json) {
    process.stdout.write(
      `${JSON.stringify({ budget: resolved.budget, source: resolved.source, used, leases, queue, watchers, memory: mem, utilisation: util, swap, protocol: PROTOCOL_VERSION, ledgerVersion: snap.ledgerVersion }, null, 2)}\n`,
    );
    return 0;
  }
  const b =
    resolved.budget.kind === "units" ? `${resolved.budget.units} units` : "off";
  const src =
    resolved.source === "file"
      ? paths().budgetFile
      : resolved.source === "env"
        ? "TEST_CPU_BUDGET"
        : "default";
  const lines = [
    `slot  budget ${b} (${src})  ·  protocol ${PROTOCOL_VERSION}${snap.ledgerVersion > PROTOCOL_VERSION ? ` (ledger ${snap.ledgerVersion}: rebase onto main)` : snap.ledgerVersion < PROTOCOL_VERSION ? ` (ledger ${snap.ledgerVersion}: older jobs still run)` : ""}`,
  ];
  for (const w of resolved.warnings) lines.push(`  warning: ${w}`);
  lines.push(
    `running  ${used}/${resolved.budget.kind === "units" ? resolved.budget.units : "off"}`,
  );
  for (const l of leases) {
    lines.push(
      `  ${l.cls.padEnd(12)} ×${l.units}  ${placeLabel(l.cwd).padEnd(36)} ${formatDuration(l.age).padStart(8)}  pid ${l.pid}${l.over ? "  (over budget, --now)" : ""}`,
    );
    for (const w of l.warn) lines.push(`      warning: ${w}`);
  }
  lines.push(`queue    ${snap.liveTickets.length}`);
  queue.forEach((t, i) => {
    const s = classSpec(t.cls);
    lines.push(
      `  ${String(i + 1).padStart(2)}. ${t.cls.padEnd(12)} (${s.min}-${s.max})  ${placeLabel(t.cwd).padEnd(30)} waiting ${formatDuration(now - t.since)}  pid ${t.pid}`,
    );
    if (t.stopped)
      lines.push(
        "      warning: waiter is stopped (Ctrl-Z?): passed over until resumed with fg",
      );
    if (t.unknownStart.length)
      lines.push(`      warning: ${unknownText(t.unknownStart)}`);
  });
  if (watchers.length) {
    lines.push("watchers (no lease, one worker)");
    for (const w of watchers) {
      lines.push(
        `  ${w.cls.padEnd(12)} ${placeLabel(w.cwd).padEnd(36)} ${formatDuration(now - w.since).padStart(8)}  pid ${w.pid}`,
      );
      if (w.unknownStart.length)
        lines.push(`      warning: ${unknownText(w.unknownStart)}`);
    }
  }
  const memText = mem.fake
    ? "faked high (SLOT_FAKE_PRESSURE)"
    : Number.isFinite(mem.level)
      ? `level ${mem.level}${mem.pressure ? " (PRESSURE)" : ""}`
      : "n/a";
  lines.push(
    `machine  memory ${memText} · swap ${swap} · cpu ${util} (reported, never a gate)`,
  );
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

/**
 * The status line for a record with an unknown start time.
 *
 * @param {number[]} pids   from unknownStartPids
 */
function unknownText(pids) {
  return `start time unknown (pid ${pids.join(", ")}): ps failed when this was written, so it counts as live while that pid exists`;
}

async function utilisation() {
  const a = cpus();
  await sleep(500);
  const b = cpus();
  let busy = 0;
  let total = 0;
  b.forEach((c, i) => {
    const prev = a[i];
    if (!prev) return;
    const t = (/** @type {typeof c.times} */ x) =>
      x.user + x.nice + x.sys + x.irq + x.idle;
    const dt = t(c.times) - t(prev.times);
    total += dt;
    busy += dt - (c.times.idle - prev.times.idle);
  });
  return total > 0 ? `${Math.round((100 * busy) / total)} %` : "n/a";
}

function swapUsage() {
  if (process.platform !== "darwin") return "n/a";
  const r = spawnSync("sysctl", ["-n", "vm.swapusage"], { encoding: "utf8" });
  const m = /total = ([\d.]+)M\s+used = ([\d.]+)M/.exec(r.stdout ?? "");
  if (!m) return "n/a";
  return `${(Number(m[2]) / 1024).toFixed(1)}/${(Number(m[1]) / 1024).toFixed(1)} GB`;
}

/** @param {string[]} argv */
function cmdBudget(argv) {
  const p = paths();
  const value = argv[0];
  if (value === undefined) {
    const r = currentBudget(process.env);
    const b =
      r.budget.kind === "units"
        ? `${r.budget.units} units (of ${pCores()} performance cores)`
        : "off";
    process.stdout.write(
      `${b} · from ${r.source === "file" ? p.budgetFile : r.source === "env" ? "TEST_CPU_BUDGET" : "the default"}\n`,
    );
    for (const w of r.warnings) process.stdout.write(`warning: ${w}\n`);
    return 0;
  }
  if (value === "default" || value === "reset") {
    rmSync(p.budgetFile, { force: true });
    process.stdout.write(
      `budget file removed: the default ${DEFAULT_BUDGET} units apply\n`,
    );
    return 0;
  }
  const b = parseBudget(value, pCores());
  if (b.kind === "invalid") {
    process.stderr.write(`slot budget: ${b.reason}\n`);
    return 2;
  }
  mkdirSync(dirname(p.budgetFile), { recursive: true });
  writeAtomic(p.budgetFile, `${value.trim()}\n`);
  process.stdout.write(
    `budget set to ${b.kind === "units" ? `${b.units} units` : "off"} in ${p.budgetFile}; queued jobs pick it up within 2 s, running jobs keep their grant\n`,
  );
  if (process.env["TEST_CPU_BUDGET"])
    process.stdout.write(
      "note: TEST_CPU_BUDGET is set in this shell and wins here\n",
    );
  return 0;
}

/** @param {string[]} argv */
function cmdHistory(argv) {
  const o = parseRunArgs(argv);
  const since = Date.now() - (o.since ?? 86_400_000);
  const entries = readHistory().filter((e) => e.ts >= since);
  if (o.json) {
    process.stdout.write(
      `${JSON.stringify({ entries, summary: summarizeHistory(entries) }, null, 2)}\n`,
    );
    return 0;
  }
  const lines = [
    "when      class         outcome     units  wait     wall     cpu-s   rss MB  where",
  ];
  for (const e of entries.slice(-60)) {
    const t = new Date(e.ts).toTimeString().slice(0, 8);
    lines.push(
      `${t}  ${e.cls.padEnd(12)}  ${e.outcome.padEnd(10)}  ${String(e.units ?? "").padStart(5)}  ${(e.waitMs !== undefined ? formatDuration(e.waitMs) : "").padStart(7)}  ${(e.wallMs !== undefined ? formatDuration(e.wallMs) : "").padStart(7)}  ${String(e.cpuS ?? "").padStart(6)}  ${String(e.maxRssMb ?? "").padStart(6)}  ${placeLabel(e.cwd)}`,
    );
  }
  lines.push(
    "",
    "per class    jobs  waited  gave up  wait p50/p90       wall p50/p90",
  );
  for (const [cls, s] of Object.entries(summarizeHistory(entries))) {
    const d = (/** @type {number} */ ms) =>
      Number.isFinite(ms) ? formatDuration(ms) : "-";
    lines.push(
      `${cls.padEnd(12)} ${String(s.jobs).padStart(4)}  ${String(s.waited).padStart(6)}  ${String(s.gaveUp).padStart(7)}  ${`${d(s.waitP50)} / ${d(s.waitP90)}`.padEnd(17)}  ${d(s.wallP50)} / ${d(s.wallP90)}`,
    );
  }
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

/** @param {string[]} argv */
function cmdCalibrate(argv) {
  const o = parseRunArgs(argv);
  const since = Date.now() - (o.since ?? 7 * 86_400_000);
  const summary = summarizeHistory(
    readHistory().filter((e) => e.ts >= since && e.outcome !== "off"),
  );
  const lines = [
    "class         jobs  p90 CPU%  proposed max  today's max   (read-only: edit CLASSES in scripts/slot.mjs)",
  ];
  for (const [cls, spec] of Object.entries(CLASSES)) {
    const s = summary[cls];
    const proposal =
      s && Number.isFinite(s.cpuPctP90)
        ? Math.max(1, Math.round(s.cpuPctP90 / 100))
        : NaN;
    lines.push(
      `${cls.padEnd(12)}  ${String(s?.jobs ?? 0).padStart(4)}  ${(s && Number.isFinite(s.cpuPctP90) ? `${Math.round(s.cpuPctP90)}` : "-").padStart(8)}  ${(Number.isFinite(proposal) ? String(proposal) : "-").padStart(12)}  ${String(spec.max).padStart(11)}`,
    );
  }
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

const SERVER_PATTERNS = [
  /\bnode\b.*\bserver\.js\b/,
  /\bvite(\.js)?\b(?!.*\bbuild\b)/,
  /\bstorybook\b.*\bdev\b/,
  /static-server\.mjs/,
  /http\.server/,
];
const RUNNER_PATTERNS = [
  /\bplaywright\b.*\btest\b/,
  /\bvitest\b/,
  /\bsvelte-check\b/,
  /\bvite(\.js)?\b.*\bbuild\b/,
  /\bstorybook\b.*\bbuild\b/,
];
const SHELL_PATTERN =
  /^(\S*\/)?(ba|z|da|fi)?sh\s|^(\S*\/)?(pnpm|npm|npx)(\.c?js)?\s|\/(pnpm|npm)\/bin\//;
const BROWSER_PATTERN = /chrome-headless-shell|Chromium\.app|--headless/;

function cmdPs() {
  const r = spawnSync("ps", ["-A", "-o", "pid=,ppid=,etime=,rss=,command="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  /** @type {Map<number, { pid: number, ppid: number, etime: string, rssMb: number, command: string }>} */
  const procs = new Map();
  for (const line of (r.stdout ?? "").split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(\d+)\s+(.*)$/.exec(line);
    if (!m) continue;
    procs.set(Number(m[1]), {
      pid: Number(m[1]),
      ppid: Number(m[2]),
      etime: m[3] ?? "",
      rssMb: Math.round(Number(m[4]) / 1024),
      command: m[5] ?? "",
    });
  }
  const snap = snapshot(true);
  /** @type {Set<number>} */
  const roots = new Set();
  for (const l of snap.liveLeases) {
    roots.add(l.pid);
    if (l.child) roots.add(l.child.pid);
  }
  for (const w of snap.liveWatchers) roots.add(w.pid);
  /** @param {number} pid */
  const covered = (pid) => {
    for (
      let cur = procs.get(pid), hops = 0;
      cur && hops < 64;
      cur = procs.get(cur.ppid), hops++
    ) {
      if (roots.has(cur.pid)) return true;
    }
    return false;
  };
  const candidates = [...procs.values()].filter((p) => {
    if (p.pid === process.pid || covered(p.pid)) return false;
    // A shell or a package manager only names the command it runs; the
    // process that does the work is its child, listed on its own.
    if (SHELL_PATTERN.test(p.command) || /\bslot\.mjs\b/.test(p.command))
      return false;
    const isBrowser = BROWSER_PATTERN.test(p.command);
    if (isBrowser)
      return !BROWSER_PATTERN.test(procs.get(p.ppid)?.command ?? "");
    return (
      SERVER_PATTERNS.some((re) => re.test(p.command)) ||
      RUNNER_PATTERNS.some((re) => re.test(p.command))
    );
  });
  if (candidates.length === 0) {
    process.stdout.write(
      "slot ps: nothing in a worktree runs without a lease\n",
    );
    return 0;
  }
  const ids = candidates.map((c) => c.pid).join(",");
  const cwdOut =
    spawnSync("lsof", ["-a", "-p", ids, "-d", "cwd", "-Fpn"], {
      encoding: "utf8",
    }).stdout ?? "";
  /** @type {Map<number, string>} */
  const cwdOf = new Map();
  let cur = 0;
  for (const line of cwdOut.split("\n")) {
    if (line.startsWith("p")) cur = Number(line.slice(1));
    else if (line.startsWith("n")) cwdOf.set(cur, line.slice(1));
  }
  const listenOut =
    spawnSync(
      "lsof",
      ["-a", "-p", ids, "-iTCP", "-sTCP:LISTEN", "-nP", "-Fpn"],
      { encoding: "utf8" },
    ).stdout ?? "";
  /** @type {Map<number, string[]>} */
  const portsOf = new Map();
  for (const line of listenOut.split("\n")) {
    if (line.startsWith("p")) cur = Number(line.slice(1));
    else if (line.startsWith("n")) {
      const port = line.slice(line.lastIndexOf(":") + 1);
      portsOf.set(cur, [...new Set([...(portsOf.get(cur) ?? []), port])]);
    }
  }
  const trees = worktreeRoots();
  /** @param {string | undefined} cwd */
  const inTree = (cwd) =>
    !!cwd && trees.some((t) => cwd === t || cwd.startsWith(`${t}${sep}`));
  const servers = [];
  const runners = [];
  for (const c of candidates) {
    let cwd = cwdOf.get(c.pid);
    // A headless shell's cwd is often its own install dir: judge it by its driver.
    if (!inTree(cwd) && BROWSER_PATTERN.test(c.command)) {
      for (
        let up = procs.get(c.ppid), hops = 0;
        up && hops < 8;
        up = procs.get(up.ppid), hops++
      ) {
        const upCwd =
          spawnSync("lsof", ["-a", "-p", String(up.pid), "-d", "cwd", "-Fn"], {
            encoding: "utf8",
          }).stdout ?? "";
        const n = upCwd.split("\n").find((l) => l.startsWith("n"));
        if (n && inTree(n.slice(1))) {
          cwd = n.slice(1);
          break;
        }
      }
    }
    if (!inTree(cwd)) continue;
    const row = { ...c, cwd, ports: portsOf.get(c.pid) ?? [] };
    if (RUNNER_PATTERNS.some((re) => re.test(c.command))) runners.push(row);
    else servers.push(row);
  }
  const lines = [];
  if (runners.length) {
    lines.push(
      "Heavy runners without a lease (their worktree predates the limiter: rebase onto main):",
    );
    for (const p of runners)
      lines.push(
        `  pid ${String(p.pid).padEnd(6)} ${placeLabel(p.cwd).padEnd(34)} up ${p.etime.padEnd(11)} ${String(p.rssMb).padStart(5)} MB  ${p.command.slice(0, 90)}`,
      );
  }
  if (servers.length) {
    lines.push("Servers and browsers in worktrees that hold no lease:");
    for (const p of servers) {
      const stop = p.ports.length
        ? `lsof -ti tcp:${p.ports[0]} -sTCP:LISTEN | xargs kill`
        : `kill ${p.pid}`;
      lines.push(
        `  pid ${String(p.pid).padEnd(6)} ${placeLabel(p.cwd).padEnd(34)} up ${p.etime.padEnd(11)} ${String(p.rssMb).padStart(5)} MB  ${p.ports.length ? `:${p.ports.join(",:")} ` : ""}${p.command.slice(0, 70)}`,
      );
      lines.push(
        `      stop (only if it is yours or provably orphaned): ${stop}`,
      );
    }
  }
  if (lines.length === 0)
    lines.push("slot ps: nothing in a worktree runs without a lease");
  else
    lines.push(
      "",
      "slot ps never stops anything: stop only what you started (CLAUDE.md).",
    );
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

/** The main checkout and every worktree of this repository. */
function worktreeRoots() {
  const repo = resolve(dirname(SELF), "..");
  const out =
    spawnSync("git", ["-C", repo, "worktree", "list", "--porcelain"], {
      encoding: "utf8",
    }).stdout ?? "";
  const roots = out
    .split("\n")
    .filter((l) => l.startsWith("worktree "))
    .map((l) => l.slice("worktree ".length));
  // The sibling worktrees directory catches lanes git has already forgotten.
  const sibling = join(dirname(roots[0] ?? repo), "worktrees");
  if (existsSync(sibling)) roots.push(sibling);
  return roots;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
export async function main(argv) {
  const [command, ...rest] = argv;
  switch (command) {
    case "run":
      return cmdRun(rest);
    case "acquire": {
      const o = parseRunArgs(rest);
      classSpec(o.cls);
      try {
        const grant = await acquire({
          cls: o.cls,
          holdPid: o.holdPid,
          noWait: o.noWait,
          maxWaitMs: o.maxWaitMs,
          now: o.now,
          cmd: o.cmd.join(" ").slice(0, 200),
        });
        process.stdout.write(`${JSON.stringify(grant)}\n`);
        return 0;
      } catch (err) {
        if (err instanceof QueueGiveUp) {
          process.stderr.write(`${err.message}\n`);
          recordHistory({
            ts: Date.now(),
            cls: o.cls,
            outcome: "gave-up",
            cwd: process.cwd(),
            code: EX_TEMPFAIL,
          });
          return EX_TEMPFAIL;
        }
        throw err;
      }
    }
    case "release": {
      const o = parseRunArgs(rest);
      if (o.id) {
        const file = join(paths().leases, `${o.id}.json`);
        /** @type {Rec | null} */
        let lease = null;
        try {
          lease = JSON.parse(readFileSync(file, "utf8"));
        } catch {
          // already released or reaped
        }
        release(o.id);
        if (lease) {
          recordHistory({
            ts: Date.now(),
            cls: lease.cls,
            outcome: "guard",
            units: lease.units,
            wallMs: Date.now() - lease.since,
            cwd: lease.cwd,
            cmd: lease.cmd,
          });
        }
      }
      return 0;
    }
    case "watch-register": {
      const o = parseRunArgs(rest);
      if (!isCI(process.env) && o.pid) registerWatcher(o.cls || "watch", o.pid);
      return 0;
    }
    case "status":
      return cmdStatus(rest);
    case "budget":
      return cmdBudget(rest);
    case "history":
      return cmdHistory(rest);
    case "calibrate":
      return cmdCalibrate(rest);
    case "ps":
      return cmdPs();
    case "_txn":
      txnMain(rest[0] ?? "");
      return 0;
    case undefined:
    case "help":
    case "--help":
    case "-h": {
      const lines = readFileSync(SELF, "utf8").split("\n");
      const header = lines.slice(1, lines.indexOf(" */") + 1).join("\n");
      process.stdout.write(`${header.replace(/^ \*\/?\s?/gm, "")}\n`);
      return 0;
    }
    default:
      process.stderr.write(
        `slot: unknown command "${command}" (try: pnpm slot help)\n`,
      );
      return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(
        `${err instanceof Error ? err.message : String(err)}\n`,
      );
      process.exitCode = 1;
    },
  );
}
