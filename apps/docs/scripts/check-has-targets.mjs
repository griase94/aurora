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
// (`> :where([data-bar], [data-main])` adds no weight), or ask without `:has()`: by a
// part that is on the path anyway (row-phone.css) or by an attribute the component
// writes. Tailwind's `group-has-*` is always such a rule. A `:has()` on the target
// itself is none, and neither is one with a `+` or a `~` right behind it: that
// restyles siblings only.
//
// A second kind fails as well: rules that can restyle a whole long list when a few of
// its rows change (on a list of 200 rows where five change: 6,311 elements a time, 370
// without these rules). Each hides behind the others: one is enough. Two shapes:
// - Behind a `:has()` the target has only a tag or a `[data-slot=…]` for a name, and
//   most elements have those. A class or an id helps, wherever it stands in the
//   target; another attribute only in front of the `[data-slot]`, because Chromium
//   goes by the first one; an `:is(.name)` beside the `[data-slot]` does not
//   (beside a tag it is reported too, though not measured).
// - The same, or no name at all, behind a `+` or a `~`: in a list the siblings are
//   the list.
// A class that all parts of a row share can cost as much; this check cannot see that.
// There the row notes its state in a custom property and its parts read it (the ring
// and the band in Table.svelte). Svelte's scope class is such a class: cheap in a part
// that a page has once, dear in a row.
//
// A third kind has no `:has()` at all and costs the same: `[data-slot=a] + …` and
// `[data-slot=a] ~ …`, when the target has no name of its own either. Chromium goes by
// the attribute's name once more, so any part with a `data-slot` that comes or goes, a
// row for one, may have been the `a`: everything beside and below it is restyled. The
// way out: ask for the part in front by a class only it has (`.a + …`, without the
// `[data-slot]`), and then the target may be anything. `* + *` is the same in full: any
// element may be the first. `:where(:not(:first-child))` says it without a `+`.
//
// The few that stay are in KNOWN, with the reason.
//
// The shapes in tests/unit/kit-has-targets.test.ts were measured in Chromium, those of
// the first list on a page of 2,000 elements, most of the second on one of 6,200.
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

/** Whether a compound has any name: a class, an id, an attribute, a tag. */
const hasName = (rest) =>
  rest.replace(/::?[a-z-]+/g, "").replace(/[*&]/g, "") !== "";
/**
 * Whether Chromium finds the target by a name of its own: a class or an id, else
 * the first attribute. A `[data-slot]` in front hides every attribute after it.
 */
const hasOwnName = (rest) =>
  /[.#]/.test(rest.replace(/\[[^\]]*\]/g, "")) ||
  (/\[([\w-]+)/.exec(rest)?.[1] ?? "data-slot") !== "data-slot";

/**
 * Whether `selector` makes the set wide. `strict`, for the report: a shared name is
 * none, and a `+` or a `~` behind the question is no way out. `asked` when a
 * `:has()` stands before `selector`.
 */
function isWide(selector, strict, asked = false) {
  const parts = split(selector, " >+~");
  const target = parts.pop()?.[0] ?? "";
  const { found, rest } = functions(target);
  // Right after the question a `+` or a `~` keeps the restyle to the siblings.
  const behind =
    asked ||
    parts.some(
      ([part, next]) => part.includes(HAS) && (strict || !"+~".includes(next)),
    );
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
      .some((branch) => branch.includes(HAS) && isWide(branch, strict))
  )
    return true;
  if (!behind) return false;
  if (hasName(rest)) return strict && !hasOwnName(rest);
  // `:is(a, b)` names its target when every branch does.
  return !lists.some((list) =>
    list.every((branch) => !isWide(branch, strict, true)),
  );
}

/** Whether a compound asks for a `data-slot`, itself or in a list of it. */
function asksSlot(compound) {
  const { found, rest } = functions(compound);
  return (
    /\[data-slot\b(?!-)/.test(rest) ||
    found.some(
      ([name, list]) =>
        ["is", "where"].includes(name) &&
        split(list, ",").some(([branch]) =>
          asksSlot(split(branch, " >+~").at(-1)?.[0] ?? ""),
        ),
    )
  );
}

/** Whether every element answers to a compound: `*`, `:not(.a)`, or a list with such a branch. */
function asksAll(compound) {
  const { found, rest } = functions(compound);
  if (rest.replace(/[*&]/g, "")) return false;
  return found
    .filter(([name]) => name !== "not")
    .every(
      ([name, list]) =>
        ["is", "where"].includes(name) &&
        split(list, ",").some(([branch]) =>
          asksAll(split(branch, " >+~").at(-1)?.[0] ?? ""),
        ),
    );
}

/**
 * Whether a compound has a name of its own, by itself or in every branch of a list.
 * Svelte's scope class is none: every element of the component has it.
 */
function isNamed(compound) {
  const { found, rest } = functions(compound);
  return (
    hasOwnName(rest.replace(/\.svelte-\w+/g, "")) ||
    found.some(
      ([name, list]) =>
        ["is", "where"].includes(name) &&
        split(list, ",").every(([branch]) =>
          isNamed(split(branch, " >+~").at(-1)?.[0] ?? ""),
        ),
    )
  );
}

/**
 * Whether a `+` or a `~` leads from a `data-slot` to a target without a name of its own,
 * or from any element to any.
 */
function isBesideSlot(selector) {
  const parts = split(selector, " >+~");
  const target = parts.at(-1)?.[0] ?? "";
  if (
    !isNamed(target) &&
    parts.some(
      ([part, next]) =>
        next &&
        "+~".includes(next) &&
        (asksSlot(part) || (asksAll(part) && !hasName(functions(target).rest))),
    )
  )
    return true;
  // As with a question: what stands in a list is judged there.
  return parts.some(([part]) =>
    functions(part).found.some(
      ([name, list]) =>
        ["is", "where", "not"].includes(name) &&
        split(list, ",").some(([branch]) => isBesideSlot(branch)),
    ),
  );
}

/** Every selector of `css` that `wanted` takes, in full: a nested rule's with its parents'. */
function selectorsOf(css, wanted) {
  const text = css
    // Out with the comments; in a quoted value no sign means anything. An escape
    // outside one passes as it is: Tailwind writes `content-[""]` as `\"\"`.
    .replace(
      /\\[\s\S]|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g,
      (s) =>
        s.startsWith("\\")
          ? s
          : s.startsWith("/*")
            ? ""
            : s.replace(/[^\w"' -]/g, "_"),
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
    for (const selector of own) if (wanted(selector)) found.add(selector);
  }
  return [...found];
}

const askingSelectors = (css) => selectorsOf(css, (s) => s.includes(HAS));

/** The selectors of `css` that make a `:has()` restyle every descendant. */
export function wideHasTargets(css) {
  return askingSelectors(css).filter((selector) => isWide(selector, false));
}

/**
 * The selectors that can restyle a whole list: no name of its own for the target.
 * Without those that {@link wideHasTargets} finds.
 */
export function sharedHasTargets(css) {
  return askingSelectors(css).filter(
    (selector) => isWide(selector, true) && !isWide(selector, false),
  );
}

/** The selectors that restyle what stands beside any part with a `data-slot`. */
export function besideSlotTargets(css) {
  return selectorsOf(css, (s) => /[+~]/.test(s)).filter(isBesideSlot);
}

/** The rules of the second kind that stay, by how the built selector begins. */
const KNOWN = [
  // The Handbook's own pages, whatever stands behind these: no app loads them.
  ".sbdocs ",
  ".dark .docblock-argstable ",
];
const isKnown = (selector) => KNOWN.some((start) => selector.startsWith(start));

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
  let known = 0;
  for (const [file, css] of all)
    for (const selector of new Set(sharedHasTargets(css))) {
      if (isKnown(selector)) {
        known++;
        continue;
      }
      bad++;
      console.error(
        `✗ ${relative(root, file)}: ${selector}\n  in a long list this can restyle every row when a few change: behind the :has() the target has only a tag, a [data-slot] or a place behind a sibling for a name. Name it by a class, or by an attribute of its own in front of the [data-slot] (apps/docs/scripts/check-has-targets.mjs)`,
      );
    }
  for (const [file, css] of all)
    for (const selector of new Set(besideSlotTargets(css))) {
      bad++;
      console.error(
        `✗ ${relative(root, file)}: ${selector}\n  in a long list this restyles every row when one comes or goes: a + or a ~ leads from a [data-slot], or from any element, to a target without a name of its own. Ask for the part in front by a class only it has, in place of its [data-slot]: .my-part + …, and write * + * as :where(:not(:first-child)) (apps/docs/scripts/check-has-targets.mjs)`,
      );
    }
  if (!bad)
    console.log(
      `✓ :has(), + and ~: every target behind one can be told from the rest (${asking} selectors in ${files.length} CSS files, ${known} known without)`,
    );
  process.exit(bad ? 1 : 0);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) main();
