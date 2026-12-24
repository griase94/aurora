/**
 * `learn leak`: holds a text or a diff against the names and private terms of
 * every registered app, before it goes into a public repository.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { done, lineAt, openApp, quoted, Stop } from "./ledger.mjs";

/** @typedef {import("./ledger.mjs").Call} Call */

const TERMS = ".aurora/private-terms.txt";
const HOME =
  /(?<![\w.])(?:\/(?:Users|home)\/|[A-Za-z]:[\\/]+Users[\\/]+)[\w.-]+/g;
/** Package names that say nothing about whose package it is. */
const NO_NAME = /^(?:|app|web|site|client|frontend|main|root|svelte)$/i;

/** @type {(left: string | undefined, right: string | undefined) => boolean} whether a word may end between two characters */
const isBoundary = (left = " ", right = " ") =>
  !/\p{L}/u.test(left) ||
  !/\p{L}/u.test(right) ||
  (/\p{Ll}/u.test(left) && /\p{Lu}/u.test(right));

/**
 * Where a term stands as a whole word, without case. `acme-ledger` is also
 * "Acme Ledger", `acme_ledger`, `acmeLedger` and `AcmeLedgerCard`.
 * @type {(text: string, term: string) => number[]}
 */
export function findTerm(text, term) {
  const words = term
    .normalize("NFKC")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!words.length) return [];
  return [...text.matchAll(new RegExp(words.join("[-_./\\s]*"), "giu"))]
    .filter(
      ({ index, 0: hit }) =>
        isBoundary(text[index - 1], hit[0]) &&
        isBoundary(hit.at(-1), text[index + hit.length]),
    )
    .map((m) => m.index);
}

const ESC = String.fromCharCode(27);
const ANSI = new RegExp(`${ESC}\\[[\\d;]*[A-Za-z]`, "g");
/** A colour that starts inside the line, not with it. */
const COLOUR_INSIDE = new RegExp(`^[^${ESC}]+${ESC}\\[\\d`);
/** git writes a name with an umlaut as "\303\274", byte by byte. */
const unquoted = (/** @type {string} */ s) =>
  s.replace(/(?:\\[0-3][0-7]{2})+/g, (bytes) =>
    Buffer.from(
      bytes
        .slice(1)
        .split("\\")
        .map((b) => parseInt(b, 8)),
    ).toString(),
  );

/**
 * What a text makes public: all of it, except the lines a diff's hunk removes
 * or shows as context. How long a hunk is, its header says; a line behind it
 * is read, whatever it starts with.
 * @type {(text: string) => { line: number, text: string }[]}
 */
function publicLines(text) {
  let [removed, added, isDiff] = [0, 0, false];
  return text.split(/\r?\n/).flatMap((raw, i) => {
    const bare = raw.replace(ANSI, "");
    const mark = bare[0] ?? " ";
    const isOld = removed > 0 && (mark === "-" || (mark === " " && added > 0));
    const isNew = added > 0 && mark === "+";
    if (isOld) removed--;
    if (isNew || (isOld && mark === " ")) added--;
    if (isNew) return [{ line: i + 1, text: bare.slice(1) }];
    // --word-diff and --color-words mark what is new inside a line
    if (isOld && !bare.includes("{+") && !COLOUR_INSIDE.test(raw)) return [];
    if (!isOld && mark !== "\\") {
      const [, from = "1", to = "1"] =
        /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(bare) ?? [];
      const isHunk = isDiff && bare.startsWith("@@ -");
      removed = isHunk ? Number(from) : 0;
      added = isHunk ? Number(to) : 0;
      // a hunk stands behind the names of its file or behind another hunk
      isDiff = isHunk || bare.startsWith("+++ ");
    }
    return [{ line: i + 1, text: unquoted(bare) }];
  });
}

/** @type {(call: Call) => number} */
export function leak({ cwd, io, args, ledger, cmd }) {
  const [file] = args;
  if (!file) throw new Stop("leak needs a file, or - for what is piped in", 2);
  if (file !== "-" && !existsSync(resolve(cwd, file)))
    throw new Stop(`there is no file ${file}`, 2);
  const given =
    file === "-" ? io.stdin() : readFileSync(resolve(cwd, file), "utf8");
  const lines = publicLines(given);
  const checked = lines.filter((l) => l.text.trim()).length;
  if (!checked) throw new Stop(`${file} holds nothing to check: no pass`);
  // one text, so that a name broken over two lines is found too
  const text = lines
    .map((l) => l.text.normalize("NFKC").replace(/\p{Cf}/gu, ""))
    .join("\n");
  /** @type {Set<string>} */
  const hits = new Set();
  const hit = (/** @type {number} */ index, /** @type {string} */ kind) =>
    hits.add(`line ${lines[lineAt(text, index) - 1]?.line}: ${kind}`);
  for (const m of text.matchAll(HOME)) hit(m.index, "a home path");
  let missing = 0;
  for (const app of ledger.apps) {
    const { name, one } = openApp(app);
    const own = join(ledger.dir, "private-terms", `${app.id}.txt`);
    const kept = existsSync(own) ? readFileSync(own, "utf8") : "";
    const listed = `${one(TERMS) ?? ""}\n${kept}`
      .split(/\r?\n/)
      .filter((l) => l.trim() && l[0] !== "#");
    if (!listed.length) {
      missing++;
      console.log(
        `${app.id}: this app has no list of private terms, so a pass proves nothing. Write one, a term per line: ${own}, or ${TERMS} in the app at ${app.ref}`,
      );
    }
    const names = name.replace(/^@/, "").split("/");
    /** @type {Record<string, string[]>} */
    const terms = {
      "a name": app.names,
      "the package name": names.filter((n) => !NO_NAME.test(n)),
      "a private term": listed,
    };
    for (const [kind, list] of Object.entries(terms))
      for (const term of list)
        for (const index of findTerm(text, term))
          hit(index, `${kind} of app ${app.id}`);
  }
  for (const line of hits) console.log(line);
  if (hits.size)
    console.log(`${hits.size} hit(s). This text must not go out as it is.`);
  if (hits.size || missing)
    return done(
      `correct what is named above and run it again: ${cmd(`leak ${quoted(file)}`)}`,
      1,
    );
  const all = given.split("\n").length;
  console.log(
    `Clean: ${checked} line(s) held against ${ledger.apps.length} app(s)${all > lines.length ? `; ${all - lines.length} left out, which a diff removes or shows as context` : ""}. A telling description without a private word is not found.`,
  );
  return done("");
}
