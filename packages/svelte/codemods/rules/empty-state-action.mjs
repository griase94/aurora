/**
 * Moves EmptyState callers to the 0.6 API. Plain Node, no dependencies.
 *
 *   `cta` becomes `action` on every `<EmptyState>`: the attribute
 *     (`cta={x}` to `action={x}`, the shorthand `{cta}` to `action={cta}`)
 *     and a `{#snippet cta()}` written as the element's direct content.
 *
 * Left alone and reported, because the choice is the caller's:
 *   an `<EmptyState>` without `headingLevel` (2 directly under the page h1,
 *     3 under a section h2; until 0.7 it renders an h3);
 *   `pose=` (deprecated: pass the picture through `illustration`, whose
 *     drawing is the application's own).
 * A tag that spreads props (`{...props}`) may carry them, so it gets no note.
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

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "empty-state-action",
  description:
    "Renames EmptyState's deprecated `cta` snippet to `action`, and lists the EmptyStates that pass `pose` or no `headingLevel`.",
  files: "**/*.svelte",
  apply(text) {
    /** @type {string[]} */
    const manual = [];
    let out = "";
    let from = 0;
    const open = /<EmptyState(?=[\s/>])/g;
    /** @type {RegExpExecArray | null} */
    let m;
    while ((m = open.exec(text))) {
      const end = tagEnd(text, m.index + m[0].length);
      if (end < 0) break;
      const line = lineOf(text, m.index);
      let tag = text.slice(m.index, end + 1);
      tag = tag
        .replace(/(\s)cta=\{/g, "$1action={")
        .replace(/(\s)\{cta\}/g, "$1action={cta}");
      const spreads = /\{\.\.\./.test(tag);
      if (!/\sheadingLevel=/.test(tag) && !spreads)
        manual.push(
          `line ${line}: EmptyState without headingLevel: choose one (2 under the page h1, 3 under a section h2)`,
        );
      if (/\spose=/.test(tag))
        manual.push(
          `line ${line}: EmptyState pose is deprecated: pass the picture through illustration`,
        );
      let next = end + 1;
      // The element's own content, up to its closing tag (no nested EmptyState).
      if (!tag.endsWith("/>")) {
        const close = text.indexOf("</EmptyState>", next);
        const nested = text.indexOf("<EmptyState", next);
        if (close >= 0 && (nested < 0 || nested > close)) {
          const body = text
            .slice(next, close)
            .replace(/\{#snippet cta\(/g, "{#snippet action(");
          tag += body;
          next = close;
        }
      }
      out += text.slice(from, m.index) + tag;
      from = next;
      open.lastIndex = next;
    }
    out += text.slice(from);
    return { text: out, manual };
  },
};

export default rule;
