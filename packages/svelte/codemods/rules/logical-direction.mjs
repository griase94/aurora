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

/**
 * @typedef {{
 *   notes: { line: number, note: string }[],
 *   text: string,
 *   centred: boolean,
 *   bg: boolean,
 *   invalid: boolean,
 *   skipKeys: boolean,
 * }} Ctx
 * `text` is the text whose indices the scan reports; every rewrite keeps the
 * newlines, so a line counted in it holds for the whole file.
 */

/** Records a manual note for the place at `index` of `cx.text`. */
function note(
  /** @type {Ctx} */ cx,
  /** @type {number} */ index,
  /** @type {string} */ msg,
) {
  const line = cx.text.slice(0, index).split("\n").length;
  cx.notes.push({ line, note: msg });
}

/** What a class list as a whole says: centring and physical backgrounds. */
function listFlags(/** @type {Ctx} */ cx, /** @type {string} */ raw) {
  cx.centred = /\btranslate-x\b/.test(raw);
  cx.bg =
    /\bbg-(?:left|right)\b|\bbg-(?:position-|position:)?\[(?:[^\]_]*_)*(?:left|right)[_\]]/.test(
      raw,
    ) || /\bbg-\[position:(?:left|right)/.test(raw);
  // The field a class list lands on may place its invalid icon physically.
  cx.invalid =
    /(?:peer-|group-)?aria-invalid:(?:[^\s"'`:]+:)*!?-?(?:pl|pr|left|right)-/.test(
      raw,
    );
}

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
    if (!(centred && /^(1\/2|\[.*\]|\(.*\))$/.test(r[2])))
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

/** One class token, rewritten. `at` is its index in `cx.text`. */
function rewriteToken(
  /** @type {string} */ tok,
  /** @type {number} */ at,
  /** @type {Ctx} */ cx,
) {
  const vars = splitTop(tok);
  let util = /** @type {string} */ (vars.pop());
  const md = vars.indexOf("md");
  if (md >= 0 && vars[md + 1] === "pointer-fine") vars.splice(md, 1);
  else if (md >= 0 && vars.includes("pointer-fine"))
    note(
      cx,
      at,
      `${tok} combines md: and pointer-fine: in an order the rule leaves; drop md: by hand`,
    );
  const next = logical(util, cx.centred);
  if (next !== util) {
    if (vars.includes("rtl") || vars.includes("ltr"))
      note(
        cx,
        at,
        `${tok} is physical under an rtl: or ltr: variant; check it by hand`,
      );
    else if (cx.bg)
      note(
        cx,
        at,
        `${tok} stays: the same class list positions a background to the left or right; move both by hand`,
      );
    else if (cx.invalid)
      note(
        cx,
        at,
        `${tok} stays: the invalid icon may be positioned physically by the field; check by hand`,
      );
    else util = next;
  }
  if (/^[!-]*translate-x/.test(util))
    note(
      cx,
      at,
      `${tok} does not follow the writing direction; flip it with an rtl: variant when it means a direction`,
    );
  return [...vars, util].join(":");
}

/** Class tokens in plain text (no expressions). */
function tokens(
  /** @type {string} */ text,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
  return text.replace(/\S+/g, (t, off) => rewriteToken(t, base + off, cx));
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
      const word = s.slice(i + 1, e - 1);
      // A string compared with something, or a key of a variants table,
      // names a value, not a class.
      const compared =
        /(===|!==|==|!=)\s*$/.test(s.slice(0, i)) ||
        /^\s*(===|!==|==|!=)/.test(s.slice(e));
      const key =
        cx.skipKeys &&
        /[{,]\s*$/.test(s.slice(0, i)) &&
        /^\s*:/.test(s.slice(e));
      out += c + (compared || key ? word : tokens(word, base + i + 1, cx)) + c;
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
    cx.skipKeys = /^(?:cva|tv)\b/.test(m[0]);
    /** @type {string} */
    let done;
    let end;
    if (open === "(") {
      end = balanced(src, at - 1, "(", ")");
      if (end < 0) continue;
      listFlags(cx, src.slice(at, end - 1));
      done = exprStrings(src.slice(at, end - 1), at, cx) + ")";
    } else if (open === "{") {
      end = balanced(src, at, "{", "}");
      if (end < 0) continue;
      listFlags(cx, src.slice(at, end));
      done = "{" + exprStrings(src.slice(at + 1, end - 1), at + 1, cx) + "}";
    } else if (open === "`") {
      end = skipString(src, at);
      if (end < 0) continue;
      listFlags(cx, src.slice(at, end));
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
      listFlags(cx, src.slice(at, end));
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

const OPAQUE = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
const BG_PHYSICAL =
  /background(?:-position(?:-x)?)?\s*:(?:[^;}]*[\s,])?(?:left|right)\b/;

/** The declarations of one run of CSS text that holds no braces or strings. */
function declarations(
  /** @type {string} */ src,
  /** @type {number} */ base,
  /** @type {Ctx} */ cx,
) {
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
    .replace(/(@apply\s+)([^;}]*)/g, (_, head, list, off) => {
      listFlags(cx, list);
      return head + tokens(list, base + off + head.length, cx);
    });
}

/**
 * CSS text (a block, a file or a `style` attribute value). Strings and
 * comments stay as they are; a block that also sets a physical background
 * position is reported and left alone, declarations of nested blocks aside.
 */
function css(
  /** @type {string} */ src,
  /** @type {Ctx} */ cx,
  /** @type {number} */ base,
) {
  /** @type {{ t: string, at: number, own: boolean }[]} */
  const parts = [];
  let from = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== "{") continue;
    const e = balanced(src, i, "{", "}");
    if (e < 0) break;
    parts.push(
      { t: src.slice(from, i + 1), at: base + from, own: true },
      {
        t: css(src.slice(i + 1, e - 1), cx, base + i + 1),
        at: 0,
        own: false,
      },
      { t: "}", at: 0, own: false },
    );
    from = e;
    i = e - 1;
  }
  parts.push({ t: src.slice(from), at: base + from, own: true });
  const own = parts
    .filter((p) => p.own)
    .map((p) => p.t.replace(OPAQUE, " "))
    .join("");
  const blocked = BG_PHYSICAL.test(own);
  if (
    blocked &&
    /(?<![\w-])(?:margin|padding|border)-(?:left|right)|(?<![\w.#:@&$-])(?:left|right)\s*:|(?:text-align|float)\s*:\s*(?:left|right)/.test(
      own,
    )
  )
    note(
      cx,
      base,
      "this block sets a physical background position; its left and right properties stay, move them by hand",
    );
  return parts
    .map((p) => {
      if (!p.own || blocked) return p.t;
      let out = "";
      let last = 0;
      for (const m of p.t.matchAll(OPAQUE)) {
        out += declarations(p.t.slice(last, m.index), p.at + last, cx) + m[0];
        last = m.index + m[0].length;
      }
      return out + declarations(p.t.slice(last), p.at + last, cx);
    })
    .join("");
}

/** Applies `fn` to every opening tag; `{}` groups and quoted values hold any `>`. */
function mapTags(
  /** @type {string} */ src,
  /** @type {(tag: string, at: number) => string} */ fn,
) {
  let out = "";
  let last = 0;
  for (let i = src.indexOf("<"); i >= 0; i = src.indexOf("<", i + 1)) {
    if (!/[A-Za-z]/.test(src[i + 1] ?? "")) continue;
    let end = -1;
    for (let j = i + 1; j < src.length; j++) {
      const c = src[j];
      if (c === "{") {
        j = balanced(src, j, "{", "}") - 1;
        if (j < 0) break;
      } else if (c === '"' || c === "'") {
        j = src.indexOf(c, j + 1);
        if (j < 0) break;
      } else if (c === ">") {
        end = j + 1;
        break;
      }
    }
    if (end < 0) continue;
    out += src.slice(last, i) + fn(src.slice(i, end), i);
    last = end;
    i = end - 1;
  }
  return out + src.slice(last);
}

/** Whether a tag's `style:background` directive may place a physical side. */
function backgroundSide(/** @type {string} */ tag) {
  const m =
    /\bstyle:background(?:-position(?:-x)?)?(?:\s*=\s*("[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}))?/.exec(
      tag,
    );
  if (!m) return false;
  const v = m[1];
  if (!v) return true;
  if (/\b(?:left|right)\b/.test(v)) return true;
  // A quoted value or a lone string literal names its side; anything else is dynamic.
  return !/^(?:"[^"]*"|'[^']*'|\{\s*(?:"[^"]*"|'[^']*')\s*\})$/.test(v);
}

/** Where `<style>` blocks and `style` attributes live in a Svelte file. */
function svelteCss(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  cx.text = src;
  let out = src.replace(
    /(\bstyle\s*=\s*)("[^"]*"|'[^']*')/g,
    (_, head, val, off) => {
      const q = val[0];
      return head + q + css(val.slice(1, -1), cx, off + head.length + 1) + q;
    },
  );
  cx.text = out;
  out = mapTags(out, (tag, off) => {
    if (backgroundSide(tag)) {
      if (new RegExp(PROP_DIRECTIVE.source).test(tag))
        note(
          cx,
          off,
          "this element sets a background position with a style: directive that may be physical; its style: left and right properties stay, move them by hand",
        );
      return tag;
    }
    return tag.replace(
      PROP_DIRECTIVE,
      (_, p) => `style:${/** @type {Record<string, string>} */ (CSS_PROP)[p]}`,
    );
  });
  cx.text = out;
  return out.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
    (_, a, body, z, off) => a + css(body, cx, off + a.length) + z,
  );
}

const ICON =
  /(?:\b(?:Chevron|Arrow)(?:Left|Right)\w*|\b(?:chevron|arrow)-(?:left|right)\b)/g;

/** Notes for icons that point left or right, one per use without a flip. */
function icons(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  cx.text = src;
  /** @type {Map<string, { at: number, name: string, imported: boolean }[]>} */
  const unflipped = new Map();
  /** @type {Map<string, { at: number, name: string }>} */
  const imports = new Map();
  for (const m of src.matchAll(ICON)) {
    const i = m.index;
    if (/["'`]/.test(src[i - 1] ?? "") && src[i - 1] === src[i + m[0].length])
      continue;
    const to = src.indexOf("\n", i);
    const line = src.slice(
      src.lastIndexOf("\n", i - 1) + 1,
      to < 0 ? undefined : to,
    );
    if (line.includes("rtl:-scale-x")) continue;
    const key = m[0].toLowerCase().replace("-", "");
    if (/^\s*import\b|\bfrom\s+["']/.test(line)) {
      if (!imports.has(key)) imports.set(key, { at: i, name: m[0] });
    } else
      unflipped.set(key, [
        ...(unflipped.get(key) ?? []),
        { at: i, name: m[0], imported: false },
      ]);
  }
  const msg = (/** @type {string} */ name) =>
    `${name} points left or right; when it means next or previous, add rtl:-scale-x-100 by hand`;
  for (const uses of unflipped.values())
    for (const u of uses) note(cx, u.at, msg(u.name));
  // An icon only imported (its uses all flipped or elsewhere) needs no note.
}

/** `class:ml-2={…}` directives with a physical utility. */
function directives(/** @type {string} */ src, /** @type {Ctx} */ cx) {
  cx.text = src;
  for (const m of src.matchAll(/\bclass:([^\s=>{}]+)/g)) {
    const vars = splitTop(m[1]);
    const util = /** @type {string} */ (vars.pop());
    if (logical(util, false) !== util)
      note(
        cx,
        m.index,
        `class:${m[1]} names a physical utility; rename the directive by hand`,
      );
  }
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "logical-direction",
  description:
    "Rewrites physical left and right (ml-, pr-, left-, border-l, text-left, margin-left, float: left) to logical start and end, and md:pointer-fine: to pointer-fine:.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path) {
    /** @type {Ctx} */
    const cx = {
      notes: [],
      text,
      centred: false,
      bg: false,
      invalid: false,
      skipKeys: false,
    };
    let out = text;
    if (path.endsWith(".css")) out = css(out, cx, 0);
    else {
      out = classes(out, cx);
      if (path.endsWith(".svelte")) {
        out = svelteCss(out, cx);
        directives(out, cx);
      }
      icons(out, cx);
    }
    cx.notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
    return {
      text: out,
      manual: [...new Set(cx.notes.map((n) => `line ${n.line}: ${n.note}`))],
    };
  },
};

export default rule;
