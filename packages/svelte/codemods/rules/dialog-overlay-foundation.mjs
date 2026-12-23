/**
 * Moves dialog callers to the overlay foundation's props. Plain Node, no
 * dependencies. Run it once per migration: `dismissible={false}` is a valid
 * prop after it with another meaning, so a second run over code written for
 * the foundation could misread it (a tag that already carries `pending` or
 * `initialFocus` is taken as migrated and its `dismissible` left alone).
 *
 * Rewritten on `<Dialog.Content ...>`:
 *   `motion=...` is dropped.
 *   `portalProps={{ to: X }}` becomes `portal={X}` (not for a selector
 *     string: `portal` takes an element, so that is reported).
 *   `onOpenAutoFocus` whose handler prevents the default and focuses the
 *     title or heading becomes `initialFocus="title"`.
 *   `dismissible={X}` becomes `pending={!X}` (`false` becomes `pending`,
 *     `true` goes away).
 *   `{...FRAMED}` is dropped, and an `import { FRAMED }` left unused goes
 *     with it.
 *
 * Reported and left as written: any other `onOpenAutoFocus`, `dismissible`
 * (its meaning flips), the dropped `{...FRAMED}` (the frame calls
 * `setFramedOverlays()` now), `<Dialog.Portal`, `onCloseAutoFocus` on `<Dialog.Content`,
 * `DOCKED_CANCEL`, an `onInteractOutside` handler typed with a `bits-ui` type,
 * and a `<ConfirmDialog` or `<Dialog.Root` rendered right after
 * `</Dialog.Root>`.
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
 * The opening tag at `start` (`<Dialog.Content`): its attributes and end.
 * @returns {{ end: number, attrs: { start: number, end: number, name: string|null, value: string|null }[] }}
 */
function scanTag(/** @type {string} */ s, /** @type {number} */ start) {
  let i = start + "<Dialog.Content".length;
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

/** A value as a prop: a quoted literal stays a literal, the rest is braced. */
function asProp(/** @type {string} */ x) {
  return /^(["'])[^"'`{}\\]*\1$/.test(x) ? x : `{${x}}`;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "dialog-overlay-foundation",
  description:
    "Moves Dialog.Content callers to the overlay foundation: drops motion, portalProps to portal, a title-focusing onOpenAutoFocus to initialFocus, dismissible to pending, and {...FRAMED}; reports the rest by hand. Run once per migration.",
  files: "**/*.{svelte,ts,js}",
  apply(text) {
    const notes = [];
    const lineOf = (/** @type {number} */ i) =>
      text.slice(0, i).split("\n").length;
    const flag = (/** @type {number} */ i, /** @type {string} */ msg) =>
      notes.push({ line: lineOf(i), note: msg });
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];
    let framed = false;

    const drop = (/** @type {{start:number,end:number}} */ a) => {
      let s = a.start;
      while (s > 0 && /[ \t]/.test(text[s - 1])) s--;
      if (s > 0 && text[s - 1] === "\n") s--;
      edits.push({ start: s, end: a.end, to: "" });
    };
    const swap = (
      /** @type {{start:number,end:number}} */ a,
      /** @type {string} */ to,
    ) => edits.push({ start: a.start, end: a.end, to });

    for (const m of text.matchAll(/<Dialog\.Content(?=[\s/>])/g)) {
      const { attrs } = scanTag(text, m.index);
      // Already on the foundation: its `dismissible` means what it says.
      const migrated = attrs.some(
        (a) => a.name === "pending" || a.name === "initialFocus",
      );
      for (const a of attrs) {
        const x = expr(a.value);
        if (a.name === "motion") drop(a);
        else if (a.name === "portalProps") {
          const t = x && /^\{\s*to\s*(?::\s*([\s\S]*?))?\s*,?\s*\}$/.exec(x);
          const to = (t?.[1] ?? "to").trim();
          if (t && /^(["'`])[\s\S]*\1$/.test(to))
            flag(
              a.start,
              "portalProps `to` is a selector string and portal takes an element; look it up and pass portal={element} by hand",
            );
          else if (t && single(t[1] ?? "")) swap(a, `portal=${asProp(to)}`);
          else
            flag(
              a.start,
              "portalProps carries more than `to`; move it to portal={...} by hand",
            );
        } else if (a.name === "onOpenAutoFocus") {
          if (
            x &&
            /preventDefault/.test(x) &&
            /(?:title|heading)[^;\n]*\.focus\(/i.test(x)
          )
            swap(a, 'initialFocus="title"');
          else
            flag(
              a.start,
              "onOpenAutoFocus has no initialFocus equivalent here; choose initialFocus by hand",
            );
        } else if (a.name === "dismissible" && !migrated) {
          const v = a.value === null ? "true" : (x ?? a.value);
          if (v === "true") drop(a);
          else if (v === "false") swap(a, "pending");
          else
            swap(
              a,
              `pending={${/^![\w$.?]+$/.test(v) ? v.slice(1) : /^[\w$.?]+$/.test(v) ? `!${v}` : `!(${v})`}}`,
            );
          flag(
            a.start,
            "dismissible now means 'no X and no dismissal'; pending is the refusing state",
          );
        } else if (a.name === "onCloseAutoFocus")
          flag(
            a.start,
            "onCloseAutoFocus has no foundation prop; check where focus returns by hand",
          );
        else if (a.name === null && /^\{\s*\.\.\.FRAMED\s*\}$/.test(a.value)) {
          drop(a);
          framed = true;
          flag(
            a.start,
            "{...FRAMED} is gone; call setFramedOverlays() in the frame",
          );
        }
      }
    }

    let out = text;
    for (const e of edits.sort((p, q) => q.start - p.start))
      out = out.slice(0, e.start) + e.to + out.slice(e.end);

    if (
      framed &&
      !/\bFRAMED\b/.test(out.replace(/^[ \t]*import[^;]*?;?[ \t]*$/gm, ""))
    ) {
      out = out.replace(
        /^([ \t]*import\s+(?:type\s+)?)\{([^}]*)\}(\s*from\s*["'][^"']+["'];?[ \t]*\n?)/gm,
        (all, head, list, tail) => {
          const keep = list
            .split(",")
            .map((p) => p.trim())
            .filter((p) => p && p !== "FRAMED");
          if (keep.length === list.split(",").filter((p) => p.trim()).length)
            return all;
          return keep.length ? `${head}{ ${keep.join(", ")} }${tail}` : "";
        },
      );
    }

    for (const m of text.matchAll(/<Dialog\.Portal(?=[\s/>])/g))
      flag(
        m.index,
        "<Dialog.Portal> is in the foundation's Content now; drop it by hand",
      );
    for (const m of text.matchAll(/\bDOCKED_CANCEL\b/g))
      flag(
        m.index,
        "DOCKED_CANCEL belongs to the old docking; replace it by hand",
      );
    if (
      /from\s*["']bits-ui["']/.test(text) &&
      /import\s+type[^;]*from\s*["']bits-ui["']|\{[^}]*\btype\s+\w+[^}]*\}\s*from\s*["']bits-ui["']/.test(
        text,
      )
    )
      for (const m of text.matchAll(/\bonInteractOutside\b/g))
        flag(
          m.index,
          "onInteractOutside is typed with a bits-ui type; retype the handler by hand",
        );
    for (const m of text.matchAll(
      /<\/Dialog\.Root>\s*(<ConfirmDialog\b|<Dialog\.Root\b)/g,
    ))
      flag(
        m.index + m[0].length - m[1].length,
        "move this inside the parent's Content so one scrim shows",
      );

    notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
    return {
      text: out,
      manual: [...new Set(notes.map((n) => `line ${n.line}: ${n.note}`))],
    };
  },
};

export default rule;
