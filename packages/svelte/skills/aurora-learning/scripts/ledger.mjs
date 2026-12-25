/**
 * The ledger of `learn`: a private folder with `ledger.json` (the library's
 * clone and the registered apps) and `learnings/<id>.json` (one record each).
 * Apps and library are read as git objects at a ref, never from a working
 * tree. What cannot be read stops the command: "nothing found" must not mean
 * "not looked".
 */
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { oldTokenNames } from "../../aurora-building-screens/scripts/check-screen.mjs";

/** @typedef {{ app: string, at: string, aurora: string, from: string, commit?: string, print?: string, rules?: string[], closed?: string }} Sighting `commit`: where `add` read the place; `print`: of the marker or the override it is; `rules`: those that find the fault at this place; `closed`: what somebody looked at who found it gone */
/** @typedef {{ id: string, part: string, saw: string, right: string, impact: string, seen: Sighting[], kind: string, state: string, verdict: string, to: string[], landed: string, why: string, print: string, log: { at: string, did: string }[] }} Learning */
/** @typedef {{ print: string, part: string, saw: string, right: string, impact?: string, kind?: string, to?: string[], seen: Sighting[] }} Found what a report or a scan says */
/** @typedef {{ id: string, path: string, ref: string, src: string, names: string[] }} App */
/** @typedef {{ dir: string, library: string, apps: App[], records: Learning[] }} Ledger */
/** @typedef {{ now: () => Date, env: Record<string, string | undefined>, stdin: () => string }} Io */
/** @typedef {{ cwd: string, io: Io, now: string, args: string[], options: Record<string, any>, ledger: Ledger, cmd: (rest: string) => string }} Call `cmd` gives a command as it is typed */

export const LENGTH = 240;
export const LIBRARY_REF = "origin/main";
export const COMPONENTS = "packages/svelte/src/lib/components/ui";
/** In how many files an override stands before it says something. */
export const REPEATED_IN = 3;
export const NOT_JUDGED = "not judged yet";
/** How the log begins these entries; the statistics read them. */
export const AGAIN = "seen again after it landed";
export const REOPENED = "reopened: ";

export const IMPACTS = ["loses-input", "blocks", "look", ""];
export const SOURCES =
  "review marker repeat skill-note upgrade task person".split(" ");
export const KINDS =
  "change defect request refinement skill template pitfall".split(" ");
export const STATES = ["new", "kept", "landed", "solved", "dropped"];
export const VERDICTS =
  "new same-as issue already-rule fixed-in app-only".split(" ");
export const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
export const TARGET =
  /^(?:(?:gap|note|rule|app):[a-z0-9][\w-]*|(?:issue|pr):\d+|learning:[0-9a-f]{4,})$/;

/** Ends a command with a message. */
export class Stop extends Error {
  /** @param {string} message @param {1 | 2} code */
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

/** @type {(s: string) => string} */
export const oneLine = (s) => s.replace(/\s+/g, " ").trim();
/** @type {(s: string) => string} */
export const cut = (s) =>
  s.length <= LENGTH ? s : `${s.slice(0, LENGTH - 1).trimEnd()}…`;
/** @type {(s: string) => string} */
export const kebab = (s) =>
  s
    .replace(/([a-z\d])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** @type {(s: string) => string} */
export const quoted = (s) =>
  /^[\w./:@~-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`;
/** @type {(text: string, index: number) => number} */
export const lineAt = (text, index) => text.slice(0, index).split("\n").length;
/** `src/a.svelte:12@3f2a91c` in its parts; line 0 and no commit when none is named. */
export function placeOf(/** @type {string} */ at) {
  const m = /^(.*):(\d+)(?:@([0-9a-f]{4,64}))?$/.exec(at);
  return { path: m?.[1] ?? at, line: Number(m?.[2] ?? 0), commit: m?.[3] };
}
/** @type {(a: string, b: string) => boolean} */
export function isOlder(a, b) {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).map(Number));
  const i = [0, 1, 2].find((n) => x?.[n] !== y?.[n]) ?? 0;
  return (x?.[i] ?? 0) < (y?.[i] ?? 0);
}

/** A marker or an override: it says what an app carries, not when a fault was seen. */
export const isCarried = (/** @type {Sighting} */ { from }) =>
  from === "marker" || from === "repeat";
export const fileOf = (/** @type {Sighting} */ s) =>
  `${s.app}:${placeOf(s.at).path}`;
/** @type {(r: Learning) => string} the newest version a fault was seen in, or "" */
export const newestSeen = (r) =>
  r.seen
    .filter((s) => !isCarried(s))
    .map((s) => s.aurora)
    .reduce((a, b) => (isOlder(a, b) ? b : a), "");
/** @type {(a: string, b: string) => boolean} `repeat:Button:italic px-3` is the same as any with one of its classes */
export function isSamePrint(a, b) {
  const [x, y] = [a, b].map((p) => /^(repeat:[^:]+):(.+)$/.exec(p));
  const classes = y?.[2]?.split(" ") ?? [];
  const isShared = x?.[2]?.split(" ").some((c) => classes.includes(c));
  return a === b || (x?.[1] === y?.[1] && Boolean(isShared));
}

/**
 * The same answer for the same object: an app is read once in a command.
 * @template {object} K
 * @template V
 * @param {(key: K) => V} make
 * @returns {(key: K) => V}
 */
export function once(make) {
  /** @type {WeakMap<K, V>} */
  const made = new WeakMap();
  return (key) => {
    const value = made.get(key) ?? make(key);
    made.set(key, value);
    return value;
  };
}

/** The last line of every command. */
export function done(/** @type {string} */ next, code = 0) {
  console.log(`Next: ${next || "nothing"}`);
  return code;
}
export function asJson(/** @type {{ next: string }} */ value) {
  const next = value.next || "nothing";
  console.log(JSON.stringify({ ...value, next }, null, 2));
  return 0;
}

// ── git, at a ref ───────────────────────────────────────────────────────────

/** @type {(repo: string, args: string[], input?: string) => { ok: boolean, out: Buffer }} */
export function git(repo, args, input = "") {
  // the repository of a hook must not answer for the one named here
  const env = { ...process.env };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[k];
  const maxBuffer = 512 * 1024 * 1024;
  const r = spawnSync("git", ["-C", repo, ...args], { env, input, maxBuffer });
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0) };
}

/** @type {(path: string, ref: string) => { sha: string, files: (dir: string) => string[], read: (paths: string[], commit?: string) => Map<string, string>, one: (path: string, commit?: string) => string | undefined }} */
function openRepo(path, ref) {
  const at = git(path, ["rev-parse", "--verify", "-q", `${ref}^{commit}`]);
  if (!at.ok)
    throw new Stop(
      `${path} has no ref ${ref}: fetch it or correct ledger.json`,
    );
  const sha = at.out.toString().trim();
  /** @type {(dir: string) => string[]} */
  const files = (dir) =>
    git(path, ["ls-tree", "-rz", "--name-only", "--full-tree", sha, "--", dir])
      .out.toString()
      .split("\0")
      .filter(Boolean);
  /** One git call for all of them; a path that is not there is left out. */
  /** @type {(paths: string[], commit?: string) => Map<string, string>} */
  const read = (paths, commit = sha) => {
    const broken = paths.find((p) => p.includes("\n"));
    if (broken)
      throw new Stop(
        `${path} has a file name with a line break, which this command cannot read: ${JSON.stringify(broken)}`,
      );
    const wanted = paths.map((p) => `${commit}:${p}\n`).join("");
    const { out } = git(path, ["cat-file", "--batch"], wanted);
    /** @type {Map<string, string>} */
    const found = new Map();
    let from = 0;
    for (const p of paths) {
      const start = out.indexOf(10, from) + 1;
      const size = / blob (\d+)\n$/.exec(out.toString("utf8", from, start));
      from = start;
      if (!size) continue;
      found.set(p, out.toString("utf8", from, from + Number(size[1])));
      from += Number(size[1]) + 1;
    }
    return found;
  };
  return { sha, files, read, one: (p, commit) => read([p], commit).get(p) };
}

export const openLibrary = (/** @type {Ledger} */ ledger) =>
  openRepo(ledger.library, LIBRARY_REF);

const SOURCE = /\.(?:svelte|ts|js|css)$/;
/** What `aurora-upgrade` writes and nobody edits: no fault of the app's stands there. */
const WRITTEN = /(?:^|\/)aurora-keep\.css$/;
const TEST =
  /\.(?:test|spec|stories|story)\.|(?:^|\/)(?:__tests__|tests?|e2e|stories)\//;

/** An app at its ref: its sources with their text, its name and its Aurora. */
export const openApp = once((/** @type {App} */ app) => {
  const repo = openRepo(app.path, app.ref);
  const sources = repo.read(
    repo
      .files(app.src)
      .filter((f) => SOURCE.test(f) && !TEST.test(f) && !WRITTEN.test(f)),
  );
  if (!sources.size)
    throw new Stop(`app ${app.id} has nothing under ${app.src} at ${app.ref}`);
  const pkgAt = (/** @type {string | undefined} */ commit) =>
    JSON.parse(repo.one("package.json", commit) ?? "{}");
  const auroraAt = (/** @type {string | undefined} */ commit) => {
    const { dependencies, devDependencies } = pkgAt(commit);
    const range =
      dependencies?.["@aurora/svelte"] ?? devDependencies?.["@aurora/svelte"];
    return /\d+\.\d+\.\d+/.exec(range ?? "")?.[0] ?? "";
  };
  const name = String(pkgAt(undefined).name ?? "");
  // from the installed packages, as check-screen reads it
  const oldNames = oldTokenNames(join(app.path, app.src));
  const aurora = auroraAt(undefined);
  return { app, ...repo, sources, name, aurora, auroraAt, oldNames };
});
/** @typedef {ReturnType<typeof openApp>} OpenApp */

// ── records ─────────────────────────────────────────────────────────────────

/** @typedef {(value: any) => boolean} Check */
/** @type {Check} */
const isText = (v) => typeof v === "string";
/** @type {Check} */
const isFilled = (v) => isText(v) && v.trim() !== "";
/** @type {Check} */
export const isSentence = (v) => isFilled(v) && v.length <= LENGTH;
/** @type {Check} */
export const isVersionOrNone = (v) =>
  v === "" || (isText(v) && VERSION.test(v));
/** @type {(check: Check) => Check} */
const maybe = (check) => (v) => v === undefined || check(v);
/** @type {(re: RegExp) => Check} */
const matches = (re) => (v) => isText(v) && re.test(v);
/** @type {(list: string[]) => Check} */
const oneOf = (list) => (v) => list.includes(v);
/** @type {(shape: Record<string, Check>) => Check} */
const listOf = (shape) => (v) =>
  Array.isArray(v) && v.length > 0 && v.every((x) => !badField(x, shape));

/** @type {Record<string, Check>} every field, in the order it is written */
const FIELDS = {
  id: matches(/^[0-9a-f]{4,}$/),
  part: matches(KEBAB),
  saw: isSentence,
  right: isSentence,
  impact: oneOf(IMPACTS),
  seen: listOf({
    app: isFilled,
    at: isText,
    aurora: isVersionOrNone,
    from: oneOf(SOURCES),
    commit: maybe(matches(/^[0-9a-f]{4,64}$/)),
    print: maybe(isFilled),
    rules: maybe((v) => Array.isArray(v) && v.every(matches(KEBAB))),
    closed: maybe(isSentence),
  }),
  kind: oneOf(["", ...KINDS]),
  state: oneOf(STATES),
  verdict: oneOf(["", ...VERDICTS]),
  to: (v) => Array.isArray(v) && v.every(matches(TARGET)),
  landed: isVersionOrNone,
  why: isText,
  print: isFilled,
  log: listOf({ at: (v) => !Number.isNaN(Date.parse(v)), did: isFilled }),
};
const CONFIG = {
  schema: (/** @type {any} */ v) => v === 1,
  library: isFilled,
  apps: listOf({
    id: matches(KEBAB),
    path: isFilled,
    ref: matches(/^\w[\w./-]*$/),
    src: isFilled,
    names: (v) => Array.isArray(v) && v.every(isFilled),
  }),
};

/** @type {(value: any, shape: Record<string, Check>) => string} the first bad field, or "" */
function badField(value, shape) {
  const given = Object.keys(value ?? {});
  const unknown = given.find((k) => !Object.hasOwn(shape, k));
  if (unknown) return `${unknown} (unknown field)`;
  return Object.keys(shape).find((k) => !shape[k]?.(value?.[k])) ?? "";
}

/** What is wrong with a record, naming the field, or "". */
export function recordProblem(/** @type {any} */ value) {
  const needsVersion = ["landed", "solved"].includes(value?.state);
  return (
    badField(value, FIELDS) ||
    (needsVersion && !value.landed ? `landed (state ${value.state})` : "")
  );
}

/** @type {(file: string) => any} */
export function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new Stop(`${file}: ${/** @type {Error} */ (e).message}`);
  }
}

/** @type {(dir: string) => Ledger} */
export function readLedger(dir) {
  const file = join(dir, "ledger.json");
  if (!existsSync(file)) throw new Stop(`no ledger: there is no ${file}`, 2);
  const config = readJson(file);
  const bad = badField(config, CONFIG);
  if (bad) throw new Stop(`${file}: ${bad} is not valid`);
  const folder = join(dir, "learnings");
  const names = existsSync(folder) ? readdirSync(folder).sort() : [];
  const records = names
    .filter((n) => n.endsWith(".json"))
    .map((name) => {
      const record = readJson(join(folder, name));
      const problem =
        recordProblem(record) ||
        (name === `${record.id}.json` ? "" : "id (not the file's name)");
      if (problem)
        throw new Stop(`${join(folder, name)}: ${problem} is not valid`);
      // written before a sighting named its marker or override
      for (const s of record.seen)
        if (record.print.startsWith(`${s.from}:`)) s.print ??= record.print;
      return record;
    });
  const library = resolve(dir, config.library);
  const apps = config.apps.map((/** @type {App} */ a) => ({
    ...a,
    path: resolve(dir, a.path),
  }));
  return { dir, library, apps, records };
}

/** @type {(file: string, text: string) => void} a rename, so never half a file */
export function writeAtomic(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, text);
  renameSync(temp, file);
}

/** @type {(ledger: Ledger, record: Learning) => void} */
export function save(ledger, record) {
  const problem = recordProblem(record);
  if (problem) throw new Stop(`not written: ${problem} is not valid`);
  const file = join(ledger.dir, "learnings", `${record.id}.json`);
  // the keys as a list: the fields come out in their order
  const text = JSON.stringify(
    Object.fromEntries(
      Object.keys(FIELDS).map((k) => [k, /** @type {any} */ (record)[k]]),
    ),
    null,
    2,
  );
  writeAtomic(file, `${text}\n`);
}

/** @type {(ledger: Ledger, id: unknown) => App} */
export function appOf(ledger, id) {
  const app = ledger.apps.find((a) => a.id === id);
  if (app) return app;
  const ids = ledger.apps.map((a) => a.id).join(", ");
  throw new Stop(`no app ${id} in ledger.json; it has: ${ids}`);
}

/** @type {(ledger: Ledger, id: unknown) => Learning} */
export function recordOf(ledger, id) {
  const record = ledger.records.find((r) => r.id === id);
  if (!record) throw new Stop(`there is no learning ${id}`);
  return record;
}

/** @type {(ledger: Ledger, record: Learning) => Learning} the one it was merged into */
export function mergedInto(ledger, record) {
  const target = record.to.find((t) => t.startsWith("learning:"))?.slice(9);
  const other = ledger.records.find((r) => r.id === target);
  return other ? mergedInto(ledger, other) : record;
}

/** @type {(ledger: Ledger, print: string) => Learning | undefined} one that was not turned down before one that was */
export function withPrint(ledger, print) {
  const found = ledger.records
    .filter((r) =>
      [r.print, ...r.seen.map((s) => s.print ?? "")].some((p) =>
        isSamePrint(p, print),
      ),
    )
    .map((r) => mergedInto(ledger, r));
  return found.find((r) => r.state !== "dropped") ?? found[0];
}

/** @type {(part: string, saw: string) => string} the same part and words are one learning */
export function fingerprint(part, saw) {
  const words = saw.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  const hash = createHash("sha256").update(words.trim()).digest("hex");
  return `said:${part}:${hash.slice(0, 12)}`;
}

/** @type {(ledger: Ledger, found: Found, now: string) => Learning} */
export function newRecord(ledger, found, now) {
  let id = "";
  do id = randomBytes(2).toString("hex");
  while (ledger.records.some((r) => r.id === id));
  const record = {
    ...{ id, impact: "", kind: "", to: [], ...found },
    ...{ state: "new", verdict: "", landed: "", why: "" },
    log: [{ at: now, did: "added" }],
  };
  ledger.records.push(record);
  return record;
}

/** @type {(record: Learning, did: string, now: string) => void} */
export function backToNew(record, did, now) {
  record.log.push({ at: now, did });
  Object.assign(record, { state: "new", verdict: "", landed: "" });
}

/**
 * Adds the sightings a record does not have. What landed goes back to `new`,
 * unless the app still runs a version from before the fix: there the fault is
 * expected, and counting it would accuse a fix that works. A workaround it
 * still carries accuses nothing either. What was solved is then landed again.
 * A closed sighting is not the same as an open one at its place.
 * @type {(record: Learning, seen: Sighting[], now: string) => { added: boolean, reopened: boolean }}
 */
export function addSightings(record, seen, now) {
  const keyOf = (/** @type {Sighting} */ s) =>
    [s.app, s.at, s.aurora, s.from, s.print, s.closed].join("\n");
  const known = new Set(record.seen.map(keyOf));
  const fresh = seen.filter((s) => !known.has(keyOf(s)));
  if (!fresh.length) return { added: false, reopened: false };
  record.seen.push(...fresh);
  const apps = [...new Set(fresh.map((s) => s.app))].join(", ");
  record.log.push({ at: now, did: `seen in ${apps}` });
  const open = fresh.filter((s) => !s.closed);
  const reopened =
    record.landed !== "" &&
    open.some(
      (s) => !isCarried(s) && (!s.aurora || !isOlder(s.aurora, record.landed)),
    );
  if (reopened) backToNew(record, `${AGAIN} in ${record.landed}`, now);
  else if (record.state === "solved" && open.length) record.state = "landed";
  return { added: true, reopened };
}

/** Whether a learning was turned down and seen in another app after that. */
export function isSeenSince(/** @type {Learning} */ { state, log }) {
  const judged = log.findLastIndex((e) => e.did.startsWith("judged "));
  return (
    state === "dropped" &&
    log.slice(judged).some((e) => e.did.startsWith("seen in "))
  );
}

export const appsOf = (/** @type {Learning} */ r) =>
  new Set(r.seen.map((s) => s.app)).size;
/** When a record became `new` the last time. */
export const newSince = (/** @type {Learning} */ r) =>
  r.log.findLast(
    (e, i) => !i || e.did.startsWith(AGAIN) || e.did.startsWith(REOPENED),
  )?.at ?? "";
/** @type {(a: Learning, b: Learning) => number} impact, then number of apps, then age */
export const byWeight = (a, b) =>
  IMPACTS.indexOf(a.impact) - IMPACTS.indexOf(b.impact) ||
  appsOf(b) - appsOf(a) ||
  newSince(a).localeCompare(newSince(b));
/** @type {(a: string, b: string) => string} */
export const heavier = (a, b) =>
  IMPACTS.indexOf(a) < IMPACTS.indexOf(b) ? a : b;

/** @type {(r: Learning) => number} what loses input, what blocks, a defect, the rest */
const rank = ({ impact, kind }) =>
  ["loses-input", "blocks"].includes(impact)
    ? IMPACTS.indexOf(impact)
    : kind === "defect"
      ? 2
      : 3;
/** The kept records: to draft, and on their way. A gap's draft is not on its way yet. */
export function keptOf(/** @type {Learning[]} */ records) {
  const kept = records
    .filter((r) => r.state === "kept")
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        appsOf(b) - appsOf(a) ||
        newSince(a).localeCompare(newSince(b)),
    );
  const isOpen = (/** @type {Learning} */ r) =>
    r.to.every((t) => t.startsWith("gap:"));
  return {
    draft: kept.filter(isOpen),
    going: kept.filter((r) => !isOpen(r)),
  };
}

/** @type {(call: Call) => string} what to run when nothing nearer follows */
export function afterwards({ ledger, cmd }) {
  if (ledger.records.some((r) => r.state === "new")) return cmd("next");
  return keptOf(ledger.records).draft.length ? cmd("promoted") : "";
}
