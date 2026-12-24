/**
 * `learn news`: the way back to an app. The faults that newer rules than its
 * own find in it, what a release made needless, and every place of a landed
 * learning that nobody closed yet, with what can be seen there. It changes no
 * record: that a fault is gone is said by whoever looked, with `learn close`.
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
  Stop,
  writeAtomic,
} from "./ledger.mjs";
import { SKILL_NOTES, tracesOf } from "./scan.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Learning} Learning */
/** @typedef {import("./ledger.mjs").Ledger} Ledger */
/** @typedef {import("./ledger.mjs").OpenApp} OpenApp */
/** @typedef {import("./ledger.mjs").Sighting} Sighting */
/** @typedef {import("../../aurora-building-screens/scripts/screen-rules.mjs").ScreenRule} ScreenRule */

/** Where an app keeps its installed copy of the rules. */
const INSTALLED = ".claude/skills/aurora-building-screens/scripts";

/** @type {(open: OpenApp, rules: readonly ScreenRule[]) => { path: string, line: number, id: string, message: string }[]} */
export const findingsIn = ({ sources, oldNames }, rules) =>
  [...sources].flatMap(([path, text]) =>
    findings(readScreen(text, path, oldNames), rules).map((f) => ({
      path,
      ...f,
    })),
  );

const NO_LIST = "the app has no list of old token names installed";
export const isBlind = (
  /** @type {OpenApp} */ open,
  /** @type {string} */ id,
) => id === "old-token" && !open.oldNames;

/** @type {(open: OpenApp, rule: ScreenRule, at: string, commit?: string) => string | { line: number, from: number, to: number }[]} what the rule finds in the file of a place, with the lines of the tag around it, or why it could not look */
export function askRule(open, rule, at, commit) {
  const { path } = placeOf(at);
  if (isBlind(open, rule.id)) return `not checked: ${NO_LIST}`;
  const text = open.one(path, commit);
  if (text === undefined) return "there is no such file";
  const file = readScreen(text, path, open.oldNames);
  const tags = file
    .tags()
    .map((t) => [t.index, t.index + t.tag.length].map((i) => lineAt(text, i)));
  return findings(file, [rule]).map(({ line }) => {
    const around = tags.filter(([a = 0, b = 0]) => a <= line && line <= b);
    const lines = [line, ...around.flat()];
    return { line, from: Math.min(...lines), to: Math.max(...lines) };
  });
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
        answer.some(({ from, to }) => from <= line && line <= to);
      if (isSeen) s.rules = [...(s.rules ?? []), rule.id];
      const why = typeof answer === "string" ? `: ${answer}` : "";
      return isSeen
        ? []
        : [`${rule.id} does not see ${s.app} ${s.at || "(no place)"}${why}`];
    }),
  );
}

/** Whether a component was repaired, so that its workarounds can go. */
export const isRepaired = (/** @type {Learning} */ { verdict, to }) =>
  verdict === "fixed-in" ||
  (/\bpr:/.test(to.join()) && !/\b(?:rule|note):/.test(to.join()));

/** @type {(open: OpenApp, record: Learning, seen: Sighting, rules: readonly ScreenRule[]) => string} what can be seen at the place of a sighting, in a few words */
function evidenceOf(open, record, { at, from, rules: saw }, rules) {
  const { path } = placeOf(at);
  const kind = from === "repeat" ? "override" : from;
  const traces = tracesOf(open, record).filter((t) => t.what === kind);
  const trace = traces.find((t) => t.path === path) ?? traces[0];
  const where = trace?.path === path ? "" : ` in ${trace?.path}`;
  const isGone = path && open.one(path) === undefined;
  const ofRules = rulesOf(record).map((id) => {
    const rule = rules.find((r) => r.id === id);
    if (!rule) return `not checked: no rule ${id} here`;
    if (!saw?.includes(id)) return `${id} never saw this place`;
    if (isGone) {
      const [now] = findingsIn(open, [rule]);
      return now ? `${id} finds it at ${now.path}:${now.line}` : "";
    }
    const answer = askRule(open, rule, at);
    if (typeof answer === "string") return answer;
    return `${id} ${answer.length ? "still finds it" : "finds nothing there any more"}`;
  });
  return [
    ...(trace ? [`the ${kind} still stands${where}`] : []),
    ...(isGone ? ["no such file any more"] : []),
    ...ofRules.filter(Boolean),
  ].join(", ");
}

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
  const landed = ledger.records.filter(
    (r) => r.state === "landed" && r.seen.some((s) => s.app === app.id),
  );
  const told = (/** @type {Learning} */ { id, saw, why, landed }) => ({
    ...{ id, saw, why, landed },
  });
  const remove = landed
    .filter(isRepaired)
    .flatMap((r) => tracesOf(open, r).map((t) => ({ ...t, ...told(r) })));
  const look = landed
    .filter((r) => !remove.some(({ id }) => id === r.id))
    .flatMap((r) =>
      r.seen
        .filter((s) => s.app === app.id && !s.closed)
        .map((s) => ({
          ...{ at: s.at, ...told(r) },
          evidence: evidenceOf(open, r, s, rules),
        })),
    );
  const since = (/** @type {string} */ landed) =>
    aurora && isOlder(aurora, landed)
      ? `${landed} (the app has ${aurora}: upgrade first)`
      : landed;
  /** @type {(at: string, r: ReturnType<typeof told>) => string} */
  const line = (at, { id, saw, why, landed }) =>
    `- ${at || "(no place)"} landed in ${since(landed)}: ${saw} -> ${why} (${id})`;
  // an app's notes on skills are many, and all in one file
  const isNote = (/** @type {{ at: string }} */ { at }) =>
    placeOf(at).path === SKILL_NOTES;
  const lineOf = (/** @type {{ at: string }} */ { at }) => placeOf(at).line;
  const notes = look.filter(isNote).sort((a, b) => lineOf(a) - lineOf(b));
  const versions = [...new Set(notes.map((n) => n.landed))].map((version) => {
    const same = notes.filter((n) => n.landed === version);
    const lines = same.map((n) => `line ${lineOf(n)} (${n.id})`);
    return `- ${SKILL_NOTES}: answered in ${since(version)}: ${[...new Set(lines)].join(", ")}`;
  });
  const places = look
    .filter((l) => !isNote(l))
    .map((l) => line(l.at, l) + (l.evidence && `; ${l.evidence}`));
  const text = [
    `# News for ${app.id}`,
    `Read at ${app.ref} (${open.sha.slice(0, 8)}), Aurora ${aurora || "unknown"}. ${rules.length} rule(s), ${rules.filter((r) => !isKnown(r)).length} of them new to the app. What the app repairs leaves the first two lists once it is on ${app.ref}; a line of the third leaves when somebody closes it.`,
    "## Found by rules this app does not have yet",
    too.map((f) => `- ${f.path}:${f.line} ${f.id} ${f.message}`).join("\n") ||
      "Nothing found.",
    ...(rules.some((r) => isBlind(open, r.id))
      ? [`old-token: not checked, ${NO_LIST}.`]
      : []),
    ...(open.one(`${INSTALLED}/check-screen.mjs`) === undefined
      ? []
      : [
          `The app's own check-screen shows about ${all.length - too.length} more: \`node ${INSTALLED}/check-screen.mjs ${app.src}\`.`,
        ]),
    "## You can delete this",
    remove.map((r) => line(`${r.path}:${r.line}`, r)).join("\n") ||
      "Nothing yet.",
    "## Look, then close",
    ...(look.length
      ? [
          [...places, ...versions].join("\n"),
          `Gone at every place of an id: ${cmd(`close <id> --app ${app.id} --why "<what you looked at>"`)}`,
        ]
      : ["Nothing open."]),
  ].join("\n\n");
  const file = join(ledger.dir, "news", `${app.id}.md`);
  writeAtomic(file, `${text}\n`);
  if (options.json)
    return asJson({
      ...{ app: app.id, ref: app.ref, aurora, too, remove, look },
      shownByItsOwn: all.length - too.length,
      next: afterwards(call),
    });
  console.log(`${text}\n`);
  console.log(`Written to ${file}. The lists are work in the app; once it is
on ${app.ref}, ${cmd(`news ${app.id}`)} looks again.`);
  return done(afterwards(call));
}
