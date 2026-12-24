#!/usr/bin/env node
// No rule of the built CSS has a `:has()` on the way to a target that names
// nothing: `.list:has(.menu) .trail > *`, `:has(…) > :first-child`.
//
// Chromium keeps one set, for the whole page, of what to restyle when a `:has()`
// may have changed. A target without a class, an attribute, an id or a tag makes
// that set "every descendant", and from then on any element that comes or goes
// restyles everything under each ancestor some `:has()` asks about, up to the whole
// page (about 6,400 elements instead of 105 on the Atlas wall; in some page loads
// only, so a browser test finds it now and then). One such rule is enough, on every
// page of every app that loads the CSS.
//
// The way out: name the target by a class or an attribute only it has
// (`> :where([data-bar], [data-main])` adds no weight), or ask without `:has()`: by a part that is on the path anyway
// (row-phone.css) or by an attribute the component writes. Tailwind's `group-has-*`
// is always such a rule. A `:has()` on the target itself is none, and neither is one
// with a `+` or a `~` right behind it: that restyles siblings only.
//
// A second list is a report and fails nothing yet: targets behind a `:has()` that
// have only a tag or a `[data-slot=…]` for a name. Most elements share those, so in a
// long list such a rule can restyle every row when a few change (on a list of 200
// rows where five change: 6,311 elements a time, 370 without these rules). A name
// that every row's parts share costs the same, and this check cannot see that.
//
// The shapes of the first list in tests/unit/kit-has-targets.test.ts were measured in Chromium, each
// on a page of 2,000 elements.
//
// Reads every .css file of the build and exits 1 with one line per selector. Not
// judged: the prelude of an `@scope`.
// Usage: node apps/docs/scripts/check-has-targets.mjs [storybook-static]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Splits at top level, not inside brackets or an escape: `[text, the break after it]`. */
function split(text, breaks) {
  const out = [["", ""]];
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const last = out.at(-1);
    if (c === "\\") {
      last[0] += c + (text[++i] ?? "");
      continue;
    }
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (depth || !breaks.includes(c)) last[0] += c;
    else if (last[0]) {
      last[1] = c;
      out.push(["", ""]);
    }
    // `a > b`: the spaces around a combinator are no break of their own.
    else if (c !== " " && out.length > 1) out.at(-2)[1] = c;
  }
  return out.filter(([part]) => part);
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

const HAS = ":has(";

/** What names a target: a class, an id, an attribute or a tag; pseudo-classes and `*` do not. */
const anyName = (rest) =>
  rest.replace(/::?[a-z-]+/g, "").replace(/[*&]/g, "") !== "";
/** The same without what most elements share: a tag, `data-slot`. */
const ownName = (rest) =>
  /[.#]|\[/.test(
    rest
      .replace(/::?[a-z-]+/g, "")
      .replace(/\[data-slot(?![\w-])[^\]]*\]/g, ""),
  );

/**
 * Whether `selector` makes the set wide: its target has no name by `named`.
 * `asked` when a `:has()` stands before it.
 */
function isWide(selector, named, asked = false) {
  const parts = split(selector, " >+~");
  const target = parts.pop()?.[0] ?? "";
  const { found, rest } = functions(target);
  // Right after the question a `+` or a `~` keeps the restyle to the siblings.
  const behind =
    asked ||
    parts.some(([part, next]) => part.includes(HAS) && !"+~".includes(next));
  const branches = (...names) =>
    found
      .filter(([name]) => names.includes(name))
      .map(([, list]) => split(list, ",").map(([branch]) => branch));
  const lists = branches("is", "where");
  // A question inside a list is judged there: the name beside it does not help
  // (`.group-has-x:is(.group:has(.x) *)`, as Tailwind writes it).
  if (
    [...lists, ...branches("not")]
      .flat()
      .some((branch) => branch.includes(HAS) && isWide(branch, named))
  )
    return true;
  if (!behind || named(rest)) return false;
  // `:is(a, b)` names its target when every branch does.
  return !lists.some((list) =>
    list.every((branch) => !isWide(branch, named, true)),
  );
}

/** Every selector of `css` with a `:has()`, in full: a nested rule's with its parents'. */
function askingSelectors(css) {
  const text = css
    // Out with the comments; in a quoted value no sign means anything.
    .replace(
      /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g,
      (s) => (s.startsWith("/*") ? "" : s.replace(/[^\w"' -]/g, "_")),
    )
    .replace(/\s+/g, " ");
  const found = new Set();
  // The selectors around the place being read; an at-rule hands its parent's on.
  const open = [[]];
  let from = 0;
  for (const { 0: mark, index } of text.matchAll(/\\.|[{};]/g)) {
    if (mark.startsWith("\\")) continue;
    const prelude = text.slice(from, index).trim();
    from = index + 1;
    if (mark === "}") open.pop();
    if (mark !== "{") continue;
    const around = open.at(-1) ?? [];
    if (prelude.startsWith("@")) {
      open.push(around);
      continue;
    }
    const parent = around.length ? `:is(${around.join(",")})` : "";
    const own = split(prelude, ",").map(([selector]) => {
      const s = selector.trim();
      if (!parent) return s;
      if (/(?<!\\)&/.test(s)) return s.replace(/(?<!\\)&/g, () => parent);
      return /^[>+~]/.test(s) ? parent + s : `${parent} ${s}`;
    });
    open.push(own);
    for (const selector of own) if (selector.includes(HAS)) found.add(selector);
  }
  return [...found];
}

/** The selectors of `css` that make a `:has()` restyle every descendant. */
export function wideHasTargets(css) {
  return askingSelectors(css).filter((selector) => isWide(selector, anyName));
}

/** Those whose target has only a name that most elements share. */
export function sharedHasTargets(css) {
  return askingSelectors(css).filter(
    (selector) => isWide(selector, ownName) && !isWide(selector, anyName),
  );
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
  const asking = all.reduce((n, [, css]) => n + askingSelectors(css).length, 0);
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
      `✓ :has(): every target behind one has a name (${asking} selectors in ${files.length} CSS files)`,
    );
  const shared = all
    .map(([file, css]) => [file, [...new Set(sharedHasTargets(css))]])
    .filter(([, selectors]) => selectors.length);
  if (shared.length)
    console.log(
      "\n! :has(): a report, no failure. Only a tag or a [data-slot] names the target of the selectors below, and most elements have those: in a long list such a rule can restyle every row when a few change. In a new rule, name the target by a class or an attribute only it has:",
    );
  for (const [file, selectors] of shared) {
    console.log(`  ${relative(root, file)}: ${selectors.length}`);
    for (const selector of selectors) console.log(`    ${selector}`);
  }
  process.exit(bad ? 1 : 0);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) main();
