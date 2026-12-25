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

const GAP = "[^\\p{L}\\p{N}]*";
/**
 * Where a term stands as a whole word, without case. `acme-ledger` is also
 * "Acme Ledger", `acme_ledger`, `acmeLedger` and `AcmeLedgerCard`: whatever
 * is neither letter nor digit may part its words, so a line break with its
 * marks and its indent too, and no word may. A term of marks alone is found
 * as it is.
 * @type {(text: string, term: string) => number[]}
 */
export function findTerm(text, term) {
  const words = term
    .normalize("NFKC")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!words.length) {
    const marks = term
      .normalize("NFKC")
      .replace(/\p{Cf}/gu, "")
      .trim();
    const index = text.indexOf(marks);
    return index < 0 ? [] : [index];
  }
  const pattern = new RegExp(words.join(GAP), "giu");
  const found = [];
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    const { index, 0: hit } = m;
    if (
      isBoundary(text[index - 1], hit[0]) &&
      isBoundary(hit.at(-1), text[index + hit.length])
    )
      found.push(index);
    // the term may start inside what was no whole word; a step into the
    // middle of a letter would be taken back, and the search never end
    else
      pattern.lastIndex = index + ((hit.codePointAt(0) ?? 0) > 0xffff ? 2 : 1);
  }
  return found;
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[\\d;]*[A-Za-z]`, "g");
/** git writes a name with an umlaut as "\303\274", byte by byte. */
const unquoted = (/** @type {string} */ s) =>
  s.replace(/(?:\\[23][0-7]{2})+/g, (bytes) =>
    Buffer.from(
      bytes
        .slice(1)
        .split("\\")
        .map((b) => parseInt(b, 8)),
    ).toString(),
  );

/** @type {(text: string, name: string) => string[]} what of a text is no text, so that nobody read it */
function unreadable(text, name) {
  // a character that could not be decoded: another encoding, or no text at all
  const isText = !text.includes("\0") && !text.includes("\ufffd");
  let file = name;
  return [
    ...(isText ? [] : [name]),
    ...text.split(/\r?\n/).flatMap((line) => {
      if (line.startsWith("diff --git ")) file = line.slice(11);
      if (line === "GIT binary patch") return [file];
      return /^Binary files (.*) differ$/.exec(line)?.[1] ?? [];
    }),
  ];
}

/** @type {(call: Call) => number} */
export function leak({ cwd, io, args, ledger, cmd }) {
  const [file] = args;
  if (!file) throw new Stop("leak needs a file, or - for what is piped in", 2);
  if (file !== "-" && !existsSync(resolve(cwd, file)))
    throw new Stop(`there is no file ${file}`, 2);
  const given =
    file === "-" ? io.stdin() : readFileSync(resolve(cwd, file), "utf8");
  // one text, so that a name broken over two lines is found too
  const text = unquoted(given.replace(ANSI, ""))
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "");
  if (!text.trim()) throw new Stop(`${file} holds nothing to check: no pass`);
  /** @type {Set<string>} */
  const hits = new Set();
  const hit = (/** @type {number} */ index, /** @type {string} */ kind) =>
    hits.add(`line ${lineAt(text, index)}: ${kind}`);
  for (const m of text.matchAll(HOME)) hit(m.index, "a home path");
  const unread = unreadable(given.replace(ANSI, ""), file);
  for (const name of unread)
    console.log(`${name}: this command cannot read it, look at it by eye`);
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
        `${app.id}: this app has no list of private terms, so a pass proves nothing. Write one, a term per line (a line that starts with # is a comment): ${own}, or ${TERMS} in the app at ${app.ref}`,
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
  if (hits.size || missing || unread.length)
    return done(
      `correct what is named above and run it again: ${cmd(`leak ${quoted(file)}`)}`,
      1,
    );
  console.log(
    `Clean: ${text.trimEnd().split("\n").length} line(s) held against ${ledger.apps.length} app(s). A telling description without a private word is not found.`,
  );
  return done("");
}
