/**
 * `learn next`: the learning to judge first, with what a judge needs to see:
 * the code, similar learnings and issues, and what the library says about it.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SHIPPED } from "../../aurora-building-screens/scripts/screen-rules.mjs";
import {
  afterwards,
  AGAIN,
  appsOf,
  asJson,
  byWeight,
  COMPONENTS,
  done,
  kebab,
  KINDS,
  LIBRARY_REF,
  NOT_JUDGED,
  openApp,
  openLibrary,
  placeOf,
  quoted,
  readJson,
  REOPENED,
  Stop,
} from "./ledger.mjs";
import { findTerm } from "./leak.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Ledger} Ledger */
/** @typedef {import("./ledger.mjs").Learning} Learning */

const NOTES = "packages/svelte/upgrade-notes";

const COMMON = new Set(
  "about also because been before cannot does every from gets have into more must only other over says should that their them then there they this those very were what when where which while with without would class file files".split(
    " ",
  ),
);
const wordsOf = (/** @type {string} */ s) =>
  new Set(
    kebab(s)
      .split("-")
      .filter((w) => w.length > 3 && !COMMON.has(w)),
  );

/** @type {(told: string, items: any[], textOf: (item: any) => string) => any[]} the three most alike */
function mostAlike(told, items, textOf) {
  const words = wordsOf(told);
  return items
    .map((item) => {
      const other = wordsOf(textOf(item));
      const shared = [...words].filter((w) => other.has(w)).length;
      // one word in common is chance, not a likeness
      const least = Math.max(4, Math.min(words.size, other.size));
      return { item, score: shared < 2 ? 0 : shared / least };
    })
    .filter((x) => x.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.item);
}

/** @type {(ledger: Ledger, record: Learning) => { head: string, code: string[] }[]} */
function placesOf(ledger, record) {
  // one place per file first: three lines of one file show one thing
  const files = record.seen.map((s) => `${s.app}:${placeOf(s.at).path}`);
  const firsts = record.seen.filter(
    (_, i) => files.indexOf(files[i] ?? "") === i,
  );
  return [...new Set([...firsts, ...record.seen])].slice(0, 3).map((s) => {
    const { path, line } = placeOf(s.at);
    const app = ledger.apps.find((a) => a.id === s.app);
    if (!path || !app)
      return { head: `${s.app} ${s.at}: no place to look at`, code: [] };
    const lines = openApp(app).one(path)?.split("\n") ?? [];
    const head = `${s.app} ${s.at} at ${app.ref}`;
    if (!lines.length || line > lines.length)
      return { head: `${head}: this place no longer exists`, code: [] };
    const from = Math.max(1, line - 7);
    const code = lines.slice(from - 1, from + 14).map((l, i) => {
      const mark = from + i === line ? ">" : " ";
      return `${mark}${String(from + i).padStart(5)}  ${l.slice(0, 200)}`;
    });
    return { head, code };
  });
}

/** @type {(ledger: Ledger, part: string) => string[]} its page, rules and upgrade notes */
function libraryOn(ledger, part) {
  const library = openLibrary(ledger);
  const own = library.files(`${COMPONENTS}/${part}`);
  const page = own.find((f) => f.endsWith(".mdx")) ?? own[0];
  const rules = SHIPPED.filter(
    (r) => findTerm(JSON.stringify(r), part).length,
  ).map((r) => `rule  ${r.id}: ${r.finds}`);
  const notes = [...library.read(library.files(NOTES))]
    .filter(
      ([path, text]) =>
        !path.endsWith("README.md") && findTerm(text, part).length,
    )
    .map(([path]) => `note  ${path}`);
  return [...(page ? [`page  ${page}`] : []), ...rules, ...notes];
}

/** @type {(ledger: Ledger) => { number: number, title: string, state: string, body?: string }[] | null} null when none are saved */
export function readIssues(ledger) {
  const file = join(ledger.dir, "issues.json");
  if (!existsSync(file)) return null;
  const issues = readJson(file);
  if (!Array.isArray(issues) || !issues.every((i) => i?.number && i.title))
    throw new Stop(`${file}: number or title is missing in an entry`);
  return issues;
}
/** @type {(ledger: Ledger) => string} */
export const refreshIssues = ({ dir, library }) =>
  `(cd ${quoted(library)} && gh issue list --state all --limit 500 --json number,title,state,body) > ${quoted(join(dir, "issues.json"))}`;

/** @type {(call: Call) => number} */
export function next(call) {
  const { options, ledger, cmd } = call;
  const record = ledger.records
    .filter((r) => r.state === "new")
    .sort(byWeight)[0];
  if (!record) {
    if (options.json) return asJson({ next: afterwards(call) });
    console.log("Nothing waits to be judged.");
    return done(afterwards(call));
  }
  const textOf = (/** @type {Learning} */ r) =>
    `${r.part} ${r.saw} ${r.right.replace(NOT_JUDGED, "")}`;
  const told = textOf(record);
  const places = placesOf(ledger, record);
  const others = ledger.records.filter(
    (r) => r !== record && r.verdict !== "same-as",
  );
  /** @type {Learning[]} */
  const similar = mostAlike(told, others, textOf);
  const library = libraryOn(ledger, record.part);
  const saved = readIssues(ledger);
  const issues = mostAlike(
    told,
    saved ?? [],
    (i) => `${i.title} ${(i.body ?? "").slice(0, 600)}`,
  ).map((i) => `#${i.number}  ${i.state}  ${i.title}`);
  const verdicts = [
    ["another learning tells the same fault", "same-as --of <id>"],
    ["a released version does it right", "fixed-in --of <version>"],
    ["a lesson rule finds this fault", "already-rule --of <rule>"],
    ["an issue asks for the same", "issue --of <number>"],
    ["no other app would meet it", "app-only"],
    [
      "none of the above",
      `new --kind ${record.kind || `<${KINDS.join("|")}>`}`,
    ],
  ].map(([when, verdict]) => ({
    when,
    command: cmd(`judge ${record.id} ${verdict} --why "<one sentence>"`),
  }));
  const then = verdicts.at(-1)?.command ?? "";
  const refresh = refreshIssues(ledger);
  if (options.json)
    return asJson({
      ...{ record, places, similar, library, verdicts },
      ...{ issues: saved && issues, refresh, next: then },
    });
  const list = (/** @type {string} */ title, /** @type {string[]} */ items) =>
    console.log(
      [`\n${title}:`, ...(items.length ? items : ["none"])].join("\n  "),
    );
  console.log(`${record.id}  ${record.part}  impact: ${record.impact || "not said"}
Saw:   ${record.saw}
Right: ${record.right}
Seen:  ${record.seen.length} place(s) in ${appsOf(record)} app(s)
To:    ${record.to.join(", ") || "nowhere yet"}`);
  for (const { at, did } of record.log)
    if (did.startsWith(AGAIN) || did.startsWith(REOPENED))
      console.log(`Note:  ${at.slice(0, 10)} ${did}`);
  for (const p of places) console.log(["", p.head, ...p.code].join("\n"));
  list(
    "Similar learnings",
    similar.map((r) => `${r.id}  ${r.part}  ${r.state}: ${r.saw}`),
  );
  list(`The library on ${record.part}, at ${LIBRARY_REF}`, library);
  list("Similar issues", saved ? issues : ["not looked, no list is saved"]);
  console.log(`  refresh: ${refresh}\n\nTake the first that holds:`);
  for (const v of verdicts) console.log(`  ${v.when}:\n    ${v.command}`);
  return done(then);
}
