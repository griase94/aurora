/**
 * shard.ts — deal a Playwright suite across CI shards by duration.
 * Used by the kit runner (apps/docs/tests/kit/run-kit-tests.sh), and by the e2e and
 * Atlas shards in ci.yml.
 *
 * WHY NOT PLAYWRIGHT'S `--shard`: it cuts the ordered test list into N
 * contiguous blocks of equal COUNT. The suites are far from uniform: a kit
 * docs-page spec takes 13 to 44 s on the CI runner and a story axe check 4 to
 * 5 s; an e2e spec file takes seconds or minutes. One block got the slow ones:
 * kit shard 10/10 took 40 min while the other nine took 10 to 28, and
 * e2e shard 2/3 is the slow one run after run.
 *
 * HOW: longest processing time first (LPT). The previous runs' per-test
 * durations come from a timings file (`--timings`, kept in the Actions cache
 * by ci.yml's `timings` job). Every unit (a test, or with `--by file` one
 * project's tests of one file) goes, slowest first, to the shard with the
 * least work so far. A test the timings do not know is estimated from its
 * file, else from the median. Without timings every test weighs the same,
 * which deals exactly round robin: test k to shard (k mod N) + 1, so every
 * shard still gets the same share of every spec.
 *
 * NO SILENT SHRINKAGE: every shard computes the deal of
 * ALL shards from the same list and the same timings, and fails unless that
 * deal hands every test to exactly one shard. Its own share goes into a file
 * for Playwright's `--test-list`; Playwright then lists that file once more,
 * and the shard fails unless it selects exactly those tests, so a title the
 * list format cannot carry can never drop a test silently. A shard without a
 * test fails too, unless `--allow-empty` (a narrowed e2e run smaller than the
 * matrix). The shards agree because they read the same timings: ci.yml's
 * `changes` job names one cache key for the whole run, and a shard that
 * cannot restore exactly that key fails instead of dealing from another file.
 *
 * `--select <units-file>` narrows the kit list to what a change affects BEFORE
 * dealing (apps/docs/tests/kit/_helpers/select.ts; the units come from
 * `scripts/ci-select/local.ts kit`). `--by file` keeps every file on one shard
 * (the e2e suite runs a file's tests in order, on one database), and
 * `--keep-order` cuts the list into contiguous runs by duration instead of
 * dealing longest first (splitInOrder: the e2e files keep their neighbours).
 * `--dependency-project <name>` leaves a project out of the deal: Playwright
 * runs a dependency (the e2e `setup` project) on every shard by itself.
 *
 * Usage: tsx tests/_helpers/shard.ts <i/N> <list-file> [--timings <file>]
 *          [--by test|file] [--keep-order] [--dependency-project <name>]... [--allow-empty]
 *          [--select <units-file>] [--label <name>] -- <playwright test args...>
 */
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  indexDrivenReader,
  indexTitles,
  parseUnits,
  selectTests,
} from "../../apps/docs/tests/kit/_helpers/select.js";
import { timingKey, type ListedTest } from "./test-key.js";

export { timingKey, type ListedTest };

type JsonSuite = {
  title: string;
  specs?: Array<{
    title: string;
    file: string;
    tests: Array<{ projectName: string }>;
  }>;
  suites?: JsonSuite[];
};

/** Every test of a JSON list report, in the order Playwright lists them. */
export function flattenReport(report: { suites?: JsonSuite[] }): ListedTest[] {
  const out: ListedTest[] = [];
  const walk = (suite: JsonSuite, path: string[]) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        out.push({
          project: t.projectName,
          file: spec.file,
          titles: [...path, spec.title],
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  // The top-level suites are the files; their title is the file name, which
  // is not part of a test's title path.
  for (const file of report.suites ?? []) walk(file, []);
  return out;
}

/** Parse `i/N` the way Playwright's `--shard` does. */
export function parseShard(value: string): { current: number; total: number } {
  const match = /^(\d+)\/(\d+)$/.exec(value);
  const current = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || current < 1 || total < 1 || current > total) {
    throw new Error(`shard "${value}" is not i/N with 1 <= i <= N`);
  }
  return { current, total };
}

/**
 * One line of a `--test-list` file: `[project] › file › title › title`.
 * Playwright splits the line on `›`, so a title holding one cannot be named.
 * Without titles the line names every test of the file.
 */
export function testListLine(t: ListedTest): string {
  for (const part of [t.file, ...t.titles]) {
    if (part.includes("›") || part.includes("\n")) {
      throw new Error(
        `cannot name ${JSON.stringify(part)} in a --test-list line (it holds "›" or a line break); rename the test`,
      );
    }
  }
  return timingKey(t);
}

/** The unit `--by file` deals: one project's tests of one file. */
function fileKey(t: ListedTest): string {
  return timingKey({ project: t.project, file: t.file, titles: [] });
}

/** Identity of a test for comparing two lists: project, file, title path. */
function identity(t: ListedTest): string {
  return JSON.stringify([t.project, t.file, t.titles]);
}

/**
 * A timings file: `{ "version": 1, "tests": { "<key>": { "ms": 1234 } } }`
 * as scripts/ci-timings.mjs writes it, or `{ "<key>": 1234 }` per test as the
 * reporter does. Anything else is refused loudly: a shard must not deal from a
 * file the other shards could read differently.
 */
export function readTimings(text: string): Map<string, number> {
  const data = JSON.parse(text) as {
    version?: unknown;
    tests?: Record<string, unknown>;
  };
  if (data.version !== 1 || !data.tests || typeof data.tests !== "object") {
    throw new Error("not a version-1 timings file");
  }
  const out = new Map<string, number>();
  for (const [key, value] of Object.entries(data.tests)) {
    const ms =
      typeof value === "number"
        ? value
        : (value as { ms?: unknown } | null)?.ms;
    if (typeof ms === "number" && Number.isFinite(ms) && ms >= 0) {
      out.set(key, ms);
    }
  }
  return out;
}

/**
 * The expected milliseconds of each test: its own timing, else the mean of
 * the timed tests of its project and file, else the median of every timing.
 * Without timings every test weighs 1, which deals round robin. Never below
 * 1, so a test that took 0 ms still counts as one.
 */
export function estimate(
  tests: ListedTest[],
  timings: ReadonlyMap<string, number> | undefined,
): number[] {
  if (!timings || timings.size === 0) return tests.map(() => 1);
  const own = tests.map((t) => timings.get(timingKey(t)));
  const perFile = new Map<string, { sum: number; n: number }>();
  tests.forEach((t, i) => {
    const ms = own[i];
    if (ms === undefined) return;
    const acc = perFile.get(fileKey(t)) ?? { sum: 0, n: 0 };
    acc.sum += ms;
    acc.n += 1;
    perFile.set(fileKey(t), acc);
  });
  const sorted = [...timings.values()].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  return tests.map((t, i) => {
    const file = perFile.get(fileKey(t));
    return Math.max(1, own[i] ?? (file ? file.sum / file.n : median));
  });
}

/**
 * Longest processing time first: units sorted by weight (heaviest first, ties
 * in list order), each to the shard with the least work so far (ties: fewer
 * units, then the lower shard). Deterministic, so every shard computes the
 * same deal; with equal weights it is round robin, unit k to shard k mod N.
 * Each shard keeps the units in list order.
 */
export function dealByDuration<T>(
  units: T[],
  total: number,
  weight: (unit: T) => number,
): T[][] {
  const order = units
    .map((unit, index) => ({ unit, index, w: weight(unit) }))
    .sort((a, b) => b.w - a.w || a.index - b.index);
  const load = new Array<number>(total).fill(0);
  const count = new Array<number>(total).fill(0);
  const picked: Array<Array<{ unit: T; index: number }>> = Array.from(
    { length: total },
    () => [],
  );
  for (const item of order) {
    let best = 0;
    for (let s = 1; s < total; s++) {
      if (
        load[s]! < load[best]! ||
        (load[s] === load[best] && count[s]! < count[best]!)
      ) {
        best = s;
      }
    }
    picked[best]!.push(item);
    load[best]! += item.w;
    count[best]! += 1;
  }
  return picked.map((shard) =>
    shard.sort((a, b) => a.index - b.index).map((x) => x.unit),
  );
}

/**
 * Contiguous runs of the units in list order, cut so the heaviest run is as
 * light as it can be (binary search on the bound, then a greedy fill). Every
 * shard gets at least one unit while there are as many units as shards. The
 * e2e suite deals this way: its files share one database per shard, and a
 * file that leaves state behind breaks only what runs after it, so keeping
 * the alphabetical neighbours Playwright's own `--shard` gave them keeps the
 * suite's tested order and moves only the cut points.
 */
export function splitInOrder<T>(
  units: T[],
  total: number,
  weight: (unit: T) => number,
): T[][] {
  const w = units.map((u) => Math.max(1, Math.ceil(weight(u))));
  const blocksFor = (bound: number) => {
    let blocks = 1;
    let load = 0;
    for (const x of w) {
      if (load > 0 && load + x > bound) {
        blocks += 1;
        load = 0;
      }
      load += x;
    }
    return blocks;
  };
  let lo = Math.max(0, ...w);
  let hi = w.reduce((a, b) => a + b, 0);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (blocksFor(mid) <= total) hi = mid;
    else lo = mid + 1;
  }
  const out: T[][] = Array.from({ length: total }, () => []);
  let shard = 0;
  let load = 0;
  units.forEach((unit, i) => {
    const left = units.length - i;
    const shardsAfter = total - shard - 1;
    if (
      out[shard]!.length > 0 &&
      shardsAfter > 0 &&
      (load + w[i]! > lo || left <= shardsAfter)
    ) {
      shard += 1;
      load = 0;
    }
    out[shard]!.push(unit);
    load += w[i]!;
  });
  return out;
}

export interface Plan {
  /** Each shard's tests in list order; index 0 is shard 1. */
  shards: ListedTest[][];
  /** Each shard's expected work: milliseconds, or tests without timings. */
  load: number[];
  /** How many of the tests the timings knew by name. */
  timed: number;
}

/**
 * The deal of `tests` across `total` shards, by test (kit, Atlas) or by
 * file (e2e).
 */
export function planShards(
  tests: ListedTest[],
  total: number,
  opts: {
    timings?: ReadonlyMap<string, number>;
    by?: "test" | "file";
    keepOrder?: boolean;
  } = {},
): Plan {
  const weights = estimate(tests, opts.timings);
  const timings = opts.timings;
  const timed = timings
    ? tests.filter((t) => timings.has(timingKey(t))).length
    : 0;
  let units: number[][];
  if (opts.by === "file") {
    const groups = new Map<string, number[]>();
    tests.forEach((t, i) => {
      const group = groups.get(fileKey(t));
      if (group) group.push(i);
      else groups.set(fileKey(t), [i]);
    });
    units = [...groups.values()];
  } else {
    units = tests.map((_, i) => [i]);
  }
  const sum = (ids: number[]) => ids.reduce((s, i) => s + weights[i]!, 0);
  const deal = (opts.keepOrder ? splitInOrder : dealByDuration)(
    units,
    total,
    sum,
  ).map((shard) => shard.flat().sort((a, b) => a - b));
  return {
    shards: deal.map((ids) => ids.map((i) => tests[i]!)),
    load: deal.map(sum),
    timed,
  };
}

/** G9: the shards together hold every listed test exactly once. */
export function assertPartition(all: ListedTest[], shards: ListedTest[][]) {
  const count = (tests: ListedTest[]) => {
    const n = new Map<string, number>();
    for (const t of tests) n.set(identity(t), (n.get(identity(t)) ?? 0) + 1);
    return n;
  };
  const want = count(all);
  const got = count(shards.flat());
  const problems: string[] = [];
  for (const [k, n] of want)
    if ((got.get(k) ?? 0) !== n)
      problems.push(`${k}: listed ${n}x, dealt ${got.get(k) ?? 0}x`);
  for (const k of got.keys())
    if (!want.has(k)) problems.push(`${k}: dealt but never listed`);
  if (problems.length) {
    throw new Error(
      `the deal does not hand every test to exactly one shard (${problems.length}):\n  ${problems.slice(0, 5).join("\n  ")}`,
    );
  }
}

/**
 * A shard's `--test-list` lines: one per test, or with `--by file` one per
 * project and file, which also names a test whose title holds a `›`.
 */
export function listLines(shard: ListedTest[], by: "test" | "file"): string[] {
  if (by === "test") return shard.map(testListLine);
  return [
    ...new Set(
      shard.map((t) =>
        testListLine({ project: t.project, file: t.file, titles: [] }),
      ),
    ),
  ];
}

function listTests(args: string[]): ListedTest[] {
  // The report goes to a file, not stdout: a config that loads .env files
  // can print a dotenv banner on stdout ahead of Playwright's JSON.
  const dir = mkdtempSync(join(tmpdir(), "shard-list-"));
  const out = join(dir, "list.json");
  try {
    const run = spawnSync(
      "pnpm",
      ["exec", "playwright", "test", ...args, "--list", "--reporter=json"],
      {
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: out },
      },
    );
    if (run.status !== 0) {
      process.stderr.write(run.stderr);
      throw new Error(`playwright --list exited ${run.status}`);
    }
    return flattenReport(
      JSON.parse(readFileSync(out, "utf8")) as { suites?: JsonSuite[] },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The tests a units file selects, judged against the build's index.json. */
function narrow(all: ListedTest[], unitsFile: string): ListedTest[] {
  const staticDir = resolve(
    process.env["KIT_STATIC_DIR"] ?? "apps/docs/storybook-static",
  );
  const known = indexTitles(
    readFileSync(join(staticDir, "index.json"), "utf8"),
  );
  const indexDriven = indexDrivenReader((file) => {
    const path = resolve("apps/docs/tests/kit", file);
    return existsSync(path) ? readFileSync(path, "utf8") : null;
  });
  return selectTests(
    all,
    parseUnits(readFileSync(unitsFile, "utf8")),
    known,
    indexDriven,
  );
}

export interface Options {
  shard: string;
  file: string;
  timings?: string;
  by: "test" | "file";
  keepOrder: boolean;
  dependencyProjects: string[];
  allowEmpty: boolean;
  select?: string;
  label: string;
  /** Everything after `--`: the Playwright arguments that pick the suite. */
  args: string[];
}

const USAGE =
  "usage: shard.ts <i/N> <list-file> [--timings <file>] [--by test|file] [--keep-order] [--dependency-project <name>]... [--allow-empty] [--select <units-file>] [--label <name>] -- <playwright test args...>";

export function parseArgs(argv: string[]): Options {
  const sep = argv.indexOf("--");
  if (sep < 0) throw new Error(USAGE);
  const own = argv.slice(0, sep);
  const opts: Options = {
    shard: "",
    file: "",
    by: "test",
    keepOrder: false,
    dependencyProjects: [],
    allowEmpty: false,
    label: "shard",
    args: argv.slice(sep + 1),
  };
  const positional: string[] = [];
  for (let i = 0; i < own.length; i++) {
    const flag = own[i]!;
    const value = () => {
      const v = own[++i];
      if (v === undefined) throw new Error(`${flag} needs a value`);
      return v;
    };
    if (flag === "--timings") opts.timings = value();
    else if (flag === "--select") opts.select = value();
    else if (flag === "--label") opts.label = value();
    else if (flag === "--dependency-project")
      opts.dependencyProjects.push(value());
    else if (flag === "--allow-empty") opts.allowEmpty = true;
    else if (flag === "--keep-order") opts.keepOrder = true;
    else if (flag === "--by") {
      const by = value();
      if (by !== "test" && by !== "file")
        throw new Error(`--by takes test or file, not ${by}`);
      opts.by = by;
    } else if (flag.startsWith("--")) throw new Error(`unknown option ${flag}`);
    else positional.push(flag);
  }
  if (positional.length !== 2) throw new Error(USAGE);
  [opts.shard, opts.file] = positional as [string, string];
  return opts;
}

function say(line: string): void {
  process.stdout.write(`[shard] ${line}\n`);
}

function main(argv: string[]): void {
  const opts = parseArgs(argv);
  const { current, total } = parseShard(opts.shard);
  const deps = new Set(opts.dependencyProjects);
  const listed = listTests(opts.args).filter((t) => !deps.has(t.project));
  const all = opts.select ? narrow(listed, opts.select) : listed;
  if (opts.select)
    say(
      `${all.length} of ${listed.length} tests are affected (${opts.select})`,
    );
  if (all.length === 0 && !opts.allowEmpty)
    throw new Error(
      "the selection matched no test: a Playwright --test-list cannot be empty, and an empty run must not read as a pass",
    );

  // A named timings file that is missing or unreadable stops the shard: the
  // other shards may have read it, and two deals from two inputs drop tests.
  const timings = opts.timings
    ? readTimings(readFileSync(opts.timings, "utf8"))
    : undefined;
  const plan = planShards(all, total, {
    timings,
    by: opts.by,
    keepOrder: opts.keepOrder,
  });
  assertPartition(all, plan.shards);
  const mine = plan.shards[current - 1]!;
  if (mine.length === 0 && !opts.allowEmpty)
    throw new Error(
      `shard ${current}/${total} got none of ${all.length} tests: an empty shard must not read as a pass`,
    );

  mkdirSync(dirname(opts.file), { recursive: true });
  const lines = listLines(mine, opts.by);
  writeFileSync(opts.file, lines.map((l) => `${l}\n`).join(""));

  const cut = opts.keepOrder ? "cut in list order " : "";
  const how = timings
    ? `${cut}by duration (${plan.timed} of ${all.length} tests timed in ${opts.timings}${plan.timed < all.length ? ", the rest estimated" : ""})`
    : opts.by === "file"
      ? `${cut}by test count (no timings)`
      : "round robin (no timings)";
  const unit = timings ? "test-minutes" : "tests";
  const fmt = (w: number) => (timings ? (w / 60_000).toFixed(1) : String(w));
  say(
    `${opts.label} ${current}/${total}: ${mine.length} of ${all.length} tests, dealt ${how} → ${opts.file}`,
  );
  say(`expected work per shard (${unit}): ${plan.load.map(fmt).join(" | ")}`);
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary) {
    const cells = plan.load.map((_, i) =>
      i === current - 1 ? `**${i + 1}**` : String(i + 1),
    );
    appendFileSync(
      summary,
      [
        `#### ${opts.label} ${current}/${total}: ${mine.length} of ${all.length} tests`,
        "",
        `Dealt ${how}. Expected work per shard, in ${unit}:`,
        "",
        `| shard | ${cells.join(" | ")} |`,
        `| --- | ${cells.map(() => "---:").join(" | ")} |`,
        `| ${unit} | ${plan.load.map(fmt).join(" | ")} |`,
        "",
        "",
      ].join("\n"),
    );
  }

  if (mine.length === 0) {
    say(`${opts.label} ${current}/${total} has nothing to run`);
    return;
  }

  // Playwright lists the file once more and must select exactly this shard.
  const want = new Set(mine.map(identity));
  const got = listTests([...opts.args, "--test-list", opts.file])
    .filter((t) => !deps.has(t.project))
    .map(identity);
  const gotSet = new Set(got);
  const missing = [...want].filter((k) => !gotSet.has(k));
  const extra = got.filter((k) => !want.has(k));
  if (missing.length > 0 || extra.length > 0 || got.length !== want.size) {
    throw new Error(
      `--test-list ${opts.file} selects ${got.length} tests, the shard has ${want.size}.\n` +
        `missing: ${missing.slice(0, 5).join("\n  ")}\nextra: ${extra.slice(0, 5).join("\n  ")}`,
    );
  }
  say(`${opts.file}: Playwright selects all ${got.length} tests`);
}

if (process.argv[1] && /shard\.ts$/.test(process.argv[1])) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(
      `[shard] ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
