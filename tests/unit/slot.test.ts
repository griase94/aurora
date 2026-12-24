// @vitest-environment node
/**
 * The pure parts of the machine-wide CPU limiter (scripts/slot.mjs): budget
 * parsing, the admission rule, grants, watch detection, liveness, history.
 * The parts that need real processes, the real lock tool and kill -9 are
 * proven by scripts/slot-acceptance.mjs. What ties the limiter to one
 * repository (its configs and package scripts, its slot name) is in
 * slot.app.test.ts.
 */
import { describe, expect, it } from "vitest";
import {
  CLASSES,
  DEFAULT_BUDGET,
  classSpec,
  decideAdmission,
  defaultMaxWait,
  derivedEnv,
  detectMode,
  formatDuration,
  formatGrant,
  formatShort,
  isLive,
  isStopped,
  parseBudget,
  parseDuration,
  parseGrant,
  parsePsLstart,
  parseTimeL,
  percentile,
  placeLabel,
  queueOrder,
  resolveBudget,
  summarizeHistory,
  toolFromArgv,
  unknownStartPids,
  waitClock,
  wrappedMode,
  NEUTRAL_SLOT_NAME,
  resolveSlotName,
  slotPaths,
} from "../../scripts/slot.mjs";

describe("slot: name", () => {
  const pkg = (slotName?: string) =>
    JSON.stringify({ name: "x", config: slotName ? { slotName } : {} });

  it("is the env name, else the package.json name, else the neutral one", () => {
    expect(NEUTRAL_SLOT_NAME).toBe("aurora");
    expect(
      resolveSlotName({ env: { SLOT_NAME: "lab" }, packageJsonText: pkg("a") }),
    ).toEqual({ name: "lab", source: "env" });
    expect(resolveSlotName({ env: {}, packageJsonText: pkg("shop") })).toEqual({
      name: "shop",
      source: "package.json",
    });
    expect(resolveSlotName({ env: {}, packageJsonText: pkg() })).toEqual({
      name: "aurora",
      source: "default",
    });
    expect(resolveSlotName({ env: {}, packageJsonText: null })).toEqual({
      name: "aurora",
      source: "default",
    });
  });

  it("a machine-wide name sits between the package.json name and the neutral one", () => {
    expect(
      resolveSlotName({
        env: {},
        packageJsonText: pkg(),
        machineName: "shared\n",
      }),
    ).toEqual({ name: "shared", source: "machine" });
    expect(
      resolveSlotName({
        env: {},
        packageJsonText: pkg("shop"),
        machineName: "shared",
      }).name,
    ).toBe("shop");
    expect(
      resolveSlotName({
        env: { SLOT_NAME: "lab" },
        packageJsonText: null,
        machineName: "shared",
      }).name,
    ).toBe("lab");
    expect(
      resolveSlotName({ env: {}, packageJsonText: null, machineName: "../x" })
        .source,
    ).toBe("default");
  });

  it("refuses a name that could leave the cache folder, and a broken package.json", () => {
    for (const bad of ["../x", "a/b", " ", "", ".hidden"]) {
      expect(
        resolveSlotName({ env: { SLOT_NAME: bad }, packageJsonText: null })
          .source,
        bad,
      ).toBe("default");
    }
    expect(
      resolveSlotName({ env: {}, packageJsonText: "{ not json" }).name,
    ).toBe("aurora");
  });

  it("maps a name to the ledger and the budget file", () => {
    const p = slotPaths("/h", "shop");
    expect(p.dir).toBe("/h/.cache/shop-slots");
    expect(p.leases).toBe("/h/.cache/shop-slots/leases");
    expect(p.budgetFile).toBe("/h/.config/shop/test-budget");
  });
});

describe("slot: budget", () => {
  it("parses units, a share of the performance cores, and off", () => {
    expect(parseBudget("6", 10)).toEqual({ kind: "units", units: 6 });
    expect(parseBudget(" 8\n", 10)).toEqual({ kind: "units", units: 8 });
    expect(parseBudget("60%", 10)).toEqual({ kind: "units", units: 6 });
    expect(parseBudget("45%", 10)).toEqual({ kind: "units", units: 4 });
    expect(parseBudget("1%", 10)).toEqual({ kind: "units", units: 1 });
    expect(parseBudget("OFF", 10)).toEqual({ kind: "off" });
  });

  it("rejects nonsense instead of guessing", () => {
    for (const bad of ["", "0", "-2", "2.5", "150%", "0%", "six", "6 units"]) {
      expect(parseBudget(bad, 10).kind, bad).toBe("invalid");
    }
  });

  it("resolves env over file over the default, skipping invalid values", () => {
    const env = (v?: string) => ({ TEST_CPU_BUDGET: v });
    expect(
      resolveBudget({ env: env("3"), fileText: "8\n", pCores: 10 }),
    ).toMatchObject({ budget: { units: 3 }, source: "env" });
    expect(
      resolveBudget({ env: env(), fileText: "8\n", pCores: 10 }),
    ).toMatchObject({ budget: { units: 8 }, source: "file" });
    expect(
      resolveBudget({ env: env(""), fileText: null, pCores: 10 }),
    ).toMatchObject({ budget: { units: DEFAULT_BUDGET }, source: "default" });
    const typo = resolveBudget({ env: env("x"), fileText: "off", pCores: 10 });
    expect(typo).toMatchObject({ budget: { kind: "off" }, source: "file" });
    expect(typo.warnings[0]).toMatch(/TEST_CPU_BUDGET ignored/);
  });

  it("defaults to 6 units", () => {
    expect(DEFAULT_BUDGET).toBe(6);
  });
});

describe("slot: classes", () => {
  it("keeps every lease class sane", () => {
    for (const [name, spec] of Object.entries(CLASSES)) {
      if (!spec.lease) continue;
      expect(spec.min, name).toBeGreaterThanOrEqual(1);
      expect(spec.max, name).toBeGreaterThanOrEqual(spec.min);
    }
  });

  it("never reserves units a job cannot use (review M6)", () => {
    // One e2e worker until the parallel slots land; svelte-check is mostly
    // single-threaded; the specimen smoke runs one worker.
    expect(CLASSES.e2e?.max).toBe(1);
    expect(CLASSES.check?.max).toBe(1);
    expect(CLASSES.studio?.max).toBe(1);
  });

  it("gives watch mode no lease (review M4)", () => {
    expect(CLASSES.watch?.lease).toBe(false);
  });

  it("names an unknown class instead of running it unleased", () => {
    expect(() => classSpec("e2e-typo")).toThrow(/unknown class/);
  });
});

describe("slot: admission", () => {
  const base = {
    cls: "kit",
    budget: 6,
    used: 0,
    liveLeases: 0,
    isHead: true,
    pressure: false,
    now: false,
    versionOk: true,
  };

  it("grants elastically up to the class maximum", () => {
    expect(decideAdmission(base)).toEqual({
      admit: true,
      units: 4,
      over: false,
    });
    expect(decideAdmission({ ...base, used: 4, liveLeases: 1 })).toEqual({
      admit: true,
      units: 2,
      over: false,
    });
  });

  it("admits only the head of the queue (no backfill)", () => {
    expect(decideAdmission({ ...base, isHead: false })).toEqual({
      admit: false,
      reason: "queue",
    });
  });

  it("waits until the class minimum is free, and never over-grants", () => {
    expect(
      decideAdmission({ ...base, cls: "build", used: 5, liveLeases: 2 }),
    ).toEqual({ admit: false, reason: "budget" });
    expect(decideAdmission({ ...base, used: 6, liveLeases: 3 })).toEqual({
      admit: false,
      reason: "budget",
    });
    for (let used = 0; used <= 6; used++) {
      for (const cls of Object.keys(CLASSES).filter((c) => CLASSES[c]?.lease)) {
        const d = decideAdmission({ ...base, cls, used, liveLeases: used });
        if (d.admit)
          expect(used + d.units, `${cls} at ${used}`).toBeLessThanOrEqual(6);
      }
    }
  });

  it("clamps the minimum to the budget, so budget 1 still runs a build", () => {
    expect(decideAdmission({ ...base, cls: "build", budget: 1 })).toEqual({
      admit: true,
      units: 1,
      over: false,
    });
  });

  it("lets memory pressure delay, never deadlock", () => {
    expect(
      decideAdmission({ ...base, pressure: true, used: 1, liveLeases: 1 }),
    ).toEqual({
      admit: false,
      reason: "pressure",
    });
    expect(decideAdmission({ ...base, pressure: true })).toMatchObject({
      admit: true,
    });
  });

  it("admits --now at once, over budget, and says so", () => {
    expect(
      decideAdmission({
        ...base,
        now: true,
        isHead: false,
        used: 6,
        liveLeases: 2,
      }),
    ).toEqual({ admit: true, units: 1, over: true });
  });

  it("waits on a ledger of another protocol version", () => {
    expect(decideAdmission({ ...base, versionOk: false })).toEqual({
      admit: false,
      reason: "version",
    });
  });
});

describe("slot: grants", () => {
  it("round-trips SLOT_GRANT", () => {
    const g = formatGrant("3", "kit", "000000000042-81234");
    expect(g).toBe("3:kit:000000000042-81234");
    expect(parseGrant(g)).toEqual({
      units: 3,
      cls: "kit",
      id: "000000000042-81234",
    });
    expect(parseGrant("4:kit:off")).toEqual({
      units: 4,
      cls: "kit",
      id: "off",
    });
  });

  it("ignores a malformed or empty grant (and so queues)", () => {
    for (const bad of [undefined, "", "0:kit:x", "x:kit:y", "3:kit", "3::x"]) {
      expect(parseGrant(bad), String(bad)).toBeNull();
    }
  });

  it("derives bundler threads and Vitest workers from the units", () => {
    expect(derivedEnv("build", 3)).toEqual({
      SLOT_UNITS: "3",
      ROLLDOWN_WORKER_THREADS: "3",
      RAYON_NUM_THREADS: "3",
    });
    expect(derivedEnv("vitest-fast", 2)).toMatchObject({
      VITEST_MAX_WORKERS: "2",
    });
    expect(derivedEnv("e2e", 1)).toEqual({ SLOT_UNITS: "1" });
  });

  it("keeps an explicit cap, at most the grant (review)", () => {
    expect(
      derivedEnv("vitest-db", 4, { VITEST_MAX_WORKERS: "1" }),
    ).toMatchObject({ SLOT_UNITS: "4", VITEST_MAX_WORKERS: "1" });
    expect(
      derivedEnv("vitest-fast", 2, { VITEST_MAX_WORKERS: "9" }),
    ).toMatchObject({ VITEST_MAX_WORKERS: "2" });
    expect(
      derivedEnv("build", 3, {
        ROLLDOWN_WORKER_THREADS: "2",
        RAYON_NUM_THREADS: "1",
      }),
    ).toEqual({
      SLOT_UNITS: "3",
      ROLLDOWN_WORKER_THREADS: "2",
      RAYON_NUM_THREADS: "1",
    });
    for (const bad of ["", "0", "-1", "1.5", "two"]) {
      expect(
        derivedEnv("vitest-fast", 3, { VITEST_MAX_WORKERS: bad }),
        bad,
      ).toMatchObject({ VITEST_MAX_WORKERS: "3" });
    }
  });
});

describe("slot: watch and list detection", () => {
  it("knows the tool from argv[1]", () => {
    expect(toolFromArgv("/w/node_modules/vitest/vitest.mjs")).toBe("vitest");
    expect(toolFromArgv("/w/node_modules/.bin/vitest")).toBe("vitest");
    expect(toolFromArgv("/w/node_modules/@playwright/test/cli.js")).toBe(
      "playwright",
    );
    expect(toolFromArgv("/w/node_modules/playwright/cli.js")).toBe(
      "playwright",
    );
    expect(toolFromArgv("/w/node_modules/.bin/playwright")).toBe("playwright");
    expect(toolFromArgv("/w/scripts/kit-gen.ts")).toBe("other");
  });

  it("treats vitest without `run` in a terminal as watch mode", () => {
    expect(detectMode("vitest", [], true)).toBe("watch");
    expect(
      detectMode("vitest", ["--config", "vitest.fast.config.ts"], true),
    ).toBe("watch");
    expect(detectMode("vitest", [], false)).toBe("run");
    expect(detectMode("vitest", ["run", "--config", "x"], true)).toBe("run");
    expect(detectMode("vitest", ["--run"], true)).toBe("run");
    expect(detectMode("vitest", ["watch"], false)).toBe("watch");
    expect(detectMode("vitest", ["--watch"], false)).toBe("watch");
    expect(detectMode("vitest", ["list", "--changed"], false)).toBe("list");
  });

  it("treats playwright --ui as watch mode and --list as a listing", () => {
    expect(detectMode("playwright", ["test", "--ui"], false)).toBe("watch");
    expect(detectMode("playwright", ["test", "--ui-port=0"], false)).toBe(
      "watch",
    );
    expect(detectMode("playwright", ["test", "--list"], false)).toBe("list");
    expect(detectMode("playwright", ["test", "a.spec.ts"], true)).toBe("run");
  });

  it("sees UI and watch mode through the wrapper, so a session holds no units", () => {
    // pnpm test:e2e --ui, pnpm test:atlas --ui
    expect(wrappedMode({ cmd: ["playwright", "test", "--ui"] }, false)).toBe(
      "watch",
    );
    expect(
      wrappedMode(
        {
          cmd: [
            "playwright",
            "test",
            "--config",
            "apps/docs/playwright.atlas.config.ts",
            "--ui-port=0",
          ],
        },
        false,
      ),
    ).toBe("watch");
    // run-kit-tests.sh re-execs itself through the wrapper with the caller's args.
    expect(
      wrappedMode(
        { cmd: ["bash", "apps/docs/tests/kit/run-kit-tests.sh", "--ui"] },
        false,
      ),
    ).toBe("watch");
    expect(wrappedMode({ sh: "vite build", cmd: ["--watch"] }, false)).toBe(
      "watch",
    );
    // Ordinary runs keep their lease.
    expect(
      wrappedMode({ cmd: ["playwright", "test", "a.spec.ts"] }, true),
    ).toBe("run");
    expect(wrappedMode({ cmd: ["vitest", "run", "x.test.ts"] }, true)).toBe(
      "run",
    );
    expect(wrappedMode({ cmd: ["playwright", "test", "--list"] }, false)).toBe(
      "run",
    );
    expect(
      wrappedMode(
        {
          cmd: ["bash", "apps/docs/tests/kit/run-kit-tests.sh", "-g", "Button"],
        },
        false,
      ),
    ).toBe("run");
    expect(
      wrappedMode({ sh: "svelte-kit sync && svelte-check", cmd: [] }, false),
    ).toBe("run");
  });
});

describe("slot: queue wait limit", () => {
  it("lets SLOT_MAX_WAIT win over the TTY default, so a background run can wait", () => {
    expect(defaultMaxWait({}, false)).toBe(8 * 60_000);
    expect(defaultMaxWait({}, true)).toBe(60 * 60_000);
    expect(defaultMaxWait({ SLOT_MAX_WAIT: "2h" }, false)).toBe(2 * 3_600_000);
    expect(defaultMaxWait({ SLOT_MAX_WAIT: "5m" }, true)).toBe(5 * 60_000);
    expect(defaultMaxWait({ SLOT_MAX_WAIT: "" }, false)).toBe(8 * 60_000);
  });

  it("does not count the time the machine slept", () => {
    let at = 1_000_000;
    const waited = waitClock(() => at);
    // Two minutes of rounds, one a second.
    for (let i = 0; i < 120; i++) {
      at += 1000;
      waited();
    }
    expect(waited()).toBe(120_000);
    // The lid closes for the night: the round that spans it counts a minute.
    at += 11 * 3_600_000;
    expect(waited()).toBe(180_000);
    expect(waited()).toBeLessThan(defaultMaxWait({}, false));
    // A clock set back takes nothing away.
    at -= 5000;
    expect(waited()).toBe(180_000);
    at += 1000;
    expect(waited()).toBe(181_000);
  });

  it("refuses a malformed SLOT_MAX_WAIT instead of falling back to 8 min", () => {
    expect(() => defaultMaxWait({ SLOT_MAX_WAIT: "two hours" }, false)).toThrow(
      /SLOT_MAX_WAIT="two hours" is not a duration/,
    );
  });
});

describe("slot: liveness", () => {
  const procs = parsePsLstart(
    [
      "  101 S    Mon Nov  2 18:10:00 2026",
      "  202 T    Mon Nov  2 18:11:00 2026",
      "  303 R+   Mon Nov  2 18:12:00 2026",
      "garbage",
    ].join("\n"),
  );

  it("parses ps output with the start time normalised", () => {
    expect(procs.get(101)).toEqual({
      stat: "S",
      lstart: "Mon Nov 2 18:10:00 2026",
    });
    expect(procs.get(202)?.stat).toBe("T");
    expect(procs.size).toBe(3);
  });

  it("calls a reused pid dead", () => {
    const rec = {
      id: "a",
      cls: "kit",
      pid: 101,
      lstart: "Mon Nov 2 09:00:00 2026",
      since: 0,
    };
    expect(isLive(rec, "lease", procs)).toBe(false);
    expect(
      isLive({ ...rec, lstart: "Mon Nov 2 18:10:00 2026" }, "lease", procs),
    ).toBe(true);
  });

  it("keeps a lease live through its job when the wrapper was killed", () => {
    const rec = {
      id: "a",
      cls: "kit",
      pid: 999,
      lstart: "x",
      since: 0,
      child: { pid: 303, lstart: "Mon Nov 2 18:12:00 2026" },
    };
    expect(isLive(rec, "lease", procs)).toBe(true);
    expect(
      isLive({ ...rec, child: { pid: 404, lstart: "y" } }, "lease", procs),
    ).toBe(false);
  });

  it("treats an unknown start time as live, never as dead (review)", () => {
    // `ps` failed for pid 606 but kill(pid, 0) found it: procInfo's entry.
    const unknown = new Map([...procs, [606, { stat: "", lstart: "" }]]);
    const rec = {
      id: "a",
      cls: "kit",
      pid: 606,
      lstart: "Mon Nov 2 18:20:00 2026",
      since: 0,
    };
    expect(isLive(rec, "lease", unknown)).toBe(true);
    expect(isLive(rec, "ticket", unknown)).toBe(true);
    // A record written while `ps` failed: identity by pid alone.
    expect(isLive({ ...rec, pid: 101, lstart: "" }, "lease", procs)).toBe(true);
    // A pid that does not exist is dead either way.
    expect(isLive({ ...rec, pid: 707 }, "lease", unknown)).toBe(false);
    expect(isLive({ ...rec, pid: 707, lstart: "" }, "lease", unknown)).toBe(
      false,
    );
  });

  it("names the pids a record holds with an unknown start time (review, nit 3)", () => {
    const at = "Mon Nov 2 18:20:00 2026";
    const rec = { id: "a", cls: "kit", pid: 101, lstart: at, since: 0 };
    expect(unknownStartPids(rec)).toEqual([]);
    expect(unknownStartPids({ ...rec, lstart: "" })).toEqual([101]);
    expect(
      unknownStartPids({ ...rec, child: { pid: 202, lstart: "" } }),
    ).toEqual([202]);
    expect(
      unknownStartPids({
        ...rec,
        lstart: "",
        hold: { pid: 303, lstart: "" },
      }),
    ).toEqual([101, 303]);
    expect(
      unknownStartPids({ ...rec, hold: { pid: 303, lstart: at } }),
    ).toEqual([]);
  });

  it("drops a guard's ticket when the config process it waits for is gone", () => {
    const ticket = {
      id: "t",
      cls: "kit",
      pid: 101,
      lstart: "Mon Nov 2 18:10:00 2026",
      since: 0,
      hold: { pid: 505, lstart: "z" },
    };
    expect(isLive(ticket, "ticket", procs)).toBe(false);
    expect(
      isLive(
        { ...ticket, hold: { pid: 303, lstart: "Mon Nov 2 18:12:00 2026" } },
        "ticket",
        procs,
      ),
    ).toBe(true);
  });
});

describe("slot: a stopped waiter", () => {
  const procs = parsePsLstart(
    [
      "  101 S    Mon Nov  2 18:10:00 2026",
      "  202 T    Mon Nov  2 18:11:00 2026",
      "  303 T+   Mon Nov  2 18:12:00 2026",
    ].join("\n"),
  );
  const ticket = (id: string, pid: number, hold?: number) => ({
    id,
    cls: "kit",
    pid,
    lstart: "x",
    since: 0,
    ...(hold ? { hold: { pid: hold, lstart: "y" } } : {}),
  });

  it("knows a waiter stopped by Ctrl-Z, or a guard whose config process is", () => {
    expect(isStopped(ticket("a", 101), procs)).toBe(false);
    expect(isStopped(ticket("b", 202), procs)).toBe(true);
    expect(isStopped(ticket("c", 101, 303), procs)).toBe(true);
    expect(isStopped(ticket("d", 404), procs)).toBe(false);
  });

  it("passes over stopped tickets for the head, keeping their place and the caller's own", () => {
    const q = [ticket("1", 202), ticket("2", 101), ticket("3", 101)];
    const stopped = new Set(["1"]);
    expect(queueOrder(q, stopped).map((t) => t.id)).toEqual(["2", "3"]);
    expect(queueOrder(q, stopped, "1").map((t) => t.id)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(queueOrder(q, new Set()).map((t) => t.id)).toEqual(["1", "2", "3"]);
  });
});

describe("slot: reporting", () => {
  it("reads /usr/bin/time -l", () => {
    const text = [
      "       12.34 real         8.50 user         1.25 sys",
      "            52428800  maximum resident set size",
    ].join("\n");
    expect(parseTimeL(text)).toEqual({ realS: 12.34, cpuS: 9.8, maxRssMb: 50 });
    expect(parseTimeL("nothing")).toBeNull();
  });

  it("summarises history per class", () => {
    const s = summarizeHistory([
      {
        ts: 1,
        cls: "kit",
        outcome: "ok",
        waitMs: 0,
        wallMs: 60_000,
        cpuS: 120,
      },
      {
        ts: 2,
        cls: "kit",
        outcome: "ok",
        waitMs: 30_000,
        wallMs: 120_000,
        cpuS: 120,
      },
      { ts: 3, cls: "kit", outcome: "gave-up", waitMs: 480_000 },
    ]);
    expect(s["kit"]).toMatchObject({
      jobs: 3,
      waited: 2,
      gaveUp: 1,
      wallP50: 60_000,
      wallP90: 120_000,
      cpuPctP90: 200,
    });
  });

  it("uses nearest-rank percentiles", () => {
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile([5, 1, 3, 2, 4], 90)).toBe(5);
    expect(percentile([], 50)).toBeNaN();
  });

  it("prints a statusline", () => {
    expect(
      formatShort({ used: 5, budget: { kind: "units", units: 6 }, queued: 2 }),
    ).toBe("test 5/6 · q2");
    expect(formatShort({ used: 0, budget: { kind: "off" }, queued: 0 })).toBe(
      "test 0/off",
    );
  });

  it("names a lane by its worktree", () => {
    expect(placeLabel("/srv/proj/shop/worktrees/lane-x/tools")).toBe(
      "worktrees/lane-x",
    );
    expect(placeLabel("/srv/proj/shop/shop-app")).toBe("shop/shop-app");
  });

  it("parses and formats durations", () => {
    expect(parseDuration("8m")).toBe(480_000);
    expect(parseDuration("90s")).toBe(90_000);
    expect(parseDuration("1d")).toBe(86_400_000);
    expect(parseDuration("250ms")).toBe(250);
    expect(parseDuration("30")).toBe(30_000);
    expect(() => parseDuration("soon")).toThrow(/not a duration/);
    expect(formatDuration(42_000)).toBe("42 s");
    expect(formatDuration(8 * 60_000)).toBe("8 min");
    expect(formatDuration(90 * 60_000)).toBe("1 h 30 min");
  });
});
