/**
 * Moves Popover callers to the overlay foundation's props. Plain Node, no
 * dependencies. Only attributes change; imports keep their shape.
 *
 * Only a file that imports from `<aurora>/popover` is touched (`<aurora>` is
 * `@aurora/svelte` or a published `@<scope>/aurora-svelte`). A Popover of
 * another kit (shadcn-svelte in `$lib/components/ui/popover`) stays as
 * written.
 *
 * Rewritten on `<Popover.Content ...>` (and `<PopoverContent ...>`):
 *   `side="right"` becomes `side="end"`, `side="left"` becomes `side="start"`.
 *   `customAnchor={X}` becomes `anchor={X}`.
 *   `portalProps={{ to: X }}` becomes `portal={X}`,
 *     `portalProps={{ disabled: true }}` becomes `portal={null}`.
 *
 * Reported and left as written: a `side` expression that may be `left` or
 * `right` or is a variable, a selector string as `customAnchor` or `to`, a
 * `portalProps` that is a variable or holds more than `to`, a spread, and
 * `Popover.Portal`. In .svelte, .ts, .js and .css files also a
 * `data-side="left"` or `data-[side=left]` selector (or `right`) beside a
 * popover: with a logical side the surface carries `start` or `end`.
 *
 * Every manual note counts lines in the file as it was before the rewrite.
 */

/** Index of the last character of the string or comment at `i`; `i` for any other. */
function skip(/** @type {string} */ s, /** @type {number} */ i) {
  const c = s[i];
  if (c === '"' || c === "'" || c === "`") {
    let k = i + 1;
    while (k < s.length && s[k] !== c) {
      if (s[k] === "\\") k++;
      k++;
    }
    return k;
  }
  if (c !== "/" || s[i - 1] === "\\" || !/[/*]/.test(s[i + 1] ?? "")) return i;
  const line = s[i + 1] === "/";
  const end = s.indexOf(line ? "\n" : "*/", i + 2);
  return end < 0 ? s.length : line ? end : end + 1;
}

/** Index after the `}` that closes the `{` at `i`, skipping strings and comments. */
function closeBrace(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const end = skip(s, k);
    if (end !== k) k = end;
    else if (s[k] === "{") depth++;
    else if (s[k] === "}" && --depth === 0) return k + 1;
  }
  return s.length;
}

/**
 * Whether `x`, what follows `to:` in an object, is one expression: no comma
 * outside brackets, and no line comment that would swallow a brace after it.
 */
function single(/** @type {string} */ x) {
  let depth = 0;
  for (let k = 0; k < x.length; k++) {
    const end = skip(x, k);
    if (end !== k) {
      if (x.startsWith("//", k)) return false;
      k = end;
    } else if ("([{".includes(x[k])) depth++;
    else if (")]}".includes(x[k])) depth--;
    else if (x[k] === "," && depth === 0) return false;
  }
  return true;
}

/**
 * The opening tag at `start` whose name is `len` characters long: its
 * attributes and end.
 * @returns {{ end: number, attrs: { start: number, end: number, name: string|null, value: string|null }[] }}
 */
function scanTag(
  /** @type {string} */ s,
  /** @type {number} */ start,
  /** @type {number} */ len,
) {
  let i = start + len;
  const attrs = [];
  while (i < s.length) {
    while (/\s/.test(s[i] ?? "")) i++;
    if (s[i] === ">") return { end: i + 1, attrs };
    if (s[i] === "/" && s[i + 1] === ">") return { end: i + 2, attrs };
    const a = i;
    if (s[i] === "{") {
      i = closeBrace(s, i);
      attrs.push({ start: a, end: i, name: null, value: s.slice(a, i) });
      continue;
    }
    const m = /^[^\s=>/{]+/.exec(s.slice(i));
    if (!m) return { end: i, attrs };
    const name = m[0];
    i += name.length;
    let value = null;
    if (s[i] === "=") {
      i++;
      if (s[i] === '"' || s[i] === "'") {
        const close = s.indexOf(s[i], i + 1);
        i = close < 0 ? s.length : close + 1;
      } else if (s[i] === "{") i = closeBrace(s, i);
      else while (i < s.length && !/[\s>]/.test(s[i])) i++;
      value = s.slice(a + name.length + 1, i);
    }
    attrs.push({ start: a, end: i, name, value });
  }
  return { end: i, attrs };
}

/** The expression inside `{ ... }`, or null for any other value. */
function expr(/** @type {string|null} */ value) {
  const m = value && /^\{([\s\S]*)\}$/.exec(value);
  return m ? m[1].trim() : null;
}

/** A string literal's text (`"x"`, `'x'`, `{"x"}`), or null. */
function literal(/** @type {string|null} */ value) {
  if (value === null) return null;
  const inner = expr(value) ?? value;
  const m = /^(["'`])([^"'`{}\\$]*)\1$/.exec(inner);
  return m ? m[2] : null;
}

/** `@aurora/svelte` or a published `@<scope>/aurora-svelte`. */
const AURORA = String.raw`(?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)`;

const SOURCE = new RegExp(
  String.raw`^${AURORA}\/popover(?:\/index(?:\.[jt]s)?)?$`,
);

/** Whether the file imports anything from one of the `sources`. */
function importsFrom(/** @type {string} */ text, /** @type {RegExp} */ source) {
  return [...text.matchAll(/\bimport\b[^;]*?\bfrom\s*["']([^"']+)["']/g)].some(
    (m) => source.test(m[1]),
  );
}

const SIDE =
  "side is a variable; if it can be `left` or `right`, use the logical `start` or `end` by hand";

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "popover-overlay-foundation",
  description:
    "Moves Popover.Content callers to the overlay foundation: logical sides, anchor instead of customAnchor, portal instead of portalProps; reports Popover.Portal and the rest by hand.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text) {
    const aurora = importsFrom(text, SOURCE);
    /** @type {{ line: number, note: string }[]} */
    const notes = [];
    const flag = (/** @type {number} */ i, /** @type {string} */ note) =>
      notes.push({ line: text.slice(0, i).split("\n").length, note });
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];
    /** @type {{ start: number, end: number }[]} */
    const tags = [];
    const swap = (
      /** @type {{start:number,end:number}} */ a,
      /** @type {string} */ to,
    ) => edits.push({ start: a.start, end: a.end, to });

    for (const m of aurora
      ? text.matchAll(/<(Popover\.Content|PopoverContent)(?=[\s/>])/g)
      : []) {
      const { end, attrs } = scanTag(text, m.index, m[0].length);
      tags.push({ start: m.index, end });
      for (const a of attrs) {
        if (a.name === "side") {
          const v = literal(a.value);
          if (v === "right") swap(a, 'side="end"');
          else if (v === "left") swap(a, 'side="start"');
          else if (v === null && /["'`](?:left|right)["'`]/.test(a.value ?? ""))
            flag(
              a.start,
              "side may be `left` or `right`; use the logical `start` or `end` by hand",
            );
          else if (v === null && !/["'`]/.test(a.value ?? ""))
            flag(a.start, SIDE);
        } else if (a.name === null && a.value === "{side}") flag(a.start, SIDE);
        else if (a.name === null && a.value === "{portalProps}")
          flag(
            a.start,
            "portalProps is a variable; pass its element as portal={element}, or portal={null} to render in place, by hand",
          );
        else if (a.name === null && /^\{\s*\.\.\./.test(a.value ?? ""))
          flag(
            a.start,
            "a spread may carry side, customAnchor or portalProps; check what it holds by hand",
          );
        else if (a.name === "customAnchor") {
          if (literal(a.value) !== null)
            flag(
              a.start,
              "customAnchor is a selector string and anchor takes an element; look it up and pass anchor={element} by hand",
            );
          else swap(a, `anchor=${a.value}`);
        } else if (a.name === null && a.value === "{customAnchor}")
          swap(a, "anchor={customAnchor}");
        else if (a.name === "portalProps") {
          const x = expr(a.value);
          if (x && /^\{\s*disabled\s*:\s*true\s*,?\s*\}$/.test(x)) {
            swap(a, "portal={null}");
            continue;
          }
          const t = x && /^\{\s*to\s*(?::\s*([\s\S]*?))?\s*,?\s*\}$/.exec(x);
          const to = (t?.[1] ?? "to").trim();
          if (t && /^(["'`])[\s\S]*\1$/.test(to))
            flag(
              a.start,
              "portalProps `to` is a selector string and portal takes an element; look it up and pass portal={element} by hand",
            );
          else if (t && single(t[1] ?? "")) swap(a, `portal={${to}}`);
          else
            flag(
              a.start,
              "portalProps carries more than `to`; move it to portal={...} by hand",
            );
        }
      }
    }

    for (const m of aurora
      ? text.matchAll(/<(Popover\.Portal|PopoverPortal)(?=[\s/>])/g)
      : [])
      flag(
        m.index,
        "Popover.Portal is deprecated: Popover.Content portals itself; drop the wrapper and set portal on Popover.Content by hand",
      );

    // Selectors the new markup may no longer match: report them in any file
    // on a line that names a popover, and anywhere in a Content's own tag.
    for (const d of text.matchAll(
      /data-side\s*=\s*\\?["']?(left|right)\b|data-\[side=(left|right)\]/g,
    )) {
      const at = d.index ?? 0;
      const from = text.lastIndexOf("\n", at) + 1;
      const to = text.indexOf("\n", at);
      const line = text.slice(from, to < 0 ? undefined : to);
      const inTag = tags.some((t) => at > t.start && at < t.end);
      if (!inTag && !/popover/i.test(line)) continue;
      const old = d[1] ?? d[2];
      const now = old === "left" ? "start" : "end";
      const [was, is] = d[2]
        ? [`data-[side=${old}]`, `data-[side=${now}]`]
        : [`data-side="${old}"`, `data-side="${now}"`];
      flag(
        at,
        `${was} matches a popover only while its side prop is the deprecated physical one; with a logical side it carries ${is} (it follows dir)`,
      );
    }

    let out = text;
    for (const e of edits.sort((p, q) => q.start - p.start))
      out = out.slice(0, e.start) + e.to + out.slice(e.end);
    notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
    return {
      text: out,
      manual: [...new Set(notes.map((n) => `line ${n.line}: ${n.note}`))],
    };
  },
};

export default rule;
