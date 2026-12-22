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
 * `right`, a selector string as `customAnchor` or `to`, a richer
 * `portalProps`, and `Popover.Portal`. In .svelte, .ts, .js and .css files
 * also a `data-side="left"` or `"right"` selector beside a popover: with a
 * logical side the surface carries `start` or `end`.
 *
 * Every manual note counts lines in the file as it was before the rewrite.
 */

/** Index after the `}` that closes the `{` at `i`, skipping strings. */
function closeBrace(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === "`") {
      k++;
      while (k < s.length && s[k] !== c) {
        if (s[k] === "\\") k++;
        k++;
      }
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return k + 1;
  }
  return s.length;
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
    const swap = (
      /** @type {{start:number,end:number}} */ a,
      /** @type {string} */ to,
    ) => edits.push({ start: a.start, end: a.end, to });

    for (const m of aurora
      ? text.matchAll(/<(Popover\.Content|PopoverContent)(?=[\s/>])/g)
      : []) {
      const { attrs } = scanTag(text, m.index, m[0].length);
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
        } else if (a.name === "customAnchor") {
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
          else if (t && !/,\s*[\w$]+\s*:/.test(t[1] ?? ""))
            swap(a, `portal={${to}}`);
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

    // Selectors the new markup may no longer match: report them in any file.
    for (const line of text.matchAll(/^.*$/gm))
      if (/popover/i.test(line[0]))
        for (const d of line[0].matchAll(
          /data-side\s*=\s*\\?["']?(left|right)\b/g,
        ))
          flag(
            (line.index ?? 0) + (d.index ?? 0),
            `data-side="${d[1]}" matches a popover only while its side prop is the deprecated physical one; with a logical side it carries data-side="${d[1] === "left" ? "start" : "end"}" (it follows dir)`,
          );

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
