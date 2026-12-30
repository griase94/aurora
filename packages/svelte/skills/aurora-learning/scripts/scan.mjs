/**
 * `learn scan`: what an app says about Aurora without being asked. Markers of
 * workarounds first, then its notes on skills, then the classes it sets again
 * and again on the same Aurora component.
 */
import { readScreen } from "../../aurora-building-screens/scripts/screen-file.mjs";
import {
  addSightings,
  afterwards,
  AGAIN,
  appOf,
  backToNew,
  COMPONENTS,
  cut,
  done,
  fileOf,
  fingerprint,
  isCarried,
  isOlder,
  isSamePrint,
  kebab,
  lineAt,
  newRecord,
  NOT_JUDGED,
  once,
  oneLine,
  openApp,
  openLibrary,
  REPEATED_IN,
  save,
  Stop,
  withPrint,
} from "./ledger.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */
/** @typedef {import("./ledger.mjs").Found} Found */
/** @typedef {import("./ledger.mjs").Learning} Learning */
/** @typedef {import("./ledger.mjs").OpenApp} OpenApp */
/** @typedef {{ key: string, line: number, saw: string, after: string, to: string[] }} Marker `after`: the code behind its comment */

export const SKILL_NOTES = ".aurora/skill-notes.md";
/** New records of one app in one run, and how many of them are overrides. */
const MAX_NEW = 15;
const MAX_REPEATS = 5;

/** The comment around `index` without its marks, or null. */
function commentAround(
  /** @type {string} */ text,
  /** @type {number} */ index,
) {
  // whole `//` lines that follow each other are one comment
  const comments =
    /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(?:^[ \t]*\/\/.*(?:\n|$))+|(?<=\s)\/\/.*$/gm;
  for (const m of text.matchAll(comments)) {
    const end = m.index + m[0].length;
    if (m.index > index) return null;
    if (end <= index) continue;
    const bare = (/** @type {string} */ s) =>
      oneLine(
        s.replace(/^\s*(?:<!--|\/\*+|\/\/+|\*+(?!\/))|-->$|\*\/$/gm, " "),
      );
    return {
      before: bare(text.slice(m.index, index)),
      after: bare(text.slice(index, end)),
      end,
    };
  }
  return null;
}

const MARKERS = /aurora-workaround:|\bGAP:(?=\s*[A-Z][A-Z0-9]*-?\d+\b)/g;

/**
 * The workaround markers in a file. A marker stands in a comment; the same
 * word in a string, or in prose without an ID, is none.
 * @type {(text: string) => Marker[]}
 */
export function findMarkers(text) {
  return [...text.matchAll(MARKERS)].flatMap((m) => {
    const comment = commentAround(text, m.index);
    if (!comment) return [];
    // a second marker in the same comment has words of its own
    const said = (comment.after.split(MARKERS)[1] ?? "").trim();
    const line = lineAt(text, m.index);
    const after = text.slice(comment.end);
    if (m[0].startsWith("GAP")) {
      const [, key = "", lead = "", tail = ""] =
        /^([A-Z][A-Z0-9]*-?\d+)([\s:;,.()–—-]*)(.*)$/.exec(said) ?? [];
      const rest = lead.includes("(") ? tail.replace(/\)\.?$/, "") : tail;
      // `… breaks at the dot). GAP: G-1` says it before the marker
      const saw = rest.length >= 12 ? rest : comment.before || rest || key;
      return [{ key, line, saw: cut(saw), after, to: [] }];
    }
    const [ref = "", slug, url] =
      /;\s*(?:gap\s+([a-z0-9-]+)|(https?:\/\/[^\s;]+))/.exec(said) ?? [];
    const words = said
      .replace(ref, "")
      .replace(/;\s*remove when[^.;]*[.;]?/i, ".");
    const issue = /\/issues\/(\d+)/.exec(url ?? "")?.[1];
    return [
      {
        key: slug ?? url ?? `words:${kebab(words.slice(0, 60)) || "no-words"}`,
        line,
        saw: cut(words || "a workaround that does not say for what"),
        after,
        to: slug ? [`gap:${slug}`] : issue ? [`issue:${issue}`] : [],
      },
    ];
  });
}

/** Names a file imports from Aurora, with the part each belongs to. */
function auroraNames(/** @type {string} */ text) {
  /** @type {Map<string, { part: string, name: string }>} */
  const names = new Map();
  for (const [, list = "", path = ""] of text.matchAll(
    /\bimport\s+([^;"']*?)\s+from\s*["']@aurora\/svelte\/([\w./-]+)["']/g,
  ))
    for (const item of list.replace(/\*\s+as\s+/, "").split(/[{},]/)) {
      const [name = "", as = name] = item.trim().split(/\s+as\s+/);
      const part = kebab(path.split("/").at(-1) ?? "");
      if (/^[A-Z]/.test(as)) names.set(as, { part, name });
    }
  return names;
}

/** Classes every caller may set: the place and the size in its parent. */
const PLACEMENT =
  /^-?(?:(?:min-|max-)?w-|m[trblxyse]?-|flex-(?:1|auto|none)$|(?:grow|shrink)(?:-|$)|(?:basis|col|row|order|self|justify-self|place-self)-)/;
const CLASS = /^[!-]?[a-z][\w./%#(),[\]-]*$/;

/** Every class on a component of Aurora, with the first line of each file that sets it. */
const overridesOf = once((/** @type {OpenApp} */ { sources }) => {
  /** @type {Map<string, { part: string, classes: Map<string, Map<string, number>> }>} */
  const found = new Map();
  for (const [path, text] of sources) {
    const names = auroraNames(text);
    if (!names.size || !path.endsWith(".svelte")) continue;
    for (const tag of readScreen(text, path).tags()) {
      const [root = "", ...rest] = tag.name.split(".");
      const from = names.get(root);
      if (!from) continue;
      const component = [from.name, ...rest].join(".");
      /** @type {Map<string, Map<string, number>>} */
      const classes = found.get(component)?.classes ?? new Map();
      found.set(component, { part: from.part, classes });
      for (const token of tag.classes) {
        if (!CLASS.test(token) || PLACEMENT.test(token)) continue;
        const files = classes.get(token) ?? new Map();
        if (!files.has(path)) files.set(path, lineAt(text, tag.index));
        classes.set(token, files);
      }
    }
  }
  return found;
});

/**
 * The classes of a component that stand together in many files. A class keeps
 * the record it has. One without a record joins a record nobody has judged;
 * beside a judged one it is a new signal, as the verdict says nothing of it.
 * @type {(open: OpenApp, recordFor: (print: string) => Learning | undefined) => Found[]}
 */
function repeatedClasses(open, recordFor) {
  /** @type {(a?: Learning, b?: Learning) => boolean} */
  const mayJoin = (a, b) =>
    a && b ? a.id === b.id : ((a ?? b)?.state ?? "new") === "new";
  const signals = [...overridesOf(open)].flatMap(
    ([name, { part, classes }]) => {
      /** @type {{ tokens: string[], shared: string[], places: Map<string, number>, record: Learning | undefined }[]} */
      const groups = [];
      const often = [...classes]
        .filter(([, files]) => files.size >= REPEATED_IN)
        .sort((a, b) => b[1].size - a[1].size || (a[0] < b[0] ? -1 : 1));
      for (const [token, files] of often) {
        const both = (/** @type {string[]} */ shared) =>
          shared.filter((f) => files.has(f));
        const record = recordFor(`repeat:${name}:${token}`);
        const group = groups.find(
          (g) =>
            mayJoin(g.record, record) && both(g.shared).length >= REPEATED_IN,
        );
        if (group) {
          group.tokens.push(token);
          group.record ??= record;
          group.shared = both(group.shared);
          group.places = new Map([...files, ...group.places]);
        } else
          groups.push({
            tokens: [token],
            shared: [...files.keys()],
            places: files,
            record,
          });
      }
      return groups.map(({ tokens, places }) => {
        const print = `repeat:${name}:${tokens.sort().join(" ")}`;
        const what = `class${tokens.length > 1 ? "es" : ""} ${tokens.join(", ")}`;
        const saw = `<${name}> gets the ${what} in ${REPEATED_IN} or more files of one app`;
        const seen = [...places].map(([path, line]) => ({
          ...{ app: open.app.id, at: `${path}:${line}`, aurora: open.aurora },
          ...{ from: "repeat", print },
        }));
        return { print, part, saw: cut(saw), right: NOT_JUDGED, seen };
      });
    },
  );
  return signals.sort((a, b) => b.seen.length - a.seen.length);
}

/**
 * Where a marker or an override of a record still stands in an app, in
 * however few files: asked with every class the record has named, also one
 * that no longer stands with the others.
 * @type {(open: OpenApp, record: Learning) => { path: string, line: number, what: string }[]}
 */
export function tracesOf(open, { print, seen }) {
  const own = seen.flatMap((s) => (s.app === open.app.id && s.print) || []);
  const places = [...new Set([print, ...own])].flatMap((p) => {
    const [, name, tokens = ""] = /^repeat:([^:]+):(.+)$/.exec(p) ?? [];
    if (!name)
      return (markersOf(open).get(p) ?? []).map(({ path, marker }) => ({
        ...{ path, line: marker.line, what: "marker" },
      }));
    const classes = overridesOf(open).get(name)?.classes;
    return tokens
      .split(" ")
      .flatMap((t) => [...(classes?.get(t) ?? [])])
      .map(([path, line]) => ({ path, line, what: "override" }));
  });
  return [...new Map(places.map((p) => [`${p.path}:${p.line}`, p])).values()];
}

/** @type {(app: OpenApp) => { notes: Found[], unread: string[] }} the lines of an app's notes on skills */
function skillNotes({ app, one }) {
  const text = one(SKILL_NOTES) ?? "";
  /** @type {string[]} */
  const unread = [];
  const items = text.matchAll(/^(?:[-*+]|\d+[.)]) .*(?:\n[ \t]+\S.*)*/gm);
  const notes = [...items].flatMap((m) => {
    const at = `${SKILL_NOTES}:${lineAt(text, m.index)}`;
    const [, skill = "", aurora = "", body = ""] =
      /^\S+ ([a-z][a-z0-9-]*)[^:]*?, v?(\d+\.\d+\.\d+)[^:]*: (.+)$/.exec(
        oneLine(m[0]),
      ) ?? [];
    // `Right:` and `Right, unattended:`
    const [saw = "", ...right] = body.split(/\s*\bRight(?:, [^:.]*)?:\s*/);
    if (!saw) {
      unread.push(`${at}  ${oneLine(m[0]).slice(0, 80)}`);
      return [];
    }
    return [
      {
        print: fingerprint(skill, saw),
        part: skill,
        saw: cut(saw),
        right: cut(right.join(" ") || NOT_JUDGED),
        kind: "skill",
        seen: [{ app: app.id, at, aurora, from: "skill-note" }],
      },
    ];
  });
  return { notes, unread };
}

/**
 * The library's part a marker is about: a component its words name, else the
 * Aurora component behind the comment, else what its slug holds.
 * @type {(marker: Marker, text: string, parts: string[]) => string | undefined}
 */
function partOf(marker, text, parts) {
  /** @type {(name: string) => string | undefined} SheetContent is a part of sheet */
  const longest = (name) =>
    parts
      .filter((p) => `${name}-`.startsWith(`${p}-`))
      .sort((a, b) => b.length - a.length)[0];
  const named = [...marker.saw.matchAll(/\b(?:[A-Z][a-z]+){2,}\b/g)]
    .map((m) => longest(kebab(m[0])))
    .find(Boolean);
  const next = /<([A-Z]\w*)/.exec(marker.after)?.[1] ?? "";
  const words = marker.key.split("-");
  return (
    named ??
    auroraNames(text).get(next)?.part ??
    words.map((_, i) => longest(words.slice(i).join("-"))).find(Boolean)
  );
}

/** Every marker of an app, by the fingerprint its record has. */
const markersOf = once((/** @type {OpenApp} */ { app, sources }) => {
  /** @type {Map<string, { marker: Marker, path: string, text: string }[]>} */
  const found = new Map();
  for (const [path, text] of sources)
    for (const marker of findMarkers(text)) {
      const print = `marker:${app.id}:${marker.key}`;
      found.set(print, [...(found.get(print) ?? []), { marker, path, text }]);
    }
  return found;
});

/** @type {(open: OpenApp, parts: string[]) => Found[]} one per slug, however many places */
function markerSignals(open, parts) {
  return [...markersOf(open)].map(([print, places]) => {
    // the place that says most speaks for all
    const { saw, to } = places
      .map((p) => p.marker)
      .reduce((a, b) => (b.saw.length > a.saw.length ? b : a));
    const part = places
      .map((p) => partOf(p.marker, p.text, parts))
      .find(Boolean);
    const seen = places.map((p) => ({
      app: open.app.id,
      at: `${p.path}:${p.marker.line}`,
      aurora: open.aurora,
      from: "marker",
      print,
    }));
    return { print, part: part ?? "unknown", saw, right: NOT_JUDGED, to, seen };
  });
}

/**
 * Holds a signal against its record. What the app carried is replaced by what
 * it carries now, and what comes back to a closed place is a new sighting. A
 * note only has its line corrected, unless it names a newer version: then the
 * fault was seen again. Says whether anything changed.
 * @type {(record: Learning, signal: Found, now: string) => boolean}
 */
function refresh(record, signal, now) {
  const [first] = signal.seen;
  if (!first) return false;
  const known = record.seen.filter(
    (s) =>
      s.app === first.app &&
      s.from === first.from &&
      (!isCarried(s) || isSamePrint(s.print ?? "", signal.print)),
  );
  if (!isCarried(first)) {
    if (known.every((s) => isOlder(s.aurora, first.aurora)))
      return addSightings(record, signal.seen, now).added;
    // two notes of one version in a record: which of them moved is not known
    const [note, other] = known.filter((s) => s.aurora === first.aurora);
    if (!note || other || record.print !== signal.print || note.at === first.at)
      return false;
    note.at = first.at;
    return true;
  }
  // solved means it was gone everywhere, so this one is back
  const isBack = known.length > 0 && record.state === "solved";
  if (isBack) backToNew(record, `${AGAIN} in ${record.landed}`, now);
  const own = known.filter((s) => !s.closed);
  if (!own.length)
    return addSightings(record, signal.seen, now).added || isBack;
  const fresh = signal.seen.map((s) => {
    const same = own.find((o) => o.at === s.at && o.print === s.print);
    if (same) return same;
    const { aurora, rules } = own.find((o) => fileOf(o) === fileOf(s)) ?? s;
    return { ...s, aurora, ...(rules && { rules }) };
  });
  if (own.length === fresh.length && fresh.every((s) => own.includes(s)))
    return isBack;
  record.seen = [...record.seen.filter((s) => !own.includes(s)), ...fresh];
  return true;
}

/** @type {(call: Call) => number} */
export function scan(call) {
  const { now, options, ledger, cmd } = call;
  if (Boolean(options.app) === Boolean(options.all))
    throw new Stop("scan needs --app <id> or --all", 2);
  const apps = options.all ? ledger.apps : [appOf(ledger, options.app)];
  const parts = openLibrary(ledger)
    .files(COMPONENTS)
    .map((f) => f.slice(COMPONENTS.length + 1).split("/")[0] ?? "");
  const recordFor = (/** @type {string} */ print) => withPrint(ledger, print);
  // every app is read before anything is written
  const read = apps.map((app) => {
    const open = openApp(app);
    const markers = markerSignals(open, [...new Set(parts)]);
    const { notes, unread } = skillNotes(open);
    const repeats = repeatedClasses(open, recordFor);
    const found = `${markers.length} marker(s), ${notes.length} skill note(s), ${repeats.length} repeated override(s)`;
    return { app, found, unread, signals: [...markers, ...notes, ...repeats] };
  });
  /** @type {Set<Learning>} */
  const changed = new Set();
  for (const { app, found, unread, signals } of read) {
    /** @type {Learning[]} */
    const fresh = [];
    /** @type {Learning[]} */
    const seenSince = [];
    let [left, updated, dropped, repeats] = [0, 0, 0, 0];
    for (const signal of signals) {
      const record = withPrint(ledger, signal.print);
      const isRepeat = signal.print.startsWith("repeat:");
      if (record?.state === "dropped") {
        dropped++;
        if (record.seen.some((s) => s.app === app.id)) continue;
        addSightings(record, signal.seen, now);
        seenSince.push(record);
      } else if (record) {
        if (!refresh(record, signal, now)) continue;
        changed.add(record);
        updated++;
      } else if (
        fresh.length === MAX_NEW ||
        (isRepeat && repeats === MAX_REPEATS)
      )
        left++;
      else {
        fresh.push(newRecord(ledger, signal, now));
        if (isRepeat) repeats++;
      }
    }
    for (const record of [...fresh, ...seenSince]) changed.add(record);
    console.log(`${app.id} at ${app.ref}: ${found}
  ${fresh.length} new, ${updated} updated, ${dropped} dropped before, ${left} left for the next run`);
    for (const r of fresh)
      console.log(
        `  ${options.dry ? "would add" : r.id}  ${r.part}  ${r.seen[0]?.from}, ${r.seen.length} place(s): ${r.saw}`,
      );
    for (const r of seenSince)
      console.log(`  ${r.id}  turned down before, now seen here too: ${r.saw}`);
    if (unread.length)
      console.log(
        `  ${unread.length} note(s) it cannot read; it wants \`- <skill>, <version>: <what it said>. Right: <what is right>\`:\n    ${unread.join("\n    ")}`,
      );
    if (left)
      console.log(`  Take the next ones: ${cmd(`scan --app ${app.id}`)}`);
  }
  if (options.dry) {
    console.log("Nothing was written.");
    return done(cmd(options.all ? "scan --all" : `scan --app ${options.app}`));
  }
  for (const record of changed) save(ledger, record);
  return done(afterwards(call));
}
