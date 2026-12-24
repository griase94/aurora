/**
 * `learn news`: the way back to an app. The faults that newer rules than its
 * own find in it, and what a release made needless. A learning is solved when
 * each sighting has its own proof: the marker or the override stands nowhere
 * in the app any more; or the rule that saw the fault at this place finds
 * nothing in that file; or, where the learning has no rule, the app runs the
 * version that landed. A sighting no rule saw is a person's to look at.
 */
import { join, resolve } from "node:path";
import { readScreen } from "../../aurora-building-screens/scripts/screen-file.mjs";
import {
  findings,
  loadRules,
  SHIPPED,
} from "../../aurora-building-screens/scripts/screen-rules.mjs";
import {
  afterwards,
  appOf,
  asJson,
  done,
  isOlder,
  lineAt,
  openApp,
  placeOf,
  save,
  Stop,
  writeAtomic,
} from "./ledger.mjs";
import { tracesOf } from "./scan.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Learning} Learning */
/** @typedef {import("./ledger.mjs").Ledger} Ledger */
/** @typedef {import("./ledger.mjs").OpenApp} OpenApp */
/** @typedef {import("../../aurora-building-screens/scripts/screen-rules.mjs").ScreenRule} ScreenRule */

/** Where an app keeps its installed copy of the rules. */
const INSTALLED = ".claude/skills/aurora-building-screens/scripts";

/** @type {(open: OpenApp, rules: readonly ScreenRule[]) => { path: string, line: number, id: string, message: string }[]} */
const findingsIn = ({ sources, oldNames }, rules) =>
  [...sources].flatMap(([path, text]) =>
    findings(readScreen(text, path, oldNames), rules).map((f) => ({
      path,
      ...f,
    })),
  );

const NO_LIST = "not checked, the app has no list of old token names installed";
const isBlind = (/** @type {OpenApp} */ open, /** @type {string} */ id) =>
  id === "old-token" && !open.oldNames;

/** @type {(open: OpenApp, rule: ScreenRule, at: string, commit?: string) => string | number[][]} the first and the last line of what the rule finds in the file of a place, or why it could not look */
function askRule(open, rule, at, commit) {
  const { path } = placeOf(at);
  if (isBlind(open, rule.id)) return NO_LIST;
  const text = open.one(path, commit);
  if (text === undefined) return "there is no such file";
  const file = readScreen(text, path, open.oldNames);
  const tags = file
    .tags()
    .map((t) => [t.index, t.index + t.tag.length].map((i) => lineAt(text, i)));
  return findings(file, [rule]).flatMap(({ line }) => [
    [line, line],
    ...tags.filter(([from = 0, to = 0]) => from <= line && line <= to),
  ]);
}

/** @type {(record: Learning) => string[]} */
export const rulesOf = (record) =>
  record.to.flatMap((t) => /^rule:(.*)/.exec(t)?.[1] ?? []);

/**
 * Notes on every sighting which of the rules find the fault there: on its
 * line, or on the tag that spans it. Returns a line for each they do not see.
 * @type {(ledger: Ledger, record: Learning, ids: string[]) => string[]}
 */
export function askRules(ledger, record, ids) {
  const asked = SHIPPED.filter((r) => ids.includes(r.id));
  return asked.flatMap((rule) =>
    record.seen.flatMap((s) => {
      if (s.rules?.includes(rule.id)) return [];
      const app = ledger.apps.find((a) => a.id === s.app);
      const { line, commit = s.commit } = placeOf(s.at);
      const answer = app
        ? askRule(openApp(app), rule, s.at, commit)
        : "the ledger has no such app";
      const isSeen =
        typeof answer !== "string" &&
        answer.some(([from = 0, to = 0]) => from <= line && line <= to);
      if (isSeen) s.rules = [...(s.rules ?? []), rule.id];
      const why = typeof answer === "string" ? `: ${answer}` : "";
      return isSeen
        ? []
        : [`${rule.id} does not see ${s.app} ${s.at || "(no place)"}${why}`];
    }),
  );
}

/** @type {(call: Call, rules: readonly ScreenRule[]) => Learning[]} */
function solve({ ledger, now }, rules) {
  return ledger.records.filter((record) => {
    if (record.state !== "landed") return false;
    const ids = rulesOf(record);
    const own = rules.filter((r) => ids.includes(r.id));
    if (own.length < ids.length) return false;
    const isGone = record.seen.every(({ app: id, at, print, rules: saw }) => {
      const app = ledger.apps.find((a) => a.id === id);
      // an app the ledger no longer names cannot be asked
      if (!app) return false;
      const open = openApp(app);
      if (print && tracesOf(open, print).length) return false;
      if (own.some((rule) => askRule(open, rule, at).length)) return false;
      if (print && !print.includes(":words:")) return true;
      if (ids.length && !print) return ids.some((i) => saw?.includes(i));
      return open.aurora !== "" && !isOlder(open.aurora, record.landed);
    });
    if (!isGone) return false;
    record.state = "solved";
    record.log.push({ at: now, did: "solved" });
    save(ledger, record);
    return true;
  });
}

/** @type {(open: OpenApp, records: Learning[], rules: readonly ScreenRule[]) => { at: string, id: string, saw: string, why: string }[]} the sightings of an app that no rule can close */
const leftToAPerson = (open, records, rules) =>
  records.flatMap((record) => {
    const own = rules.filter((r) => rulesOf(record).includes(r.id));
    return record.seen.flatMap(({ app, at, print, rules: saw }) => {
      if (app !== open.app.id || print || !own.length) return [];
      const answers = own.map((rule) => askRule(open, rule, at));
      const why = answers.find((a) => typeof a === "string") ?? "";
      if (!why && own.some((r) => saw?.includes(r.id))) return [];
      return [{ at, id: record.id, saw: record.saw, why: String(why) }];
    });
  });

/** @type {(call: Call) => Promise<number>} */
export async function news(call) {
  const { cwd, args, options, ledger, cmd } = call;
  if (!args[0]) throw new Stop("news needs an app", 2);
  const open = openApp(appOf(ledger, args[0]));
  const { app, aurora } = open;
  const { rules, problems } = options.rules
    ? await loadRules(resolve(cwd, options.rules))
    : { rules: SHIPPED, problems: [] };
  if (problems[0]) throw new Stop(`${problems[0].file}: ${problems[0].why}`);
  const installed = [...open.read(open.files(INSTALLED)).values()].join("\n");
  const isKnown = (/** @type {{ id: string }} */ { id }) =>
    new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(installed);
  const all = findingsIn(open, rules);
  const too = all.filter((f) => !isKnown(f));
  const landed = ledger.records.filter((r) => r.state === "landed");
  // a rule or a note alone changes nothing in a component
  const remove = landed
    .filter(
      (r) =>
        r.verdict === "fixed-in" || r.to.some((t) => /^(?:pr|issue):/.test(t)),
    )
    .flatMap(({ id, saw, why, landed, seen }) => {
      const prints = new Set(
        seen.flatMap((s) => (s.app === app.id && s.print) || []),
      );
      return [...prints]
        .flatMap((print) => tracesOf(open, print))
        .map((place) => ({ ...place, id, saw, why, landed }));
    });
  const look = leftToAPerson(open, landed, rules);
  const solved = solve(call, rules);
  const upgrade = (/** @type {string} */ landed) =>
    aurora && isOlder(aurora, landed)
      ? ` (the app has ${aurora}: upgrade first)`
      : "";
  const text = [
    `# News for ${app.id}`,
    `Read at ${app.ref} (${open.sha.slice(0, 8)}), Aurora ${aurora || "unknown"}. ${rules.length} rule(s), ${rules.filter((r) => !isKnown(r)).length} of them new to the app. What the app repairs leaves these lists once it is on ${app.ref}.`,
    "## Found by rules this app does not have yet",
    too.map((f) => `- ${f.path}:${f.line} ${f.id} ${f.message}`).join("\n") ||
      "Nothing found.",
    ...(rules.some((r) => isBlind(open, r.id))
      ? [`old-token: ${NO_LIST}.`]
      : []),
    ...(open.one(`${INSTALLED}/check-screen.mjs`) === undefined
      ? []
      : [
          `The app's own check-screen shows about ${all.length - too.length} more: \`node ${INSTALLED}/check-screen.mjs ${app.src}\`.`,
        ]),
    "## You can delete this",
    remove
      .map(
        (r) =>
          `- ${r.path}:${r.line} landed in ${r.landed}${upgrade(r.landed)}: ${r.saw} -> ${r.why} (${r.id})`,
      )
      .join("\n") || "Nothing yet.",
    ...(look.length
      ? [
          "## Look yourself: no rule sees these",
          look
            .map(
              (l) => `- ${l.at || "(no place)"}: ${l.why || l.saw} (${l.id})`,
            )
            .join("\n"),
        ]
      : []),
  ].join("\n\n");
  const file = join(ledger.dir, "news", `${app.id}.md`);
  writeAtomic(file, `${text}\n`);
  if (options.json)
    return asJson({
      ...{ app: app.id, ref: app.ref, aurora, too, remove, look },
      shownByItsOwn: all.length - too.length,
      solved: solved.map((r) => r.id),
      next: afterwards(call),
    });
  console.log(`${text}\n`);
  for (const r of solved)
    console.log(`Solved, no app has it any more: ${r.id}  ${r.saw}`);
  console.log(`Written to ${file}. The lists are work in the app; once it is
on ${app.ref}, ${cmd(`news ${app.id}`)} looks again.`);
  return done(afterwards(call));
}
