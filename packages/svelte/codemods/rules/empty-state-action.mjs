/**
 * Moves EmptyState callers to the 0.7 API. Plain Node, no dependencies.
 *
 *   `cta` becomes `action` on every `<EmptyState>`: the attribute
 *     (`cta={x}` to `action={x}`, the shorthand `{cta}` to `action={cta}`)
 *     and a `{#snippet cta()}` written as the element's direct content.
 *
 * Left alone and reported, because the choice is the caller's:
 *   an `<EmptyState>` without `headingLevel` (2 directly under the page h1,
 *     3 under a section h2; until a cleanup release it renders an h3);
 *   `pose=` (deprecated: pass the picture through `illustration`, whose
 *     drawing is the application's own).
 * A tag that spreads props (`{...props}`) gets "check headingLevel" instead;
 * the shorthand `{headingLevel}` counts as given, `{pose}` as `pose=`.
 * A `{#snippet cta()}` is renamed only as a direct child of the EmptyState;
 * inside another element (a Card) it is reported, inside a nested EmptyState
 * that one's own scan renames it.
 *
 * Known gaps: an import renamed (`EmptyState as Empty`) is not found, and
 * commented-out markup is scanned like live markup.
 */

/** Where the opening tag that starts at `at` ends (its `>`), braces and quotes skipped. */
function tagEnd(/** @type {string} */ text, /** @type {number} */ at) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (depth === 0 && (c === '"' || c === "'")) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return i;
  }
  return -1;
}

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

const VOID = new Set([
  "br",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "wbr",
  "area",
  "base",
  "col",
  "embed",
  "track",
]);

/**
 * Walks an EmptyState's content up to its closing tag. A `{#snippet cta(` at
 * depth 0 is the EmptyState's own and is renamed; one inside another element
 * belongs to that element (a Card's, say) and is only reported. A nested
 * EmptyState owns its direct snippets itself (its own scan renames them).
 */
function scanBody(
  /** @type {string} */ text,
  /** @type {number} */ start,
  /** @type {{ at: number, len: number, repl: string }[]} */ edits,
  /** @type {string[]} */ manual,
) {
  /** @type {string[]} */
  const stack = [];
  const token =
    /<\/([\w.:-]+)\s*>|<([A-Za-z][\w.:-]*)(?=[\s/>])|\{#snippet cta\(/g;
  token.lastIndex = start;
  /** @type {RegExpExecArray | null} */
  let t;
  while ((t = token.exec(text))) {
    if (t[1]) {
      if (stack.length === 0) return;
      const i = stack.lastIndexOf(t[1]);
      if (i >= 0) stack.length = i;
    } else if (t[2]) {
      const end = tagEnd(text, t.index + t[0].length);
      if (end < 0) return;
      if (!text.slice(t.index, end + 1).endsWith("/>") && !VOID.has(t[2]))
        stack.push(t[2]);
      token.lastIndex = end + 1;
    } else if (stack.length === 0) {
      edits.push({ at: t.index + "{#snippet ".length, len: 3, repl: "action" });
    } else if (stack[stack.length - 1] !== "EmptyState") {
      manual.push(
        `line ${lineOf(text, t.index)}: snippet cta inside <${stack[stack.length - 1]}> within an EmptyState: left alone, rename it by hand if it is EmptyState's`,
      );
    }
  }
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "empty-state-action",
  description:
    "Renames EmptyState's deprecated `cta` snippet to `action`, and lists the EmptyStates that pass `pose` or no `headingLevel`.",
  files: "**/*.svelte",
  apply(text) {
    /** @type {string[]} */
    const manual = [];
    /** @type {{ at: number, len: number, repl: string }[]} */
    const edits = [];
    const open = /<EmptyState(?=[\s/>])/g;
    /** @type {RegExpExecArray | null} */
    let m;
    while ((m = open.exec(text))) {
      const end = tagEnd(text, m.index + m[0].length);
      if (end < 0) break;
      const line = lineOf(text, m.index);
      const tag = text.slice(m.index, end + 1);
      const rename = (/** @type {RegExp} */ re, /** @type {string} */ to) => {
        for (const hit of tag.matchAll(re))
          edits.push({
            at: m.index + hit.index,
            len: hit[0].length,
            repl: hit[0].replace(re, to),
          });
      };
      rename(/(\s)cta=\{/g, "$1action={");
      rename(/(\s)\{cta\}/g, "$1action={cta}");
      if (/\{\.\.\./.test(tag))
        manual.push(
          `line ${line}: EmptyState spreads props: check that headingLevel is among them`,
        );
      else if (!/\sheadingLevel=|\s\{headingLevel\}/.test(tag))
        manual.push(
          `line ${line}: EmptyState without headingLevel: choose one (2 under the page h1, 3 under a section h2)`,
        );
      if (/\spose=|\s\{pose\}/.test(tag))
        manual.push(
          `line ${line}: EmptyState pose is deprecated: pass the picture through illustration`,
        );
      if (!tag.endsWith("/>")) scanBody(text, end + 1, edits, manual);
      open.lastIndex = end + 1;
    }
    edits.sort((x, y) => x.at - y.at);
    let out = "";
    let from = 0;
    for (const e of edits) {
      out += text.slice(from, e.at) + e.repl;
      from = e.at + e.len;
    }
    out += text.slice(from);
    manual.sort((x, y) => Number(x.match(/\d+/)) - Number(y.match(/\d+/)));
    return { text: out, manual };
  },
};

export default rule;
