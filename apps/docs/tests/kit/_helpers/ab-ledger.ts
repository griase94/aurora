/**
 * The G3 ledger: every finding a kit run made, so two runs can be compared.
 *
 * The kit mechanics (`mechanics.ts`, on by default) may stay on only while both
 * arms, `KIT_MECHANICS=0` and the default, reach the same verdicts on the same
 * build: the same `(story, theme, project, rule)`
 * axe violations with the same node counts, the same stale exemptions, the
 * same docs-page findings. The specs append a row here for each of those when
 * `KIT_AB_LEDGER` names a directory (one file per worker, so parallel workers
 * never interleave a line); without it `record()` does nothing.
 *
 * Compare two runs over the same stories (`--select`; a numbered shard holds
 * other stories in each arm, because the arms make different tests):
 *
 *   pnpm exec tsx apps/docs/tests/kit/_helpers/ab-ledger.ts <off-dir> <on-dir>
 *
 * It prints every row only one arm has, and exits 1 if there is any. Node
 * targets are reported but not compared: a selector path can name a generated
 * id (bits-ui counts them per document), which differs between a fresh load
 * and a switched story without anything else differing.
 *
 * It also exits 1 on a missed settle (`missedSettles`): a scan where the
 * settle-on-need probe saw nothing that could move, yet the full quiet loop,
 * which the flag-off arm runs after the probe on every recorded scan, still
 * finished an animation, saw a smart line's ink change or saw the document
 * change. That is the one way settle on need could change a verdict without a
 * violation row showing it.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** One finding. `key` fields identify it; `value` must match across arms. */
export type LedgerRow = {
  /** What was judged: an axe scan of a story, of a docs page, ... */
  kind:
    | "story-scanned"
    | "story-axe"
    | "story-dont"
    | "story-verdict"
    | "settle"
    | "navigation"
    | "stale-exemption"
    | "docs-scanned"
    | "docs-axe"
    | "docs-known-stale"
    | "docs-width"
    | "docs-links"
    | "story-skipped";
  project: string;
  /** Story or docs id; a title for stale exemptions. */
  id: string;
  /** Theme or pass ("Light", "Dark", "Light, forced colours"), or "". */
  pass: string;
  /** The rule, the exemption index, or "" when the row is about the page. */
  rule: string;
  /** Compared across arms: counts and verdicts. */
  value: unknown;
  /** Reported, never compared. */
  info?: unknown;
};

const DIR = process.env["KIT_AB_LEDGER"];

/** Append a row for this worker, when a ledger directory is set. */
export function record(row: LedgerRow): void {
  if (!DIR) return;
  mkdirSync(DIR, { recursive: true });
  const worker = process.env["TEST_PARALLEL_INDEX"] ?? "0";
  appendFileSync(
    join(DIR, `${row.project}-${worker}-${process.pid}.jsonl`),
    `${JSON.stringify(row)}\n`,
  );
}

/** Whether rows are being kept (lets a spec skip work only the ledger needs). */
export const RECORDING = DIR !== undefined;

export function rowKey(row: LedgerRow): string {
  return [row.kind, row.project, row.id, row.pass, row.rule].join("\u0000");
}

/** Every row of one run, by key. A key seen twice keeps both values. */
export function readLedger(dir: string): Map<string, LedgerRow[]> {
  const rows = new Map<string, LedgerRow[]>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".jsonl"))) {
    for (const line of readFileSync(join(dir, file), "utf8").split("\n")) {
      if (line.trim() === "") continue;
      const row = JSON.parse(line) as LedgerRow;
      rows.set(rowKey(row), [...(rows.get(rowKey(row)) ?? []), row]);
    }
  }
  return rows;
}

export type LedgerDiff = {
  onlyA: LedgerRow[];
  onlyB: LedgerRow[];
  differ: Array<{ a: LedgerRow[]; b: LedgerRow[] }>;
  same: number;
};

/**
 * Rows kept for analysis, not compared: `settle` records whether the quiet
 * loop was needed and whether it found something late, which differs between
 * the arms by design (the flag skips the loop when nothing moves);
 * `navigation` counts how the flag arm opened each file's stories.
 */
export const NOT_COMPARED = new Set<LedgerRow["kind"]>([
  "settle",
  "navigation",
]);

/**
 * Settle rows where the probe said "nothing moves" and the full loop found
 * motion anyway: the inversion of settle on need.
 */
export function missedSettles(rows: Map<string, LedgerRow[]>): LedgerRow[] {
  const out: LedgerRow[] = [];
  for (const list of rows.values()) {
    for (const row of list) {
      if (row.kind !== "settle") continue;
      const value = row.value as { needed?: boolean; late?: boolean } | null;
      if (value && value.needed === false && value.late === true) out.push(row);
    }
  }
  return out;
}

const valueOf = (rows: LedgerRow[]): string =>
  JSON.stringify(rows.map((r) => r.value).sort());

/** Compare two runs row by row. */
export function diffLedgers(
  a: Map<string, LedgerRow[]>,
  b: Map<string, LedgerRow[]>,
): LedgerDiff {
  const out: LedgerDiff = { onlyA: [], onlyB: [], differ: [], same: 0 };
  for (const [key, rowsA] of a) {
    if (NOT_COMPARED.has(rowsA[0]!.kind)) continue;
    const rowsB = b.get(key);
    if (!rowsB) out.onlyA.push(...rowsA);
    else if (valueOf(rowsA) !== valueOf(rowsB))
      out.differ.push({ a: rowsA, b: rowsB });
    else out.same += 1;
  }
  for (const [key, rowsB] of b) {
    if (!NOT_COMPARED.has(rowsB[0]!.kind) && !a.has(key))
      out.onlyB.push(...rowsB);
  }
  return out;
}

function describe(row: LedgerRow): string {
  return `${row.kind} ${row.project} ${row.id}${row.pass ? ` @${row.pass}` : ""}${row.rule ? ` ${row.rule}` : ""}: ${JSON.stringify(row.value)}`;
}

function main(argv: string[]): number {
  const [dirA, dirB] = argv;
  if (!dirA || !dirB || !existsSync(dirA) || !existsSync(dirB)) {
    process.stderr.write(
      "usage: tsx apps/docs/tests/kit/_helpers/ab-ledger.ts <ledger-dir-A> <ledger-dir-B>\n",
    );
    return 2;
  }
  const a = readLedger(resolve(dirA));
  const b = readLedger(resolve(dirB));
  const diff = diffLedgers(a, b);
  const missed = [...missedSettles(a), ...missedSettles(b)];
  const lines: string[] = [];
  for (const row of missed) lines.push(`missed settle  ${describe(row)}`);
  for (const row of diff.onlyA) lines.push(`only in A  ${describe(row)}`);
  for (const row of diff.onlyB) lines.push(`only in B  ${describe(row)}`);
  for (const { a: ra, b: rb } of diff.differ) {
    lines.push(
      `differs    ${describe(ra[0]!)}\n        vs ${rb.map((r) => JSON.stringify(r.value)).join(", ")}`,
    );
  }
  process.stdout.write(
    `${lines.join("\n")}${lines.length ? "\n" : ""}[ab-ledger] ${a.size} keys in A, ${b.size} in B: ${diff.same} identical, ${diff.differ.length} differ, ${diff.onlyA.length} only in A, ${diff.onlyB.length} only in B, ${missed.length} missed settles\n`,
  );
  return lines.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
