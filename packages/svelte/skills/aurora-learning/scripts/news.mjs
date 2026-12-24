/**
 * `learn news`: the way back to an app. The faults that newer rules than its
 * own find in it, and the workarounds a release made needless. A learning
 * whose marker and rule find nothing any more, in any app, is solved; one with
 * neither is solved when every app that saw it runs the version that has it.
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
  mergedInto,
  openApp,
  save,
  Stop,
  writeAtomic,
} from "./ledger.mjs";
import { markersOf } from "./scan.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Ledger} Ledger */
/** @typedef {import("./ledger.mjs").Learning} Learning */
/** @typedef {import("./ledger.mjs").OpenApp} OpenApp */
/** @typedef {import("../../aurora-building-screens/scripts/screen-rules.mjs").ScreenRule} ScreenRule */

/** Where an app keeps its installed copy of the rules. */
const INSTALLED = ".claude/skills/aurora-building-screens/scripts";

/** @type {(open: OpenApp, rules: readonly ScreenRule[]) => { path: string, line: number, id: string, message: string }[]} */
const findingsIn = ({ sources }, rules) =>
  [...sources].flatMap(([path, text]) =>
    findings(readScreen(text, path), rules).map((f) => ({ path, ...f })),
  );

/** @type {(ledger: Ledger, record: Learning) => string[]} its markers, those of merged records too */
const markerPrints = (ledger, record) =>
  ledger.records
    .filter((r) => mergedInto(ledger, r) === record)
    .map((r) => r.print)
    .filter((p) => p.startsWith("marker:"));

/** @type {(call: Call, rules: readonly ScreenRule[]) => Learning[]} */
function solve({ ledger, now }, rules) {
  const landed = ledger.records.filter((r) => r.state === "landed");
  if (!landed.length) return [];
  const apps = ledger.apps.map(openApp);
  const markers = new Set(apps.flatMap((o) => [...markersOf(o).keys()]));
  return landed.filter((record) => {
    const prints = markerPrints(ledger, record);
    const ids = record.to.flatMap((t) => /^rule:(.*)/.exec(t)?.[1] ?? []);
    const own = rules.filter((r) => ids.includes(r.id));
    if (own.length < ids.length) return false;
    if (prints.some((p) => markers.has(p))) return false;
    const sighted = apps.filter((o) =>
      record.seen.some((s) => s.app === o.app.id),
    );
    if (sighted.some((o) => findingsIn(o, own).length)) return false;
    // nothing a script could look for: the version has to answer
    const arrived = (/** @type {OpenApp} */ { aurora }) =>
      aurora !== "" && !isOlder(aurora, record.landed);
    if (!prints.length && !ids.length && !sighted.every(arrived)) return false;
    record.state = "solved";
    record.log.push({ at: now, did: "solved" });
    save(ledger, record);
    return true;
  });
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
  const markers = markersOf(open);
  const remove = ledger.records
    .filter((r) => r.state === "landed")
    .flatMap((record) => {
      const { id, saw, landed } = record;
      return markerPrints(ledger, record)
        .flatMap((print) => markers.get(print) ?? [])
        .map((m) => ({ path: m.path, line: m.marker.line, id, saw, landed }));
    });
  const solved = solve(call, rules);
  const upgrade = (/** @type {string} */ landed) =>
    aurora && isOlder(aurora, landed)
      ? ` (the app has ${aurora}: upgrade first)`
      : "";
  const text = [
    `# News for ${app.id}`,
    `Read at ${app.ref} (${open.sha.slice(0, 8)}), Aurora ${aurora || "unknown"}. ${rules.length} rule(s), ${rules.filter((r) => !isKnown(r)).length} of them new to the app.`,
    "## You have this too",
    too.map((f) => `- ${f.path}:${f.line} ${f.id} ${f.message}`).join("\n") ||
      "Nothing found.",
    `The app's own check-screen shows ${all.length - too.length} more: \`node ${INSTALLED}/check-screen.mjs ${app.src}\`.`,
    "## You can delete this",
    remove
      .map(
        (r) =>
          `- ${r.path}:${r.line} landed in ${r.landed}${upgrade(r.landed)}: ${r.saw} (${r.id})`,
      )
      .join("\n") || "Nothing yet.",
    "## New for you",
    "What a release offers and this app has not taken: `pnpm exec aurora-upgrade offers --json`, in the app.",
  ].join("\n\n");
  const file = join(ledger.dir, "news", `${app.id}.md`);
  writeAtomic(file, `${text}\n`);
  if (options.json)
    return asJson({
      ...{ app: app.id, ref: app.ref, aurora, too, remove },
      shownByItsOwn: all.length - too.length,
      solved: solved.map((r) => r.id),
      next: afterwards(call),
    });
  console.log(`${text}\n`);
  for (const r of solved)
    console.log(`Solved, no app has it any more: ${r.id}  ${r.saw}`);
  console.log(`Written to ${file}. The lists are work in the app; once it is
committed there, ${cmd(`news ${app.id}`)} looks again.`);
  return done(afterwards(call));
}
