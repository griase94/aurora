#!/usr/bin/env node
/**
 * The size rule of a pull request (CI job `size`): what `@aurora/svelte`'s
 * entries weigh with it, against the main it merges into
 * (scripts/kit-entry-size.mjs holds the rule and the limits). Growth past the
 * room is fine with a reason in the pull request's text, one line for all
 * entries that share it:
 *
 *   Size: popover, dialog: the drag handle needs its own pointer handling
 *
 * Input through the environment, never through the shell:
 *   REPO, PR   where the text is read as it is now, so that "re-run failed
 *              jobs" sees a corrected one
 *   PR_BODY    the text at the time of the event, where that fails
 *   HEAD_REF, HEAD_REPO, DRAFT
 *              a combined draft of several pull requests (`train/<n>`, a branch
 *              of this repository) is reported and never red, since each
 *              member has its own check; marked ready, it is judged like any
 * --base: the commit to measure against; in CI the merge commit's first
 * parent, the main this pull request was merged into.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { REPO as ROOT } from "../aurora-entries.mjs";
import {
  changed,
  compareSizes,
  measureCommit,
  measureTree,
  overText,
  rowText,
} from "../kit-entry-size.mjs";

/** @typedef {import("../kit-entry-size.mjs").Row} Row */

/** What budgets were kept in before; nothing reads these any more. */
export const OLD_BUDGETS = [
  "apps/docs/budget-raises",
  "apps/docs/kit-entry-budgets",
];

/** What stands in the printed line where the reason belongs. */
const PLACEHOLDER = "<why>";

/**
 * The reasons a pull request's text gives, by entry name. A line that still
 * holds the printed placeholder gives none.
 * @param {string} text
 * @returns {Map<string, string>}
 */
export function sizeReasons(text) {
  /** @type {Map<string, string>} */
  const out = new Map();
  const plain = text.replace(/<!--[\s\S]*?-->/g, "").replace(/[*`]/g, "");
  for (const m of plain.matchAll(/^[ \t>-]*Size:([^:\n]+):[ \t]*(\S.*)$/gim)) {
    const why = String(m[2]).trim();
    if (why === PLACEHOLDER) continue;
    for (const name of String(m[1]).split(","))
      if (name.trim()) out.set(name.trim(), why);
  }
  return out;
}

/**
 * @param {Row[]} rows
 * @param {Map<string, string>} reasons
 * @returns {{ explained: { row: Row, why: string }[], missing: Row[] }}
 */
export function judge(rows, reasons) {
  const over = rows.filter((r) => r.over.length);
  return {
    explained: over.flatMap((row) => {
      const why = reasons.get(row.name);
      return why ? [{ row, why }] : [];
    }),
    missing: over.filter((r) => !reasons.has(r.name)),
  };
}

/**
 * Text of a pull request in the log and the summary: no workflow command of
 * either form starts in it, and it opens no HTML.
 */
export const harmless = (/** @type {string} */ text) =>
  text
    .replace(/:(?=:)/g, ": ")
    .replace(/##\[/g, "## [")
    .replace(/</g, "&lt;")
    .slice(0, 300);

/**
 * What the job says, and whether it is red.
 * @param {Row[]} rows
 * @param {string} text the pull request's
 * @param {{ combined?: boolean }} [opts] a combined draft: report only
 * @returns {{ report: string[], annotations: string[], help: string[], red: boolean }}
 */
export function verdict(rows, text, { combined = false } = {}) {
  const { explained, missing } = judge(rows, sizeReasons(text));
  const report = [
    ...rows.filter(changed).map(rowText),
    ...explained.map(
      ({ row, why }) => `reason given for ${row.name}: ${harmless(why)}`,
    ),
  ];
  const note = (/** @type {string} */ level, /** @type {string} */ message) =>
    `::${level} title=Size::${message.replace(/%/g, "%25")}`;
  const fresh = rows.filter((r) => r.head && !r.base);
  const annotations = [
    ...(fresh.length
      ? [
          note(
            "notice",
            `new, so without a limit; its size is for the review: ${fresh.map(rowText).join("; ")}`,
          ),
        ]
      : []),
    ...missing.map((r) =>
      note(combined ? "warning" : "error", `${rowText(r)}: ${overText(r)}`),
    ),
  ];
  const red = missing.length > 0 && !combined;
  const help = red
    ? [
        "Is the growth meant? Then say why in the pull request's text, one line, and re-run the failed jobs:",
        "",
        `Size: ${missing.map((r) => r.name).join(", ")}: ${PLACEHOLDER}`,
        "",
        `Where it comes from: node scripts/kit-entry-size.mjs --only "${missing[0]?.name}"`,
      ]
    : [];
  return { report, annotations, help, red };
}

/** Whether this is a combined draft of several pull requests. */
export const isCombinedDraft = (
  /** @type {Record<string, string | undefined>} */ env,
) =>
  env["DRAFT"] === "true" &&
  !!env["REPO"] &&
  env["HEAD_REPO"] === env["REPO"] &&
  /^train\/\d+$/.test(env["HEAD_REF"] ?? "");

/** The pull request's text as it is now. */
function currentBody() {
  const { REPO, PR, PR_BODY = "" } = process.env;
  if (!REPO || !PR) return PR_BODY;
  try {
    return execFileSync(
      "gh",
      ["api", `repos/${REPO}/pulls/${PR}`, "--jq", '.body // ""'],
      { encoding: "utf8" },
    );
  } catch {
    console.log("size-check: reads the text from the event");
    return PR_BODY;
  }
}

async function main() {
  const { values } = parseArgs({
    options: { base: { type: "string", default: "HEAD^1" } },
  });
  const rows = compareSizes(
    await measureCommit(values.base),
    await measureTree(),
  );
  const { report, annotations, help, red } = verdict(rows, currentBody(), {
    combined: isCombinedDraft(process.env),
  });
  console.log(report.join("\n") || "size-check: no entry's size changed");
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary)
    appendFileSync(
      summary,
      `### Entry sizes against main\n\n${report.map((l) => `- ${l}`).join("\n") || "No entry's size changed."}\n`,
    );
  const old = OLD_BUDGETS.filter((d) => existsSync(join(ROOT, d)));
  if (old.length)
    console.log(
      `::notice title=Size::${old.join(" and ")}: nothing reads these files any more; delete the ones this pull request adds with its next push`,
    );
  if (annotations.length) console.log(annotations.join("\n"));
  if (red) {
    console.log(["", ...help].join("\n"));
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
