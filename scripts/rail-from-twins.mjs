#!/usr/bin/env node
// Writes the twins of AppShell's phone rules into app-shell.css.
//
// Where the phone form ends is a prop (`railFrom`), and a container query cannot read
// a variable. But a container has several names, and the shell wears the one of its
// value. The rules are written once, for `app-shell-sm` (40rem). Right behind each
// block, because the order in the file decides between equal weights, stand its twins:
// - `app-shell-md`: the same block with 48rem for 40rem,
// - `app-shell-phone`: a length the script measured, while the shell is narrower. Only
//   blocks below 40rem have it, and it holds at every width; a lower bound stays.
// Selectors and declarations are the original's, comments are left out.
//
// Usage: node scripts/rail-from-twins.mjs [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SHELL_CSS = fileURLToPath(
  new URL(
    "../packages/svelte/src/lib/components/ui/app-shell/app-shell.css",
    import.meta.url,
  ),
);

const BEGIN = "/* twins: scripts/rail-from-twins.mjs */";
const END = "/* end of twins */";

/**
 * The stylesheet without its twins.
 * @param {string} css
 */
export function withoutTwins(css) {
  const out = css.replace(
    /\n\n[ \t]*\/\* twins: scripts\/rail-from-twins\.mjs \*\/\n[\s\S]*?\n[ \t]*\/\* end of twins \*\//g,
    "",
  );
  if (out.includes(BEGIN) || out.includes(END))
    throw new Error("A marker of the twins has lost its other half.");
  return out;
}

/**
 * The query of the twin for a length, or null where the original starts at 40rem.
 * @param {string} query
 */
function phoneQuery(query) {
  if (query === "(width < 40rem)") return "(width >= 0px)";
  return /^\((\S+) <= width < 40rem\)$/.test(query)
    ? query.replace(/^\((\S+) <= width < 40rem\)$/, "(width >= $1)")
    : null;
}

/**
 * The stylesheet with the twins of every `app-shell-sm` block right behind it.
 * @param {string} css
 */
export function withTwins(css) {
  const bare = withoutTwins(css);
  const asked = bare.match(/@container app-shell-sm\b/g)?.length ?? 0;
  let seen = 0;
  const out = bare.replace(
    /^([ \t]*)@container app-shell-sm (\([^\n]*\)) \{\n([\s\S]*?)\n\1\}$/gm,
    (
      /** @type {string} */ block,
      /** @type {string} */ indent,
      /** @type {string} */ query,
      /** @type {string} */ rules,
    ) => {
      seen++;
      if (!query.includes("40rem"))
        throw new Error(`No 40rem in "@container app-shell-sm ${query}".`);
      const body = rules
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split("\n")
        .filter((line) => line.trim())
        .join("\n");
      if (body.split("{").length !== body.split("}").length)
        throw new Error(`"@container app-shell-sm ${query}" does not close.`);
      const phone = phoneQuery(query);
      const twins = [["app-shell-md", query.replaceAll("40rem", "48rem")]];
      if (phone) twins.push(["app-shell-phone", phone]);
      return [
        block,
        "",
        `${indent}${BEGIN}`,
        ...twins.map(
          ([name, ask]) =>
            `${indent}@container ${name} ${ask} {\n${body}\n${indent}}`,
        ),
        `${indent}${END}`,
      ].join("\n");
    },
  );
  if (seen !== asked)
    throw new Error("An app-shell-sm block is not written as the others are.");
  return out;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const css = readFileSync(SHELL_CSS, "utf8");
  const next = withTwins(css);
  if (next === css) console.log("rail-from-twins: up to date");
  else if (process.argv.includes("--check")) {
    console.error("rail-from-twins: run node scripts/rail-from-twins.mjs");
    process.exitCode = 1;
  } else {
    writeFileSync(SHELL_CSS, next);
    console.log("rail-from-twins: written");
  }
}
