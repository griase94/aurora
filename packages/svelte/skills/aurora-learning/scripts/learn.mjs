#!/usr/bin/env node
/**
 * learn: keeps what apps learned about Aurora in one private folder, the
 * ledger, and carries it back to them. Plain Node, no dependencies.
 *
 *   pnpm exec aurora-skills learn <command>      (from anywhere)
 *
 * This file holds the commands on single records. Beside it: ledger.mjs (the
 * records, the apps at their refs), scan.mjs, evidence.mjs (`next`), news.mjs
 * and leak.mjs. It writes into the ledger only and leaves committing to the
 * caller. Nothing is filtered away in silence: what a command leaves out it
 * counts, and what was turned down stays with its reason.
 *
 * Every command ends with a line `Next:` (with `--json`: a key `next`). Exit
 * codes: 0 done, 1 a check failed or a verdict was refused, 2 a usage error.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { SHIPPED } from "../../aurora-building-screens/scripts/screen-rules.mjs";
import {
  isSkill,
  next,
  readIssues,
  refreshIssues,
  similarTo,
} from "./evidence.mjs";
import { leak } from "./leak.mjs";
import {
  addSightings,
  afterwards,
  AGAIN,
  appOf,
  appsOf,
  asJson,
  backToNew,
  done,
  fileOf,
  fingerprint,
  git,
  heavier,
  IMPACTS,
  isOlder,
  isSeenSince,
  isSentence,
  isVersionOrNone,
  KEBAB,
  keptOf,
  KINDS,
  LENGTH,
  newestSeen,
  newRecord,
  newSince,
  oneLine,
  openApp,
  placeOf,
  quoted,
  readLedger,
  recordOf,
  REOPENED,
  REPEATED_IN,
  save,
  SOURCES,
  STATES,
  Stop,
  TARGET,
  VERDICTS,
  VERSION,
  withPrint,
} from "./ledger.mjs";
import {
  askRule,
  askRules,
  findingsIn,
  isBlind,
  isRepaired,
  news,
  rulesOf,
} from "./news.mjs";
import { scan, tracesOf } from "./scan.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Learning} Learning */
/** @typedef {import("./ledger.mjs").Ledger} Ledger */

const USAGE = `Usage: aurora-skills learn <command> [--ledger <folder>]

  add --part <name> --saw <text> --app <id> [--right <text>]
      [--at <file:line[@commit]>]
      [--from ${SOURCES.join("|")}]
      [--impact look|blocks|loses-input] [--aurora <version>]
                             write one learning down, or a second sighting;
                             new words need --right
  scan --app <id> | --all [--dry]
                             markers, skill notes and repeated overrides
  next [--json]              the learning to judge first, with its evidence
  judge <id> <verdict> --why <sentence> [--of <proof>] [--kind <kind>]
      [--part <name>]        the part, where the record names a wrong one
                             ${VERDICTS.join(", ")}
  reopen <id> --why <sentence>
                             a dropped, landed or solved one goes back to new,
                             and its closed places are open again
  promoted                   the kept ones: to draft, and on their way
  land <id> --to <target>… [--in <version>]
                             where it went, and the version that has it
  news <app> [--rules <folder>] [--json]
                             what newer rules find in this app, what it can
                             delete, and what waits for somebody to look
  close <id>… --app <app> --why <what you looked at>
                             the fault is gone in this app; closed in every
                             app that saw it, the learning is solved
  status [--json]            the learnings by state, and why some were dropped
  stats [--json]             how the loop itself does
  leak <file|->              private names in a text or a diff, every line of it

The ledger is the folder with ledger.json: --ledger, or AURORA_LEDGER.`;

/** @type {(call: Call) => string} the sentence a decision needs */
function reasonOf({ options }) {
  const why = oneLine(options.why ?? "");
  if (/<[^<>]+>/.test(why))
    throw new Stop(
      "--why holds a placeholder: write the sentence, and names without < and >",
    );
  if (isSentence(why)) return why;
  throw new Stop(`--why is missing or longer than ${LENGTH} characters`);
}

/** @type {(ledger: Ledger, record: Learning, version: string) => string} released is what the library's clone has a tag for */
function releasedVersion(ledger, record, version) {
  const bare = version.replace(/^v/, "");
  const tag = `refs/tags/v${bare}`;
  if (
    !VERSION.test(bare) ||
    !git(ledger.library, ["rev-parse", "--verify", "-q", tag]).ok
  )
    throw new Stop(
      `the library's clone has no tag v${bare}: not released, or fetch its tags`,
    );
  const newest = newestSeen(record);
  if (newest && !isOlder(newest, bare))
    throw new Stop(
      `it was seen in ${newest}, so ${bare} did not fix it: name a later version`,
    );
  return bare;
}

/** @type {(call: Call) => number} */
function add(call) {
  const { now, options, ledger, cmd } = call;
  const missing = ["part", "saw", "app"].filter((k) => !options[k]);
  if (missing.length) throw new Stop(`add needs --${missing.join(", --")}`, 2);
  const app = appOf(ledger, options.app);
  const { part, at = "", from = "review", impact = "" } = options;
  const [saw, right] = [oneLine(options.saw), oneLine(options.right ?? "")];
  const open = openApp(app);
  const { path, commit } = placeOf(at);
  /** @type {[string, boolean, string][]} */
  const checks = [
    ["part", KEBAB.test(part), "lower case words with hyphens"],
    ["saw", isSentence(saw), `at most ${LENGTH} characters`],
    ["right", !right || isSentence(right), `at most ${LENGTH} characters`],
    ["impact", IMPACTS.includes(impact), IMPACTS.join(" ")],
    ["from", SOURCES.includes(from), SOURCES.join(" ")],
    [
      "aurora",
      isVersionOrNone(options.aurora ?? ""),
      "a version such as 1.2.3",
    ],
    [
      "at",
      !/^[\\/]|^\w:[\\/]|(?:^|[\\/])\.\.?(?:[\\/]|$)/.test(at),
      "a path from the app's root",
    ],
  ];
  for (const [field, ok, want] of checks)
    if (!ok) throw new Stop(`--${field} is not valid: ${want}`);
  if (path && open.one(path, commit) === undefined)
    throw new Stop(
      `app ${app.id} has no file ${path} at ${commit ?? app.ref}. It stood there in another commit: name that one, --at <file>:<line>@<commit>`,
    );
  const aurora = options.aurora ?? open.auroraAt(commit);
  console.log(
    `Aurora ${aurora || "unknown"}, ${options.aurora ? "as given" : `read at ${commit ?? app.ref}`}. Another version: --aurora`,
  );
  const place = path ? { commit: commit ?? open.sha } : {};
  const seen = [{ app: app.id, at, aurora, from, ...place }];
  const print = fingerprint(part, saw);
  const same = withPrint(ledger, print);
  if (!same) {
    if (!right) throw new Stop("new words need --right too", 2);
    const found = { print, part, saw, right, impact, seen };
    const record = newRecord(ledger, found, now);
    save(ledger, record);
    console.log(`Added ${record.id}: ${part}: ${saw}`);
    const alike = similarTo(
      record,
      ledger.records.filter((r) => r.state !== "dropped"),
    );
    if (alike.length) console.log("Tells one of these the same?");
    for (const r of alike)
      console.log(
        `  ${r.id}  ${r.part}  ${r.state}: ${r.saw}\n    ${cmd(`judge ${record.id} same-as --of ${r.id} --why "<one sentence>"`)}`,
      );
    return done(afterwards(call));
  }
  const { id, landed } = same;
  const isKnown = same.seen.some((s) => s.app === app.id);
  if (!isKnown) same.impact = heavier(same.impact, impact);
  if (same.state === "dropped") {
    if (!isKnown) {
      addSightings(same, seen, now);
      save(ledger, same);
    }
    console.log(`${id} says this already and was dropped: ${same.why}
${isKnown ? "" : `Added the sighting: ${app.id} had not seen it. `}It stays dropped. Seen in a new light: ${cmd(`reopen ${id} --why "<one sentence>"`)}`);
    return done(afterwards(call));
  }
  const { added, reopened } = addSightings(same, seen, now);
  if (!added) {
    console.log(`${id} has this sighting already. Nothing changed.`);
    return done(afterwards(call));
  }
  same.impact = heavier(same.impact, impact);
  askRules(ledger, same, rulesOf(same));
  save(ledger, same);
  console.log(
    `${id} says this already: added the sighting (${same.seen.length} in ${appsOf(same)} app(s)).`,
  );
  if (reopened)
    console.log(`It had landed in ${landed}: ${AGAIN}, so it is new again.`);
  else if (landed)
    console.log(
      `It landed in ${landed}, and the app has ${aurora}: the upgrade brings it.`,
    );
  return done(afterwards(call));
}

/** @type {(id: string) => import("../../aurora-building-screens/scripts/screen-rules.mjs").ScreenRule} */
function ruleOf(id) {
  const rule = SHIPPED.find((r) => r.id === id);
  if (rule) return rule;
  const ids = SHIPPED.map((r) => r.id).join(", ");
  throw new Stop(`there is no rule ${id}; there are: ${ids}`);
}

/**
 * Every verdict brings its proof, and the proof must exist. Returns what the
 * verdict sets on the record.
 * @type {Record<string, (call: Call, record: Learning, of: string, part: string) => { state: string, to?: string, landed?: string }>}
 */
const PROOFS = {
  new({ options }) {
    if (!options.kind) throw new Stop(`--kind is missing: ${KINDS.join(", ")}`);
    return { state: "kept" };
  },
  issue({ ledger }, _, of) {
    const number = of.replace(/^#/, "");
    const issues = readIssues(ledger);
    if (!issues?.some((i) => String(i.number) === number))
      throw new Stop(
        `${issues ? `issues.json has no issue ${number}` : "there is no issues.json"}; get a fresh one: ${refreshIssues(ledger)}`,
      );
    return { state: "kept", to: `issue:${number}` };
  },
  "already-rule"({ ledger }, record, of) {
    ruleOf(of);
    const unseen = askRules(ledger, record, [of]).join("\n  ");
    if (!record.seen.some((s) => s.rules?.includes(of)))
      throw new Stop(`the rule does not find this fault:\n  ${unseen}`);
    if (unseen) console.log(`Not proven at every place:\n  ${unseen}`);
    return { state: "kept", to: `rule:${of}` };
  },
  "fixed-in"({ ledger }, record, of) {
    return { state: "landed", landed: releasedVersion(ledger, record, of) };
  },
  "app-only"({ ledger }, record, _, part) {
    if ([part, record.part].some((p) => isSkill(ledger, p)))
      throw new Stop(
        "a fault in a skill meets every app that has the skill: it is not app-only",
      );
    return { state: "dropped" };
  },
  "same-as"({ ledger, now }, record, of) {
    const other = recordOf(ledger, of);
    if (other === record) throw new Stop("that is the learning itself");
    const files = new Set(other.seen.map(fileOf));
    const shared = new Set(record.seen.map(fileOf).filter((f) => files.has(f)));
    if (
      [other, record].every((r) => r.print.startsWith("repeat:")) &&
      shared.size < REPEATED_IN
    )
      throw new Stop(
        `these overrides are not in the same places: ${shared.size} shared file(s), ${REPEATED_IN} make them one`,
      );
    if (other.state === "dropped")
      throw new Stop(`${of} is dropped itself: ${other.why}`);
    addSightings(other, record.seen, now);
    other.impact = heavier(other.impact, record.impact);
    other.to = [...new Set([...other.to, ...record.to])];
    askRules(ledger, other, rulesOf(other));
    save(ledger, other);
    return { state: "dropped", to: `learning:${of}` };
  },
};

/** @type {(call: Call) => number} */
function judge(call) {
  const { now, args, options, ledger } = call;
  const [id, verdict = ""] = args;
  const prove = PROOFS[verdict];
  if (!prove)
    throw new Stop(`judge needs an id and one of: ${VERDICTS.join(", ")}`, 2);
  const record = recordOf(ledger, id);
  if (!["new", "kept"].includes(record.state))
    throw new Stop(`${id} is ${record.state} already`);
  const why = reasonOf(call);
  const { of = "", kind = record.kind, part = record.part } = options;
  if (!KEBAB.test(part))
    throw new Stop("--part is not valid: lower case words with hyphens");
  if (kind && !KINDS.includes(kind))
    throw new Stop(`--kind is one of ${KINDS.join(", ")}`);
  if (!of && !["new", "app-only"].includes(verdict))
    throw new Stop(`${verdict} needs its proof: --of is missing`);
  // the target of the judgement before goes with it
  const before = record.log.findLast((e) => e.did.startsWith("judged "));
  const [, target = ""] =
    /^judged (?:issue #?|already-rule )(.+)$/.exec(before?.did ?? "") ?? [];
  record.to = record.to.filter(
    (t) => t !== `issue:${target}` && t !== `rule:${target}`,
  );
  const { state, to, landed = "" } = prove(call, record, of, part);
  if (to) record.to = [...new Set([...record.to, to])];
  Object.assign(record, { state, verdict, why, kind, part, landed });
  const did = `${verdict} ${landed || of}`.trim();
  record.log.push({ at: now, did: `judged ${did}` });
  save(ledger, record);
  console.log(`${id}: ${did}, now ${state}.`);
  return done(afterwards(call));
}

/** @type {(call: Call) => number} */
function reopen(call) {
  const { now, args, ledger } = call;
  const record = recordOf(ledger, args[0]);
  if (["new", "kept"].includes(record.state))
    throw new Stop(`${record.id} is ${record.state}, not closed: judge it`);
  const why = reasonOf(call);
  // the reason it was closed for stays readable
  const was = [record.verdict, record.landed, ...record.to].filter(Boolean);
  record.log.push({ at: now, did: `was ${was.join(" ")}: ${record.why}` });
  backToNew(record, `${REOPENED}${why}`, now);
  for (const s of record.seen) {
    delete s.rules;
    delete s.closed;
  }
  Object.assign(record, { to: [], why: "" });
  save(ledger, record);
  console.log(`${record.id} is new again: ${record.part}: ${record.saw}`);
  return done(afterwards(call));
}

/** @type {(open: import("./ledger.mjs").OpenApp, record: Learning) => string[]} the places where a fault can be seen to stand in an app */
function standsAt(open, record) {
  const own = SHIPPED.filter((r) => rulesOf(record).includes(r.id));
  const hits = record.seen.flatMap(({ app, at, rules: saw }) =>
    own.flatMap((rule) => {
      if (app !== open.app.id || !saw?.includes(rule.id)) return [];
      const { path } = placeOf(at);
      const answer = askRule(open, rule, at);
      // the file may have moved with its fault
      const places = Array.isArray(answer)
        ? answer.map(({ line }) => ({ path, line }))
        : findingsIn(open, [rule]);
      return places.map((p) => `${p.path}:${p.line} (${rule.id})`);
    }),
  );
  const traces = tracesOf(open, record);
  return [
    ...traces.map(({ path, line, what }) => `${path}:${line} (${what})`),
    ...new Set(hits),
  ];
}

/**
 * Somebody looked: the fault is gone in this app. Refuses for all ids when
 * one of them can be seen to stand there still.
 * @type {(call: Call) => number}
 */
function close(call) {
  const { now, args, options, ledger } = call;
  if (!args.length || !options.app)
    throw new Stop("close needs an id and --app <app>", 2);
  const app = appOf(ledger, options.app);
  const why = reasonOf(call);
  const records = [...new Set(args)].map((id) => recordOf(ledger, id));
  const openIn = (/** @type {Learning} */ r) =>
    r.seen.filter((s) => s.app === app.id && !s.closed);
  const refused = records.flatMap((r) => {
    if (r.state !== "landed")
      return [`${r.id} is ${r.state}: only a landed one is closed`];
    if (!r.seen.some((s) => s.app === app.id))
      return [`${r.id} was not seen in ${app.id}`];
    if (!openIn(r).length) return [`${r.id} is closed in ${app.id} already`];
    const places = standsAt(openApp(app), r);
    return places.length
      ? [`${r.id} still stands in ${app.id}: ${places.join(", ")}`]
      : [];
  });
  if (refused.length)
    throw new Stop(`nothing was closed:\n  ${refused.join("\n  ")}`);
  for (const record of records) {
    for (const s of openIn(record)) s.closed = why;
    record.log.push({ at: now, did: `closed in ${app.id}` });
    const left = new Set(record.seen.flatMap((s) => (s.closed ? [] : s.app)));
    if (!left.size) {
      record.state = "solved";
      record.log.push({ at: now, did: "solved" });
    }
    save(ledger, record);
    for (const rule of rulesOf(record))
      if (isBlind(openApp(app), rule))
        console.log(
          `${record.id}: ${rule} was not checked, so your look counts`,
        );
    console.log(
      `${record.id}: closed in ${app.id}, ${left.size ? `still open in ${[...left].join(", ")}` : "the last app, so it is solved"}.`,
    );
  }
  return done(afterwards(call));
}

/** What was turned down and then met another app, in `promoted` and `status`. */
const SEEN_SINCE = "Turned down, and seen again since";
const seenSince = (/** @type {Ledger} */ { records }) =>
  records
    .filter(isSeenSince)
    .map(
      (r) =>
        `${r.id}  ${r.part}  in ${appsOf(r)} app(s): ${r.saw}\n    ${r.verdict}: ${r.why}`,
    );

/** @type {(call: Call) => number} */
function promoted(call) {
  const { ledger, cmd } = call;
  const { draft, going } = keptOf(ledger.records);
  const list = (
    /** @type {string} */ title,
    /** @type {Learning[]} */ records,
  ) => {
    console.log(`${title}:${records.length ? "" : "\n  none"}`);
    for (const r of records)
      console.log(`  ${r.id}  ${r.part}  ${r.kind || "(no kind)"}  ${r.impact || "impact not said"}  seen in ${appsOf(r)} app(s)
    saw:   ${r.saw}
    right: ${r.right}
    why:   ${r.why}
    to:    ${r.to.join(", ") || "nowhere yet"}`);
  };
  list("To draft", draft);
  list("Kept and on their way", going);
  const since = seenSince(ledger);
  if (since.length) console.log([`${SEEN_SINCE}:`, ...since].join("\n  "));
  const top = draft[0]?.id;
  if (!top) return done(afterwards(call));
  console.log("Draft each one, then record where it went.");
  return done(cmd(`land ${top} --to <rule|note|gap|issue|pr>:<name>`));
}

/** @type {(call: Call) => number} */
function land(call) {
  const { now, args, options, ledger, cmd } = call;
  /** @type {string[]} */
  const targets = options.to ?? [];
  if (!args[0] || (!targets.length && !options.in))
    throw new Stop("land needs an id, and --to <target> or --in <version>", 2);
  const record = recordOf(ledger, args[0]);
  if (!["kept", "landed"].includes(record.state))
    throw new Stop(`${record.id} is ${record.state}: only a kept one lands`);
  const wrong = targets.find(
    (t) => !TARGET.test(t) || t.startsWith("learning:"),
  );
  if (wrong)
    throw new Stop(
      `${wrong} is no target; write gap:<slug>, issue:<n>, rule:<id>, note:<slug>, pr:<n> or app:<id>`,
    );
  for (const t of targets) if (t.startsWith("rule:")) ruleOf(t.slice(5));
  record.to = [...new Set([...record.to, ...targets])];
  const unseen = askRules(ledger, record, rulesOf(record));
  if (!record.to.length) throw new Stop("--to is missing: say what landed");
  let did = `goes to ${targets.join(", ")}`;
  if (options.in) {
    record.landed = releasedVersion(ledger, record, options.in);
    record.state = "landed";
    did = `landed in ${record.landed}`;
  }
  record.log.push({ at: now, did });
  save(ledger, record);
  console.log(`${record.id}: ${did}. It has: ${record.to.join(", ")}.`);
  if (unseen.length)
    console.log(`Not proven at every place:\n  ${unseen.join("\n  ")}`);
  if (options.in && !isRepaired(record))
    console.log(
      "`news` will offer nothing for deletion: `--to pr:<n>`, with no rule: or note: beside it, says that a component was repaired.",
    );
  return done(
    options.in ? cmd(`news ${record.seen[0]?.app}`) : afterwards(call),
  );
}

/** @type {(call: Call) => number} */
function status(call) {
  const { options, ledger, cmd } = call;
  const by = STATES.map((state) => ({
    state,
    records: ledger.records.filter((r) => r.state === state),
  }));
  const dropped = by.find((b) => b.state === "dropped")?.records ?? [];
  if (options.json)
    return asJson({
      ...Object.fromEntries(
        by.map((b) => [b.state, b.records.map((r) => r.id)]),
      ),
      why: Object.fromEntries(dropped.map((r) => [r.id, r.why])),
      seenSince: dropped.filter(isSeenSince).map((r) => r.id),
      next: afterwards(call),
    });
  for (const { state, records } of by) {
    console.log(`${state}:${records.length ? "" : " none"}`);
    for (const r of records)
      console.log(
        `  ${r.id}  ${r.part}  ${r.saw.slice(0, 80)}${state === "dropped" ? `\n    ${r.verdict}: ${r.why}` : ""}`,
      );
  }
  if (dropped.length)
    console.log(
      `One comes back with ${cmd('reopen <id> --why "<one sentence>"')}`,
    );
  const since = seenSince(ledger);
  if (since.length) console.log([`${SEEN_SINCE}:`, ...since].join("\n  "));
  return done(afterwards(call));
}

/** @type {(from: string, to: string) => number} */
const daysBetween = (from, to) =>
  (Date.parse(to) - Date.parse(from)) / (24 * 60 * 60 * 1000);
/** @type {(values: number[]) => string} */
function medianDays(values) {
  const v = values.toSorted((a, b) => a - b);
  const at = (/** @type {number} */ i) => v[Math.floor(i)] ?? 0;
  const middle = (at((v.length - 1) / 2) + at(v.length / 2)) / 2;
  return v.length ? `${Math.round(middle * 10) / 10} days` : "none yet";
}

/** @type {(call: Call) => number} */
function stats(call) {
  const { now, options, ledger } = call;
  /** @type {Record<string, { judged: number, kept: number }>} */
  const signals = {};
  /** @type {Record<string, number>} */
  const skills = {};
  /** @type {number[]} */
  const toLanded = [];
  /** @type {number[]} */
  const toSolved = [];
  let seenAgain = 0;
  for (const r of ledger.records) {
    seenAgain += r.log.filter((e) => e.did.startsWith(AGAIN)).length;
    // a duplicate says nothing about the signal that found it
    if (r.verdict && r.verdict !== "same-as") {
      const s = (signals[r.seen[0]?.from ?? ""] ??= { judged: 0, kept: 0 });
      s.judged++;
      if (r.state !== "dropped") s.kept++;
    }
    if (r.kind === "skill" && ["new", "kept"].includes(r.state))
      skills[r.part] = (skills[r.part] ?? 0) + 1;
    const when = (/** @type {RegExp} */ did) =>
      r.log.findLast((e) => did.test(e.did))?.at;
    const landed = when(/^landed in /);
    const fixed = landed ?? when(/^judged fixed-in /);
    const solved = when(/^solved$/);
    if (landed) toLanded.push(daysBetween(r.log[0]?.at ?? landed, landed));
    if (fixed && solved) toSolved.push(daysBetween(fixed, solved));
  }
  const waits = ledger.records
    .filter((r) => r.state === "new")
    .map((r) => daysBetween(newSince(r), now));
  const oldest = Math.floor(Math.max(0, ...waits));
  // it switches nothing off by itself: a person decides
  const limits = [
    ...(seenAgain
      ? [
          `${seenAgain} seen again after landing: turn the prose into a rule, or fix the rule`,
        ]
      : []),
    ...Object.entries(signals)
      .filter(([, s]) => s.judged >= 10 && s.kept / s.judged < 1 / 3)
      .map(
        ([from, s]) =>
          `proposal: switch the signal ${from} off, ${s.kept} of ${s.judged} were kept, under a third`,
      ),
    ...(oldest > 14 || waits.length > 30
      ? [
          `proposal: scan for markers and spoken words only, ${waits.length} are new, the oldest for ${oldest} days`,
        ]
      : []),
    ...Object.entries(skills)
      .filter(([, n]) => n > 1)
      .map(([part, n]) => `${part}: ${n} learnings: draft a skill change`),
  ];
  const measures = {
    ...{ seenAgain, signals, new: waits.length, oldestNewDays: oldest },
    newToLanded: medianDays(toLanded),
    landedToSolved: medianDays(toSolved),
    ...{ skills, limits },
  };
  if (options.json) return asJson({ ...measures, next: afterwards(call) });
  const kept = Object.entries(signals).map(
    ([from, s]) => `${from} ${s.kept}/${s.judged}`,
  );
  const open = Object.entries(skills).map(([part, n]) => `${part} ${n}`);
  console.log(`Seen again after landing: ${seenAgain}
Kept of judged, per signal: ${kept.join(", ") || "none judged yet"}
New: ${waits.length}, the oldest for ${oldest} days
From new to landed, median: ${measures.newToLanded}
From landed to solved, median: ${measures.landedToSolved}
Open per skill: ${open.join(", ") || "none"}
Over the limit: ${limits.map((l) => `\n  ${l}`).join("") || "nothing"}`);
  return done(afterwards(call));
}

const TEXT = /** @type {const} */ ({ type: "string" });
const FLAG = /** @type {const} */ ({ type: "boolean" });
const LIST = /** @type {const} */ ({ type: "string", multiple: true });
const REPORT = { part: TEXT, saw: TEXT, right: TEXT, app: TEXT, at: TEXT };
const JSON_FLAG = { json: FLAG };

/** @type {Record<string, { run: (call: Call) => number | Promise<number>, args: number, options?: Record<string, { type: "string" | "boolean", multiple?: boolean }> }>} */
const COMMANDS = {
  add: {
    run: add,
    args: 0,
    options: { ...REPORT, from: TEXT, impact: TEXT, aurora: TEXT },
  },
  scan: { run: scan, args: 0, options: { app: TEXT, all: FLAG, dry: FLAG } },
  next: { run: next, args: 0, options: JSON_FLAG },
  judge: {
    run: judge,
    args: 2,
    options: { why: TEXT, of: TEXT, kind: TEXT, part: TEXT },
  },
  reopen: { run: reopen, args: 1, options: { why: TEXT } },
  promoted: { run: promoted, args: 0 },
  land: { run: land, args: 1, options: { to: LIST, in: TEXT } },
  close: { run: close, args: Infinity, options: { app: TEXT, why: TEXT } },
  news: { run: news, args: 1, options: { rules: TEXT, ...JSON_FLAG } },
  status: { run: status, args: 0, options: JSON_FLAG },
  stats: { run: stats, args: 0, options: JSON_FLAG },
  leak: { run: leak, args: 1 },
};

/** How this script was called, so that `Next:` can be run as it stands. */
const invoked = process.argv[1] ?? "";
const direct =
  existsSync(invoked) &&
  import.meta.url === pathToFileURL(realpathSync(invoked)).href;
const SELF = direct
  ? `node ${quoted(invoked)}`
  : "pnpm exec aurora-skills learn";

/**
 * @param {string[]} argv
 * @param {string} cwd where relative paths start
 * @param {Partial<import("./ledger.mjs").Io>} io replaces the clock, the environment or the input
 * @returns {Promise<number>} the exit code
 */
export async function main(argv, cwd = process.cwd(), io = {}) {
  const [name = "", ...rest] = argv;
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  const full = {
    now: () => new Date(),
    env: process.env,
    stdin: () => readFileSync(0, "utf8"),
    ...io,
  };
  try {
    const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
    if (!command) throw new Stop(`no command ${name}\n\n${USAGE}`, 2);
    let parsed;
    try {
      parsed = parseArgs({
        args: rest,
        options: { ledger: TEXT, ...command.options },
        allowPositionals: true,
      });
    } catch (e) {
      throw new Stop(`${/** @type {Error} */ (e).message}\n\n${USAGE}`, 2);
    }
    /** @type {Record<string, any>} */
    const options = parsed.values;
    const args = parsed.positionals;
    if (args.length > command.args)
      throw new Stop(`too many arguments\n\n${USAGE}`, 2);
    const named = options.ledger ?? full.env.AURORA_LEDGER;
    if (!named)
      throw new Stop(
        "no ledger is named. Set AURORA_LEDGER to the folder with ledger.json, or add --ledger <folder>",
        2,
      );
    const dir = resolve(cwd, named);
    const suffix = options.ledger ? ` --ledger ${quoted(dir)}` : "";
    return await command.run({
      ...{ cwd, io: full, args, options, ledger: readLedger(dir) },
      now: full.now().toISOString(),
      cmd: (line) => `${SELF} ${line}${suffix}`,
    });
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(`aurora-skills learn: ${e.message}`);
    console.error(
      `Next: ${e.code === 2 ? `${SELF} --help` : "correct the command, or what the message names, and run it again"}`,
    );
    return e.code;
  }
}

if (direct)
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
