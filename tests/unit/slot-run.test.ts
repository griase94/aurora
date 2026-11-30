// @vitest-environment node
/**
 * The machine-wide CPU limiter (scripts/slot.mjs) driven through `slot run`
 * with real processes, for the follow-ups of the round-3 review:
 *
 * - a failing `ps` must never make a live lease look dead (an over-grant);
 * - an explicit VITEST_MAX_WORKERS survives the wrapper, capped at the grant;
 * - a cached start time that no longer matches is checked again before a
 *   record is called dead (a reused pid within the cache window).
 *
 * Every test runs in its own throwaway HOME, so the real ledger
 * (~/.cache/<name>-slots) is never touched. The heavier race and
 * kill -9 proofs stay in scripts/slot-acceptance.mjs.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { procCache, procInfoCached } from "../../scripts/slot.mjs";

const SLOT = join(import.meta.dirname, "..", "..", "scripts", "slot.mjs");
const EX_TEMPFAIL = 75;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0).reverse()) fn();
});

function freshHome() {
  const home = mkdtempSync(join(tmpdir(), "slot-run-"));
  cleanups.push(() => rmSync(home, { recursive: true, force: true }));
  return home;
}

/** The environment of a developer shell: no CI, no grant, no overrides. */
function envFor(home: string, extra: Record<string, string> = {}) {
  const env: Record<string, string | undefined> = { ...process.env };
  for (const k of [
    "CI",
    "SLOT_GRANT",
    "SLOT",
    "SLOT_UNITS",
    "TEST_CPU_BUDGET",
    "SLOT_FAKE_PRESSURE",
    "SLOT_NAME",
    "SLOT_MAX_WAIT",
    "VITEST_MAX_WORKERS",
  ]) {
    delete env[k];
  }
  return { ...env, HOME: home, SLOT_POLL_MS: "100", ...extra };
}

function slotSync(argv: string[], env: Record<string, string | undefined>) {
  return spawnSync(process.execPath, [SLOT, ...argv], {
    env,
    encoding: "utf8",
  });
}

function leases(home: string): { id: string; child?: { pid: number } }[] {
  // the one ledger this home holds, whatever its checkout's slot name is
  try {
    const [slots] = readdirSync(join(home, ".cache")).filter((n) =>
      n.endsWith("-slots"),
    );
    if (!slots) return [];
    const dir = join(home, ".cache", slots, "leases");
    return readdirSync(dir)
      .filter((n) => n.endsWith(".json") && !n.startsWith("."))
      .map((n) => JSON.parse(readFileSync(join(dir, n), "utf8")));
  } catch {
    return [];
  }
}

async function waitFor(cond: () => boolean, timeoutMs: number) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (cond()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return cond();
}

/** A directory whose `ps` fails the way a fork failure under load does. */
function failingPsDir(home: string) {
  const dir = join(home, "bin");
  mkdirSync(dir, { recursive: true });
  const ps = join(dir, "ps");
  writeFileSync(
    ps,
    "#!/bin/sh\necho 'ps: fork: Resource temporarily unavailable' >&2\nexit 1\n",
  );
  chmodSync(ps, 0o755);
  return dir;
}

describe("slot run: a failing ps never reaps a live lease (review, minor 1)", () => {
  it("keeps the held unit counted and does not admit a second job", async () => {
    const home = freshHome();
    const env = envFor(home, { TEST_CPU_BUDGET: "1" });
    // A holds the only unit. Its own process group, so cleanup takes the job too.
    const a = spawn(
      process.execPath,
      [SLOT, "run", "--class", "driver", "--", "sleep", "30"],
      { env, stdio: "ignore", detached: true },
    );
    cleanups.push(() => {
      try {
        process.kill(-(a.pid as number), "SIGKILL");
      } catch {
        // already gone
      }
    });
    expect(await waitFor(() => leases(home).some((l) => l.child), 15_000)).toBe(
      true,
    );

    // C sees the ledger through a `ps` that fails. Main reaped A's lease as
    // dead here and admitted C at once: two units in use, budget one.
    const broken = envFor(home, {
      TEST_CPU_BUDGET: "1",
      PATH: `${failingPsDir(home)}${delimiter}${process.env["PATH"] ?? ""}`,
    });
    const c = slotSync(
      ["run", "--no-wait", "--class", "driver", "--", "true"],
      broken,
    );
    expect(c.status, c.stderr).toBe(EX_TEMPFAIL);
    expect(c.stderr).toMatch(/cannot start now/);

    // A's lease is still there, and a healthy `ps` still counts its unit.
    expect(leases(home)).toHaveLength(1);
    const status = JSON.parse(slotSync(["status", "--json"], env).stdout);
    expect(status.leases).toHaveLength(1);
  }, 30_000);
});

describe("slot run: an explicit VITEST_MAX_WORKERS wins, capped at the grant (review, minor 2)", () => {
  const printWorkers = [
    "node",
    "-e",
    "console.log('VMW=' + process.env.VITEST_MAX_WORKERS)",
  ];

  function workersFor(budget: string, explicit?: string) {
    const env = envFor(freshHome(), {
      TEST_CPU_BUDGET: budget,
      ...(explicit === undefined ? {} : { VITEST_MAX_WORKERS: explicit }),
    });
    const r = slotSync(
      ["run", "--class", "vitest-fast", "--", ...printWorkers],
      env,
    );
    expect(r.status, r.stderr).toBe(0);
    return /VMW=(\S+)/.exec(r.stdout)?.[1];
  }

  it("keeps a smaller explicit value (serialising the DB lane)", () => {
    expect(workersFor("6", "1")).toBe("1");
  });

  it("caps a larger explicit value at the grant", () => {
    expect(workersFor("2", "9")).toBe("2");
  });

  it("uses the grant without an explicit value, or with a malformed one", () => {
    expect(workersFor("6")).toBe("4");
    expect(workersFor("6", "0")).toBe("4");
    expect(workersFor("6", "two")).toBe("4");
  });
});

describe("slot: the start-time cache is checked again on a mismatch (review, nit 3)", () => {
  it("refreshes a cached start time that disagrees with the record before a dead verdict", () => {
    const real = procInfoCached([{ pid: process.pid }]).get(process.pid);
    expect(real?.lstart).toBeTruthy();
    // What a reused pid looks like within the cache window: the cache still
    // holds the previous process's start time.
    procCache.set(process.pid, {
      stat: "S",
      lstart: "Thu Jan  1 00:00:00 1970",
      at: Date.now(),
    });
    const seen = procInfoCached([
      { pid: process.pid, lstart: real?.lstart },
    ]).get(process.pid);
    expect(seen?.lstart).toBe(real?.lstart);
  });
});

describe("slot acquire --hold-pid: a failing ps never makes a live pid look gone (review, minor 1)", () => {
  it("takes the lease for a live pid whose start time ps cannot tell", () => {
    const home = freshHome();
    // The config process the guard holds the lease for: alive throughout.
    const held = spawn("sleep", ["30"], { stdio: "ignore" });
    cleanups.push(() => held.kill("SIGKILL"));
    const pid = held.pid as number;

    // Main threw "--hold-pid N is not running" here (exit 1), and the guard
    // then ran its suite with no lease at all: an over-grant.
    const broken = envFor(home, {
      TEST_CPU_BUDGET: "6",
      PATH: `${failingPsDir(home)}${delimiter}${process.env["PATH"] ?? ""}`,
    });
    const r = slotSync(
      ["acquire", "--class", "vitest-fast", "--hold-pid", String(pid)],
      broken,
    );
    expect(r.status, r.stderr).toBe(0);
    const grant = JSON.parse(r.stdout);
    expect(grant.source).toBe("leased");
    // The lease is held by that pid, with the start time left unknown.
    expect(leases(home)).toEqual([
      expect.objectContaining({ id: grant.id, pid, lstart: "" }),
    ]);
  }, 30_000);

  it("still refuses a pid that does not exist", () => {
    const home = freshHome();
    const gone = spawnSync("sh", ["-c", "echo $$"], { encoding: "utf8" });
    const pid = Number(gone.stdout.trim());
    const broken = envFor(home, {
      PATH: `${failingPsDir(home)}${delimiter}${process.env["PATH"] ?? ""}`,
    });
    const r = slotSync(
      ["acquire", "--class", "vitest-fast", "--hold-pid", String(pid)],
      broken,
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`--hold-pid ${pid} is not running`));
    expect(leases(home)).toEqual([]);
  });
});

describe("slot status: a record with an unknown start time is marked (review, nit 3)", () => {
  it("names the pid and how to free the units of such a lease", () => {
    const home = freshHome();
    const held = spawn("sleep", ["30"], { stdio: "ignore" });
    cleanups.push(() => held.kill("SIGKILL"));
    const pid = held.pid as number;
    // A lease written while `ps` failed: its start time is "".
    const broken = envFor(home, {
      PATH: `${failingPsDir(home)}${delimiter}${process.env["PATH"] ?? ""}`,
    });
    const r = slotSync(
      ["acquire", "--class", "vitest-fast", "--hold-pid", String(pid)],
      broken,
    );
    expect(r.status, r.stderr).toBe(0);
    const { id } = JSON.parse(r.stdout);

    // Read back with a healthy `ps`: still live (the pid exists), and marked.
    const env = envFor(home);
    const json = JSON.parse(slotSync(["status", "--json"], env).stdout);
    expect(json.leases).toEqual([
      expect.objectContaining({ id, unknownStart: [pid] }),
    ]);
    const text = slotSync(["status"], env).stdout;
    expect(text).toContain(`start time unknown (pid ${pid})`);
    expect(text).toContain(`pnpm slot release --id ${id}`);
  }, 30_000);
});

describe("slot run: the ledger name is configuration, not a constant", () => {
  /** A bare checkout: only the script, optionally with a package.json beside scripts/. */
  function copyOfScript(packageJson: string | null) {
    // realpath: the script runs its CLI only when argv[1] is its own real path
    // (macOS tmp is /var -> /private/var)
    const tree = realpathSync(mkdtempSync(join(tmpdir(), "slot-tree-")));
    cleanups.push(() => rmSync(tree, { recursive: true, force: true }));
    mkdirSync(join(tree, "scripts"));
    writeFileSync(join(tree, "scripts", "slot.mjs"), readFileSync(SLOT));
    if (packageJson !== null)
      writeFileSync(join(tree, "package.json"), packageJson);
    return join(tree, "scripts", "slot.mjs");
  }

  function ledgerDirs(home: string): string[] {
    try {
      return readdirSync(join(home, ".cache")).filter((n) =>
        n.endsWith("-slots"),
      );
    } catch {
      return [];
    }
  }

  function runTrue(script: string, env: Record<string, string | undefined>) {
    const r = spawnSync(
      process.execPath,
      [script, "run", "--class", "driver", "--", "true"],
      { env, encoding: "utf8" },
    );
    expect(r.status, r.stderr).toBe(0);
  }

  it("a copy with no name configured uses the neutral aurora ledger", () => {
    const home = freshHome();
    runTrue(copyOfScript(null), envFor(home, { TEST_CPU_BUDGET: "2" }));
    expect(ledgerDirs(home)).toEqual(["aurora-slots"]);
  });

  it("a package.json config.slotName names the ledger, and SLOT_NAME beats it", () => {
    const configured = JSON.stringify({ config: { slotName: "shop" } });
    const script = copyOfScript(configured);
    const home = freshHome();
    runTrue(script, envFor(home, { TEST_CPU_BUDGET: "2" }));
    expect(ledgerDirs(home)).toEqual(["shop-slots"]);
    const other = freshHome();
    runTrue(script, envFor(other, { TEST_CPU_BUDGET: "2", SLOT_NAME: "lab" }));
    expect(ledgerDirs(other)).toEqual(["lab-slots"]);
  });

  it("this checkout keeps the ledger its package.json names", () => {
    // the application's name is pinned in slot.app.test.ts
    const configured = (
      JSON.parse(
        readFileSync(join(SLOT, "..", "..", "package.json"), "utf8"),
      ) as {
        config?: { slotName?: string };
      }
    ).config?.slotName;
    const home = freshHome();
    runTrue(SLOT, envFor(home, { TEST_CPU_BUDGET: "2" }));
    expect(ledgerDirs(home)).toEqual([`${configured ?? "aurora"}-slots`]);
  });

  it("two copies of the script with one name share one budget, and a copy with another name does not (the budget is shared across checkouts)", async () => {
    // The behaviour the application depends on: every worktree's copy of the
    // script, all naming one ledger, draws on one budget; a differently named
    // ledger is a different machine-wide limiter. Contention, not just names.
    const named = (name: string) =>
      copyOfScript(JSON.stringify({ config: { slotName: name } }));
    const a = named("shop");
    const b = named("shop");
    const lab = named("lab");
    expect(new Set([a, b, lab]).size).toBe(3);
    const home = freshHome();
    const env = envFor(home, { TEST_CPU_BUDGET: "1" });

    // A, from the first checkout, holds the only unit.
    const holder = spawn(
      process.execPath,
      [a, "run", "--class", "driver", "--", "sleep", "30"],
      { env, stdio: "ignore", detached: true },
    );
    cleanups.push(() => {
      try {
        process.kill(-(holder.pid as number), "SIGKILL");
      } catch {
        // already gone
      }
    });
    expect(await waitFor(() => leases(home).some((l) => l.child), 15_000)).toBe(
      true,
    );

    // B, the second checkout's copy, is refused while A holds it.
    const refused = spawnSync(
      process.execPath,
      [b, "run", "--no-wait", "--class", "driver", "--", "true"],
      { env, encoding: "utf8" },
    );
    expect(refused.status, refused.stderr).toBe(EX_TEMPFAIL);
    expect(refused.stderr).toMatch(/cannot start now/);

    // A copy that names another ledger is admitted at once.
    const other = spawnSync(
      process.execPath,
      [lab, "run", "--no-wait", "--class", "driver", "--", "true"],
      { env, encoding: "utf8" },
    );
    expect(other.status, other.stderr).toBe(0);

    // When A releases, B is admitted.
    process.kill(-(holder.pid as number), "SIGKILL");
    expect(
      await waitFor(
        () =>
          spawnSync(
            process.execPath,
            [b, "run", "--no-wait", "--class", "driver", "--", "true"],
            { env, encoding: "utf8" },
          ).status === 0,
        15_000,
      ),
    ).toBe(true);
  }, 60_000);

  it("a machine-wide name file names the ledger when nothing else does", () => {
    const home = freshHome();
    mkdirSync(join(home, ".config", "slot"), { recursive: true });
    writeFileSync(join(home, ".config", "slot", "name"), "shared\n");
    runTrue(copyOfScript(null), envFor(home, { TEST_CPU_BUDGET: "2" }));
    expect(ledgerDirs(home)).toEqual(["shared-slots"]);
  });
});
