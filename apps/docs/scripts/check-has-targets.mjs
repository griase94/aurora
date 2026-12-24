#!/usr/bin/env node
// No rule of the built CSS has a `:has()` on the way to a target that names
// nothing: `.list:has(.menu) .trail > *`, `:has(…) > :first-child`.
//
// Chromium keeps one set of what to restyle when a `:has()` may have changed. A
// target without a class, an attribute, an id or a tag makes that set "every
// descendant", and then any element that comes or goes anywhere can restyle the
// whole page (about 6,400 elements instead of 105 on the Atlas wall, in some page
// loads and not in others, so a browser test finds it only now and then). One such
// rule is enough, on every page of every app that loads the CSS.
//
// The way out: name the target (`> [data-slot="amount"]`), or ask the question
// without `:has()`, by a part that is on the path anyway (row-phone.css) or by an
// attribute the component writes. A `:has()` on the target itself is no problem.
//
// Reads every .css file of the build, after nesting is flattened. Exits 1 with one
// line per selector.
// Usage: node apps/docs/scripts/check-has-targets.mjs [storybook-static]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Splits at top level: not inside brackets, strings or an escape. */
function split(text, isBreak) {
  const out = [""];
  let depth = 0;
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") {
      out[out.length - 1] += c + (text[++i] ?? "");
      continue;
    }
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (!quote && depth === 0 && isBreak(c)) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/** The functional pseudo-classes of a compound, `[name, argument]`, and the text without them. */
function functions(compound) {
  const found = [];
  let rest = "";
  for (let i = 0; i < compound.length; i++) {
    if (compound[i] === "\\") {
      rest += compound[i] + (compound[++i] ?? "");
      continue;
    }
    const name = /^::?([a-z-]+)\(/.exec(compound.slice(i))?.[1];
    if (!name) {
      rest += compound[i];
      continue;
    }
    const from = i + compound.slice(i).indexOf("(") + 1;
    let depth = 1;
    let to = from;
    for (; depth && to < compound.length; to++) {
      if (compound[to] === "\\") to++;
      else if (compound[to] === "(") depth++;
      else if (compound[to] === ")") depth--;
    }
    found.push([name, compound.slice(from, to - 1)]);
    i = to - 1;
  }
  return { found, rest };
}

/** Whether `selector` ends in a target that names nothing, with a `:has()` before it. */
function isWide(selector, behindHas = false) {
  const parts = split(selector, (c) => " >+~".includes(c));
  const { found, rest } = functions(parts.at(-1) ?? "");
  const asked =
    behindHas || parts.slice(0, -1).some((part) => part.includes(":has("));
  // A class, an id, an attribute or a tag; pseudo-classes and `*` name nothing.
  if (rest.replace(/::?[a-z-]+/g, "").replace(/[*&]/g, "") !== "") return false;
  const lists = found.filter(([name]) => ["is", "where"].includes(name));
  // `:is(a, b)` names its target when every branch does.
  return lists.length
    ? lists.every(([, list]) =>
        split(list, (c) => c === ",").some((branch) => isWide(branch, asked)),
      )
    : asked;
}

/** The selectors of `css` that make a `:has()` restyle every descendant. */
export function wideHasTargets(css) {
  const wide = new Set();
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, prelude] of text.matchAll(/(?:^|[{};])([^{};]+)(?=\{)/g)) {
    if (!prelude.includes(":has(") || prelude.trim().startsWith("@")) continue;
    for (const selector of split(prelude, (c) => c === ","))
      // What a quoted value says is no question: [title=":has(…)"].
      if (isWide(selector.replace(/"[^"]*"|'[^']*'/g, '""'))) wide.add(selector);
  }
  return [...wide];
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = resolve(process.argv[2] ?? join(here, "../storybook-static"));
  const files = existsSync(root)
    ? readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name.endsWith(".css"))
        .map((e) => join(e.parentPath, e.name))
    : [];
  const all = files.map((file) => [file, readFileSync(file, "utf8")]);
  const asking = all.filter(([, css]) => css.includes(":has(")).length;
  if (!asking) {
    console.error(
      `✗ no CSS with a :has() under ${root}: run pnpm kit:build, or this check reads the wrong files`,
    );
    process.exit(1);
  }
  let bad = 0;
  for (const [file, css] of all)
    for (const selector of wideHasTargets(css)) {
      bad++;
      console.error(
        `✗ ${relative(root, file)}: ${selector}\n  a target that names nothing behind a :has() lets any change restyle the whole page: name the target, or ask without :has() (apps/docs/scripts/check-has-targets.mjs)`,
      );
    }
  if (!bad)
    console.log(
      `✓ :has(): every target behind one has a name (${files.length} CSS files)`,
    );
  process.exit(bad ? 1 : 0);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) main();
