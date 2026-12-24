/**
 * `learn leak`: holds a text or a diff against the names and private terms of
 * every registered app, before it goes into a public repository.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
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

/** @type {(text: string) => { line: number, text: string }[]} of a diff what it adds, and the message before it */
function publicLines(text) {
  const lines = text.split(/\r?\n/).map((t, i) => ({ line: i + 1, text: t }));
  const diff = lines.findIndex((l) => /^(?:diff --git |@@ -\d)/.test(l.text));
  if (diff < 0) return lines;
  return [
    ...lines.slice(0, diff),
    ...lines
      .slice(diff)
      .filter((l) => /^(?:\+|rename to )/.test(l.text))
      .map((l) => ({ ...l, text: l.text.replace(/^\+/, "") })),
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
  if (!given.trim()) throw new Stop(`${file} is empty: nothing was checked`, 2);
  const lines = publicLines(given);
  // one text, so that a name broken over two lines is found too
  const text = lines
    .map((l) => l.text.normalize("NFKC").replace(/\p{Cf}/gu, ""))
    .join("\n");
  /** @type {Set<string>} */
  const hits = new Set();
  const hit = (/** @type {number} */ index, /** @type {string} */ kind) =>
    hits.add(`line ${lines[lineAt(text, index) - 1]?.line}: ${kind}`);
  for (const m of text.matchAll(HOME)) hit(m.index, "a home path");
  for (const app of ledger.apps) {
    const { name, one } = openApp(app);
    const listed = one(TERMS);
    if (listed === undefined)
      console.log(`${app.id} has no ${TERMS} at ${app.ref}: its names only`);
    const bare = name.replace(/^@[^/]+\//, "");
    /** @type {Record<string, string[]>} */
    const terms = {
      "a name": app.names,
      "the package name": NO_NAME.test(bare) ? [name] : [bare],
      "a private term": (listed ?? "")
        .split(/\r?\n/)
        .filter((l) => l[0] !== "#"),
    };
    for (const [kind, list] of Object.entries(terms))
      for (const term of list)
        for (const index of findTerm(text, term))
          hit(index, `${kind} of app ${app.id}`);
  }
  for (const line of hits) console.log(line);
  if (hits.size) {
    console.log(`${hits.size} hit(s). This text must not go out as it is.`);
    return done(cmd(`leak ${quoted(file)}`), 1);
  }
  console.log(
    `Clean: ${lines.length} line(s) held against ${ledger.apps.length} app(s). A telling description without a private word is not found.`,
  );
  return done("");
}
