/**
 * Config-load guard for the machine-wide CPU budget (scripts/slot.mjs).
 *
 * Called at the top of every playwright*.config.ts and vitest*.config.ts:
 *
 *   const grant = ensureSlot("kit");
 *   ... workers: process.env["CI"] ? 2 : grant.units,
 *
 * so that `pnpm exec playwright test`, `npx vitest run` and IDE runners queue
 * for CPU units exactly like the package scripts, which go through
 * `slot run` and hand their grant down in SLOT_GRANT.
 *
 * Order of the checks, cheapest first:
 *   CI                      no limiter at all (GitHub's runners are not shared)
 *   SLOT_GRANT set          a wrapper or a parent process already holds the
 *                           lease: inherit its units, never queue (nesting)
 *   a worker process        Playwright and Vitest re-load the config in every
 *                           worker; they inherit SLOT_GRANT, and without it
 *                           (no limiter upstream) take one unit and no lease
 *   watch / UI mode         no lease (it would pin units for hours), one worker,
 *                           listed by `pnpm slot status`
 *   --list                  collecting tests only: no lease
 *   otherwise               block in `slot acquire` until admitted, then export
 *                           SLOT_GRANT so workers and the webServer inherit it
 *
 * The wait happens here, at config load, so it is before Playwright starts
 * its webServer plugin and its globalTimeout clock, never inside a test.
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  detectMode,
  EX_TEMPFAIL,
  formatGrant,
  parseGrant,
  toolFromArgv,
} from "../../scripts/slot.mjs";

export type SlotSource =
  | "ci"
  | "inherited"
  | "worker"
  | "watch"
  | "list"
  | "leased"
  | "now"
  | "off"
  | "budget-off"
  | "unavailable"
  | "error";

export interface SlotGrant {
  /** Units this run may use: its worker count. */
  units: number;
  source: SlotSource;
}

/** Grants backed by a lease: taken by this guard, or upstream (SLOT_GRANT). */
const LEASED: ReadonlySet<SlotSource> = new Set(["leased", "now", "inherited"]);

/**
 * Vitest's `maxWorkers` for a grant. An explicit VITEST_MAX_WORKERS wins,
 * capped at the grant while a lease holds it: `slot run` caps it before
 * Vitest starts (derivedEnv in scripts/slot.mjs), and this caps a run that
 * took its lease here instead, such as `VITEST_MAX_WORKERS=9 pnpm exec
 * vitest run`. Without a lease (budget off, watch mode, a failed acquire)
 * the explicit value stands. CI keeps it as given, or undefined: the caller
 * picks CI's number (vitest.config.ts: every core of the runner but one).
 * A value that is not a positive integer is ignored, as in derivedEnv.
 */
export function vitestMaxWorkers(
  grant: SlotGrant,
  env: NodeJS.ProcessEnv = process.env,
): number | undefined {
  const raw = env["VITEST_MAX_WORKERS"]?.trim() ?? "";
  const explicit = /^[1-9]\d*$/.test(raw) ? Number(raw) : undefined;
  if (env["CI"]) return explicit;
  if (explicit === undefined) return grant.units;
  return LEASED.has(grant.source) ? Math.min(explicit, grant.units) : explicit;
}

const SLOT_SCRIPT = fileURLToPath(
  new URL("../../scripts/slot.mjs", import.meta.url),
);

export function ensureSlot(cls: string): SlotGrant {
  const env = process.env;
  if (env["CI"]) return { units: 1, source: "ci" };

  const inherited = parseGrant(env["SLOT_GRANT"]);
  if (inherited) return { units: inherited.units, source: "inherited" };

  if (
    env["TEST_WORKER_INDEX"] !== undefined ||
    env["VITEST_POOL_ID"] !== undefined ||
    env["VITEST_WORKER_ID"] !== undefined
  ) {
    return { units: 1, source: "worker" };
  }

  const tool = toolFromArgv(process.argv[1] ?? "");
  const mode = detectMode(tool, process.argv.slice(2), !!process.stdin.isTTY);
  if (mode === "watch") {
    spawnSync(
      process.execPath,
      [
        SLOT_SCRIPT,
        "watch-register",
        "--class",
        "watch",
        "--pid",
        String(process.pid),
      ],
      { stdio: "ignore" },
    );
    env["SLOT_GRANT"] = formatGrant("1", "watch", "watch");
    return { units: 1, source: "watch" };
  }
  if (mode === "list") return { units: 1, source: "list" };

  const r = spawnSync(
    process.execPath,
    [SLOT_SCRIPT, "acquire", "--class", cls, "--hold-pid", String(process.pid)],
    // stderr straight to the terminal: the queue's "waiting" lines.
    { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" },
  );
  if (r.status === EX_TEMPFAIL) {
    // The reason is already on stderr. Nothing ran; exit like the wrapper.
    process.exit(EX_TEMPFAIL);
  }
  // Ctrl-C (or a kill) while queued reached the waiter too: stop here
  // instead of running the suite unleased.
  if (
    r.signal !== null ||
    r.status === 129 ||
    r.status === 130 ||
    r.status === 143
  ) {
    process.exit(r.status ?? 130);
  }
  let grant: { units: number; id: string; source: SlotSource } | null = null;
  try {
    grant = r.status === 0 ? JSON.parse(r.stdout) : null;
  } catch {
    // not JSON: handled below like a failed acquire
  }
  if (!grant) {
    // A limiter bug must not stop the test suite: say so loudly, run small.
    process.stderr.write(
      `slot-guard: could not acquire a ${cls} lease (status ${r.status}); running with one worker and no lease.\n`,
    );
    return { units: 1, source: "error" };
  }
  env["SLOT_GRANT"] = formatGrant(String(grant.units), cls, grant.id);
  if (grant.source === "leased" || grant.source === "now") {
    const id = grant.id;
    process.once("exit", () => {
      spawnSync(process.execPath, [SLOT_SCRIPT, "release", "--id", id], {
        stdio: "ignore",
      });
    });
  }
  return { units: grant.units, source: grant.source };
}
