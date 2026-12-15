/**
 * Moves list-style UI code from physical to logical direction (charter rules
 * C-RTL-1 and C-RESP-1). Plain Node, no dependencies.
 *
 *   Tailwind utilities in class strings: `ml-2` becomes `ms-2`, `pr-4` `pe-4`,
 *     `left-0` `start-0`, `border-l` `border-s`, `rounded-tl` `rounded-ss`,
 *     `text-right` `text-end`. Variants (`hover:`, `sm:`), the `-` and `!`
 *     forms and arbitrary values keep their place. Only class contexts are
 *     read: `class=` / `className=` attributes, `class:`-less object keys, and
 *     the string arguments of `cn`, `clsx`, `twMerge`, `cva`, `tv`,
 *     `classNames` and `cx`. Prose, ids and other strings are never touched.
 *   CSS in `<style>` blocks, `.css` files and `style` attributes (and
 *     `style:` directives): `margin-left` becomes `margin-inline-start`,
 *     `left` `inset-inline-start`, `text-align: left` `start`, `float: left`
 *     `inline-start`, `border-top-left-radius` `border-start-start-radius`.
 *   `md:pointer-fine:X` becomes `pointer-fine:X`: a control's height step
 *     follows the pointer, not the window.
 *
 * Left alone and reported: `translate-x` utilities (physical, and a centring
 * `left-1/2` next to one is direction-neutral, so both stay), tokens under an
 * `rtl:` or `ltr:` variant (they are physical on purpose), and chevron and
 * arrow icons, which need `rtl:-scale-x-100` by hand when they mean next or
 * previous.
 */

/** @typedef {{ manual: { index: number, note: string }[] }} Ctx */

/** Quote end: the index after the string that opens at `i`, or -1. */
function skipString(/** @type {string} */ s, /** @type {number} */ i) {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") j++;
    else if (q === "`" && c === "$" && s[j + 1] === "{") {
      const e = balanced(s, j + 1, "{", "}");
      if (e < 0) return -1;
      j = e - 1;
    } else if (c === q) return j + 1;
    else if (q !== "`" && c === "\n") return -1;
  }
  return -1;
}

/** The index after the bracket that closes the one at `i`, or -1. */
function balanced(
  /** @type {string} */ s,
  /** @type {number} */ i,
  /** @type {string} */ open,
  /** @type {string} */ close,
) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '"' || c === "'" || c === "`") {
      const e = skipString(s, j);
      if (e < 0) return -1;
      j = e - 1;
    } else if (c === "/" && s[j + 1] === "/") {
      j = s.indexOf("\n", j);
      if (j < 0) return -1;
    } else if (c === "/" && s[j + 1] === "*") {
      const e = s.indexOf("*/", j + 2);
      if (e < 0) return -1;
      j = e + 1;
    } else if (c === open) depth++;
    else if (c === close && --depth === 0) return j + 1;
  }
  return -1;
}

/** Splits a token at the colons outside `[]` and `()`. */
function splitTop(/** @type {string} */ tok) {
  /** @type {string[]} */
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < tok.length; i++) {
    const c = tok[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth = Math.max(0, depth - 1);
    else if (c === ":" && depth === 0) {
      parts.push(tok.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(tok.slice(from));
  return parts;
}

const SIDE = /** @type {Record<string, string>} */ ({ l: "s", r: "e" });
const CORNER = /** @type {Record<string, string>} */ ({
  tl: "ss",
  tr: "se",
  bl: "es",
  br: "ee",
});

/** The logical form of one utility (no variants), or the utility itself. */
function logical(/** @type {string} */ util, /** @type {boolean} */ centred) {
  const m = /^(!?-?)(.*?)(!?)$/.exec(util);
  if (!m) return util;
  const [, pre, b, post] = /** @type {string[]} */ (m);
  /** @type {RegExpExecArray | null} */
  let r;
  let out = b;
  if ((r = /^(scroll-)?([mp])([lr])-(.+)$/.exec(b)))
    out = `${r[1] ?? ""}${r[2]}${SIDE[r[3]]}-${r[4]}`;
  else if ((r = /^(left|right)-(.+)$/.exec(b))) {
    if (!(centred && r[2] === "1/2"))
      out = `${r[1] === "left" ? "start" : "end"}-${r[2]}`;
  } else if ((r = /^border-([lr])((?:-.+)?)$/.exec(b)))
    out = `border-${SIDE[r[1]]}${r[2]}`;
  else if ((r = /^rounded-([lr])((?:-.+)?)$/.exec(b)))
    out = `rounded-${SIDE[r[1]]}${r[2]}`;
  else if ((r = /^rounded-(tl|tr|bl|br)((?:-.+)?)$/.exec(b)))
    out = `rounded-${CORNER[r[1]]}${r[2]}`;
  else if ((r = /^text-(left|right)$/.exec(b)))
    out = `text-${r[1] === "left" ? "start" : "end"}`;
  return pre + out + post;
}

/** One class token, rewritten. `at` is its index in the original text. */
function rewriteToken(
  /** @type {string} */ tok,
  /** @type {number} */ at,
  /** @type {Ctx} */ cx,
  /** @type {boolean} */ centred,
) {
  const vars = splitTop(tok);
  let util = /** @type {string} */ (vars.pop());
  const i = vars.indexOf("md");
  if (i >= 0 && vars[i + 1] === "pointer-fine") vars.splice(i, 1);
  const next = logical(util, centred);
  if (next !== util) {
    if (vars.includes("rtl") || vars.includes("ltr"))
      cx.manual.push({
        index: at,
        note: `${tok} is physical under an rtl: or ltr: variant; check it by hand`,
      });
    else util = next;
  }
  if (/^[!-]*translate-x/.test(util))
    cx.manual.push({
      index: at,
      note: `${tok} does not follow the writing direction; flip it with an rtl: variant when it means a direction`,
    });
  return [...vars, util].join(":");
}

/** Class tokens in plain text (no expressions). */
function tokens(
  /** @type {string} */ text,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
  const centred = /(^|[\s:])[!-]*translate-x/.test(text);
  return text.replace(/\S+/g, (t, off) =>
    rewriteToken(t, base + off, cx, centred),
  );
}

/** Every string literal in a JavaScript expression, as class tokens. */
function exprStrings(
  /** @type {string} */ s,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
  let out = "";
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'") {
      const e = skipString(s, i);
      if (e < 0) return out + s.slice(i);
      out += c + tokens(s.slice(i + 1, e - 1), base + i + 1, cx) + c;
      i = e;
    } else if (c === "`") {
      const e = skipString(s, i);
      if (e < 0) return out + s.slice(i);
      out += "`" + template(s.slice(i + 1, e - 1), base + i + 1, cx) + "`";
      i = e;
    } else if (c === "/" && (s[i + 1] === "/" || s[i + 1] === "*")) {
      const e =
        s[i + 1] === "/" ? s.indexOf("\n", i) : s.indexOf("*/", i + 2) + 2;
      const end = e <= i + 1 ? s.length : e;
      out += s.slice(i, end);
      i = end;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** The inside of a template literal: text as tokens, `${}` as expressions. */
function template(
  /** @type {string} */ s,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
  let out = "";
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "$" && s[i + 1] === "{") {
      const e = balanced(s, i + 1, "{", "}");
      if (e < 0) break;
      out +=
        tokens(s.slice(from, i), base + from, cx) +
        "${" +
        exprStrings(s.slice(i + 2, e - 1), base + i + 2, cx) +
        "}";
      from = e;
      i = e - 1;
    }
  }
  return out + tokens(s.slice(from), base + from, cx);
}

/** A quoted attribute value: text as tokens, `{}` as expressions. */
function attrValue(
  /** @type {string} */ s,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
  let out = "";
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "{") continue;
    const e = balanced(s, i, "{", "}");
    if (e < 0) break;
    out +=
      tokens(s.slice(from, i), base + from, cx) +
      "{" +
      exprStrings(s.slice(i + 1, e - 1), base + i + 1, cx) +
      "}";
    from = e;
    i = e - 1;
  }
  return out + tokens(s.slice(from), base + from, cx);
}

const CONTEXT =
  /\b(?:class|className)\s*=\s*(?=["'{])|\b(?:class|className)\s*:\s*(?=["'`])|\b(?:cn|clsx|twMerge|cva|tv|classNames|cx)\s*\(/g;

/** Rewrites the class contexts of a script or markup file. */
function classes(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  let out = "";
  let last = 0;
  CONTEXT.lastIndex = 0;
  for (let m; (m = CONTEXT.exec(src)); ) {
    const at = m.index + m[0].length;
    const open = src[at - 1] === "(" ? "(" : src[at];
    /** @type {string} */
    let done;
    let end;
    if (open === "(") {
      end = balanced(src, at - 1, "(", ")");
      if (end < 0) continue;
      done = exprStrings(src.slice(at, end - 1), at, cx) + ")";
    } else if (open === "{") {
      end = balanced(src, at, "{", "}");
      if (end < 0) continue;
      done = "{" + exprStrings(src.slice(at + 1, end - 1), at + 1, cx) + "}";
    } else if (open === "`") {
      end = skipString(src, at);
      if (end < 0) continue;
      done = exprStrings(src.slice(at, end), at, cx);
    } else {
      // A quote: an attribute value ends at the same quote outside `{}`.
      end = -1;
      for (let j = at + 1; j < src.length; j++) {
        if (src[j] === "{") {
          j = balanced(src, j, "{", "}") - 1;
          if (j < 0) break;
        } else if (src[j] === open) {
          end = j + 1;
          break;
        }
      }
      if (end < 0) continue;
      done = open + attrValue(src.slice(at + 1, end - 1), at + 1, cx) + open;
    }
    out += src.slice(last, at) + done;
    last = end;
    CONTEXT.lastIndex = end;
  }
  return out + src.slice(last);
}

const CSS_PROP = {
  "margin-left": "margin-inline-start",
  "margin-right": "margin-inline-end",
  "padding-left": "padding-inline-start",
  "padding-right": "padding-inline-end",
  "border-left": "border-inline-start",
  "border-right": "border-inline-end",
  "border-left-width": "border-inline-start-width",
  "border-right-width": "border-inline-end-width",
  "border-left-color": "border-inline-start-color",
  "border-right-color": "border-inline-end-color",
  "border-left-style": "border-inline-start-style",
  "border-right-style": "border-inline-end-style",
  "border-top-left-radius": "border-start-start-radius",
  "border-top-right-radius": "border-start-end-radius",
  "border-bottom-left-radius": "border-end-start-radius",
  "border-bottom-right-radius": "border-end-end-radius",
  left: "inset-inline-start",
  right: "inset-inline-end",
};
const PROPS = Object.keys(CSS_PROP)
  .sort((a, b) => b.length - a.length)
  .join("|");
const PROP_DECL = new RegExp(`(?<![\\w.#:@&$-])(${PROPS})(?=\\s*:)`, "g");
const PROP_DIRECTIVE = new RegExp(`\\bstyle:(${PROPS})(?![\\w-])`, "g");
const VALUE_DECL =
  /(?<![\w-])(text-align|float)(\s*:\s*)(left|right)(?![\w-])/g;

/** CSS declarations (a block, a file or a `style` attribute value). */
function css(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  return src
    .replace(
      PROP_DECL,
      (_, p) => /** @type {Record<string, string>} */ (CSS_PROP)[p],
    )
    .replace(
      VALUE_DECL,
      (_, p, colon, v) =>
        p +
        colon +
        (p === "float" ? "inline-" : "") +
        (v === "left" ? "start" : "end"),
    )
    .replace(
      /(@apply\s+)([^;}]*)/g,
      (_, head, list, off) => head + tokens(list, off + head.length, cx),
    );
}

/** Where `<style>` blocks and `style` attributes live in a Svelte file. */
function svelteCss(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  return src
    .replace(/(\bstyle\s*=\s*)("[^"]*"|'[^']*')/g, (_, head, val) => {
      const q = val[0];
      return head + q + css(val.slice(1, -1), cx) + q;
    })
    .replace(
      PROP_DIRECTIVE,
      (_, p) => `style:${/** @type {Record<string, string>} */ (CSS_PROP)[p]}`,
    )
    .replace(
      /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
      (_, a, body, z) => a + css(body, cx) + z,
    );
}

const ICON =
  /(?:\b(?:Chevron|Arrow)(?:Left|Right)\w*|\b(?:chevron|arrow)-(?:left|right)\b)/g;

/** Notes for icons that point left or right. */
function icons(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  /** @type {Map<string, { name: string, index: number, imported: boolean, handled: boolean }>} */
  const found = new Map();
  for (const m of src.matchAll(ICON)) {
    const i = m.index;
    if (/["'`]/.test(src[i - 1] ?? "") && src[i - 1] === src[i + m[0].length])
      continue;
    const from = src.lastIndexOf("\n", i - 1) + 1;
    const to = src.indexOf("\n", i);
    const line = src.slice(from, to < 0 ? undefined : to);
    const key = m[0].toLowerCase().replace("-", "");
    const imported = /^\s*import\b|\bfrom\s+["']/.test(line);
    const had = found.get(key) ?? {
      name: m[0],
      index: i,
      imported,
      handled: false,
    };
    if (line.includes("rtl:-scale-x")) had.handled = true;
    if (had.imported && !imported)
      Object.assign(had, { name: m[0], index: i, imported });
    found.set(key, had);
  }
  for (const { name, index, handled } of found.values())
    if (!handled)
      cx.manual.push({
        index,
        note: `${name} points left or right; when it means next or previous, add rtl:-scale-x-100 by hand`,
      });
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "logical-direction",
  description:
    "Rewrites physical left and right (ml-, pr-, left-, border-l, text-left, margin-left, float: left) to logical start and end, and md:pointer-fine: to pointer-fine:.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path) {
    /** @type {Ctx} */
    const cx = { manual: [] };
    let out = text;
    if (path.endsWith(".css")) out = css(out, cx);
    else {
      out = classes(out, cx);
      if (path.endsWith(".svelte")) out = svelteCss(out, cx);
      const lineOf = (/** @type {number} */ i) =>
        out.slice(0, i).split("\n").length;
      const classNotes = cx.manual.splice(0);
      // Class rewriting keeps every newline, so original and output lines agree.
      const notes = classNotes.map((n) => ({
        line: text.slice(0, n.index).split("\n").length,
        note: n.note,
      }));
      icons(out, cx);
      for (const n of cx.manual)
        notes.push({ line: lineOf(n.index), note: n.note });
      notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
      return {
        text: out,
        manual: [...new Set(notes.map((n) => `line ${n.line}: ${n.note}`))],
      };
    }
    return { text: out, manual: [] };
  },
};

export default rule;
