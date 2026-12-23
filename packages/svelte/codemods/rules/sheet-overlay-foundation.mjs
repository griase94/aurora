/**
 * Moves Sheet, BottomSheet and SheetTile callers to the overlay foundation's
 * props. Plain Node, no dependencies. Only attributes and identifiers change;
 * imports keep their shape.
 *
 * Only a file that imports from an aurora entry is touched: the Sheet tags
 * need an import from `<aurora>/sheet`, the BottomSheet and SheetTile tags
 * one from `<aurora>/bottom-sheet` (`<aurora>` is `@aurora/svelte` or a
 * published `@<scope>/aurora-svelte`). A Sheet of another kit (shadcn-svelte
 * in `$lib/components/ui/sheet`) stays as written.
 *
 * Rewritten on `<Sheet.Content ...>` (and `<SheetContent ...>`):
 *   `side="right"` becomes `side="end"`, `side="left"` becomes `side="start"`.
 *   `motion=...` is dropped.
 *   `portalProps={{ to: X }}` becomes `portal={X}`,
 *     `portalProps={{ disabled: true }}` becomes `portal={null}`.
 *
 * Rewritten on `<BottomSheet ...>`:
 *   `isOpen={() => page.state.KEY === true}` becomes
 *     `historyEntry="KEY" bind:open={KEYOpen}` (the opener is reported).
 *   `onclose={H}` becomes `onOpenChange={(open) => { if (!open) H(); }}`
 *     (unless an `isOpen` getter stays): onOpenChange also fires `true`
 *     when a `historyEntry` reopens the sheet.
 *   `dismiss="button"` becomes `closeButton="always"`, `dismiss="focus"`
 *     becomes `closeButton="focus"`.
 *   `motion=...` is dropped; `portalProps` as on Sheet.Content.
 *
 * Rewritten on `<SheetTile ...>`:
 *   `ariaLabel=` becomes `aria-label=`.
 *   `chip="x"` / `chip={x}` becomes `chipProps={{ class: ... }}`.
 *
 * In scripts: the type `Side` imported from the sheet entry becomes
 * `SheetSide`; `BottomSheetDismiss` imported from the bottom-sheet entry
 * becomes `BottomSheetCloseButton`.
 *
 * Reported and left as written: `onOpenAutoFocus` / `onCloseAutoFocus` on
 * Sheet.Content (choose `initialFocus` / `returnFocus`), a `{...FRAMED}`
 * spread and the framing props (`trapFocus`, `preventScroll`,
 * `interactOutsideBehavior`, `escapeKeydownBehavior`), `<Sheet.Portal`, any
 * other `isOpen` getter (and the `onclose` beside it), an `onclose` that
 * navigates or goes Back, a `dismiss` or `side` expression, `contentProps`,
 * `BOTTOM_SHEET_DISMISS`, a selector string or a richer `portalProps`, and a
 * class ending in `-sheet-bottom` (an app's own bridge CSS for the old
 * bottom sheet).
 *
 * Reported in .svelte, .ts, .js and .css files: a `data-side="left"` or
 * `"right"` selector beside a sheet (the side is `start` or `end` now) and
 * the test ids `sheet-grabber` and `sheet-close`, which BottomSheet no
 * longer stamps (select `[data-slot="sheet-grabber"]` or the close button's
 * role and name).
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

const FRAMING = new Set([
  "trapFocus",
  "preventScroll",
  "interactOutsideBehavior",
  "escapeKeydownBehavior",
]);

/** `@aurora/svelte` or a published `@<scope>/aurora-svelte`. */
const AURORA = String.raw`(?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)`;

/** Whether the file imports anything from one of the `sources`. */
function importsFrom(/** @type {string} */ text, /** @type {RegExp} */ source) {
  return [...text.matchAll(/\bimport\b[^;]*?\bfrom\s*["']([^"']+)["']/g)].some(
    (m) => source.test(m[1]),
  );
}

/**
 * The handler `h` (an `onclose` expression) wrapped so it runs on a close
 * only: `(open) => { if (!open) ...; }`.
 */
function onCloseOnly(/** @type {string} */ h) {
  const p = ["open", "next", "isOpenNow"].find(
    (n) => !new RegExp(`(?<![\\w$])${n}(?![\\w$])`).test(h),
  );
  const arrow = /^\(\s*\)\s*=>\s*([\s\S]+)$/.exec(h);
  let call;
  if (arrow) {
    const body = arrow[1].trim();
    call = body.startsWith("{") ? body : `${body};`;
  } else if (/^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*$/.test(h))
    call = `${h}();`;
  else call = `(${h})();`;
  return `(${p}) => { if (!${p}) ${call} }`;
}

const NAVIGATES =
  /\bhistory\b|\bgoto\s*\(|\bpushState\s*\(|\breplaceState\s*\(|\.back\s*\(/;

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "sheet-overlay-foundation",
  description:
    "Moves Sheet.Content, BottomSheet and SheetTile callers to the overlay foundation: logical sides, portal, historyEntry and bind:open, onOpenChange, closeButton, aria-label, chipProps and the renamed types; reports the rest by hand.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path) {
    const sheetFile = importsFrom(text, SHEET_SOURCE);
    const bottomFile = importsFrom(text, BOTTOM_SOURCE);
    const notes = [];
    const lineOf = (/** @type {number} */ i) =>
      text.slice(0, i).split("\n").length;
    const flag = (/** @type {number} */ i, /** @type {string} */ msg) =>
      notes.push({ line: lineOf(i), note: msg });
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];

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

    /** `portalProps` to `portal`, or a note. */
    const portal = (
      /** @type {{start:number,end:number,value:string|null}} */ a,
    ) => {
      const x = expr(a.value);
      if (x && /^\{\s*disabled\s*:\s*true\s*,?\s*\}$/.test(x)) {
        swap(a, "portal={null}");
        return;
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
    };

    const framed = (
      /** @type {{start:number,name:string|null,value:string|null}} */ a,
    ) => {
      if (a.name === null && /^\{\s*\.\.\.FRAMED\s*\}$/.test(a.value ?? ""))
        flag(
          a.start,
          "{...FRAMED} is deprecated; call setFramedOverlays() in the frame and drop the spread",
        );
      else if (a.name && FRAMING.has(a.name))
        flag(
          a.start,
          `${a.name} is deprecated; a sheet inside a frame is a picture after setFramedOverlays() in the frame`,
        );
    };

    for (const m of sheetFile
      ? text.matchAll(/<(Sheet\.Content|SheetContent)(?=[\s/>])/g)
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
        } else if (a.name === "motion") drop(a);
        else if (a.name === "portalProps") portal(a);
        else if (a.name === "onOpenAutoFocus")
          flag(
            a.start,
            'onOpenAutoFocus is deprecated; choose initialFocus ("title", "first", a selector or a function) by hand',
          );
        else if (a.name === "onCloseAutoFocus")
          flag(
            a.start,
            "onCloseAutoFocus is deprecated; pass returnFocus={() => element} by hand",
          );
        else framed(a);
      }
    }

    for (const m of bottomFile
      ? text.matchAll(/<BottomSheet(?=[\s/>])/g)
      : []) {
      const { attrs } = scanTag(text, m.index, m[0].length);
      const isOpen = attrs.find((a) => a.name === "isOpen");
      let legacy = false;
      if (isOpen) {
        const x = expr(isOpen.value) ?? "";
        const key =
          /^\(\s*\)\s*=>\s*(?:!!\s*)?\$?page\.state\??\.([A-Za-z_$][\w$]*)(?:\s*===\s*true)?$/.exec(
            x,
          )?.[1];
        if (key) {
          swap(isOpen, `historyEntry="${key}" bind:open={${key}Open}`);
          flag(
            isOpen.start,
            `historyEntry="${key}" owns the history entry now: declare \`let ${key}Open = $state(false)\` and open the sheet with \`${key}Open = true\` instead of pushing { ${key}: true }`,
          );
          const opener = new RegExp(
            `\\bpushState\\s*\\([^)]*\\b${key.replace(/\$/g, "\\$")}\\s*:`,
            "g",
          );
          for (const o of text.matchAll(opener))
            flag(
              o.index,
              `this opener pushes the state the sheet reads; set ${key}Open = true instead`,
            );
        } else {
          legacy = true;
          flag(
            isOpen.start,
            "isOpen is deprecated; pass bind:open={...} with onOpenChange, and closeOnBack={false} while the caller still owns the history entry",
          );
        }
      }
      for (const a of attrs) {
        const x = expr(a.value);
        if (a.name === "onclose") {
          if (legacy)
            flag(
              a.start,
              "onclose stays while isOpen does; move it to onOpenChange together with isOpen",
            );
          else {
            swap(
              a,
              x === null
                ? `onOpenChange=${a.value}`
                : `onOpenChange={${onCloseOnly(x)}}`,
            );
            if (NAVIGATES.test(a.value ?? ""))
              flag(
                a.start,
                "onOpenChange (was onclose) navigates or goes Back; the sheet pops its own historyEntry, so check the handler by hand",
              );
          }
        } else if (a.name === "dismiss") {
          const v = literal(a.value);
          if (v === "button") swap(a, 'closeButton="always"');
          else if (v === "focus") swap(a, 'closeButton="focus"');
          else
            flag(
              a.start,
              'dismiss is deprecated; pass closeButton ("always" or "focus") by hand',
            );
        } else if (a.name === "motion") drop(a);
        else if (a.name === "portalProps") portal(a);
        else if (a.name === "contentProps")
          flag(
            a.start,
            x === "FRAMED"
              ? "contentProps={FRAMED} is deprecated; call setFramedOverlays() in the frame and drop it"
              : "contentProps is deprecated; pass its props to BottomSheet itself by hand",
          );
        else framed(a);
      }
    }

    for (const m of bottomFile ? text.matchAll(/<SheetTile(?=[\s/>])/g) : []) {
      const { attrs } = scanTag(text, m.index, m[0].length);
      const hasChipProps = attrs.some((a) => a.name === "chipProps");
      for (const a of attrs) {
        if (a.name === "ariaLabel")
          swap(
            { start: a.start, end: a.start + "ariaLabel".length },
            "aria-label",
          );
        else if (a.name === "chip" && a.value !== null) {
          if (hasChipProps)
            flag(
              a.start,
              "chip is deprecated; merge its classes into chipProps.class by hand",
            );
          else {
            const x = expr(a.value);
            swap(a, `chipProps={{ class: ${x ?? a.value} }}`);
          }
        }
      }
    }

    for (const m of sheetFile
      ? text.matchAll(/<(Sheet\.Portal|SheetPortal)(?=[\s/>])/g)
      : [])
      flag(
        m.index,
        "Sheet.Portal is deprecated: Sheet.Content portals itself; drop the wrapper and set portal on Sheet.Content by hand",
      );
    for (const m of bottomFile
      ? text.matchAll(/\bBOTTOM_SHEET_DISMISS\b/g)
      : [])
      flag(
        m.index,
        'BOTTOM_SHEET_DISMISS is deprecated; closeButton defaults to "always" (type BottomSheetCloseButton)',
      );
    for (const m of sheetFile || bottomFile
      ? text.matchAll(/(?<![\w-])[A-Za-z][\w]*(?:-[\w]+)*-sheet-bottom\b/g)
      : [])
      flag(
        m.index,
        `${m[0]} styles the old bottom sheet from outside; the surface's own tokens cover it now, so remove it by hand`,
      );

    // Selectors the new markup no longer matches: report them in any file.
    for (const line of text.matchAll(/^.*$/gm)) {
      const l = line[0];
      if (/sheet/i.test(l))
        for (const d of l.matchAll(/data-side\s*=\s*\\?["']?(left|right)\b/g))
          flag(
            (line.index ?? 0) + (d.index ?? 0),
            `data-side="${d[1]}" no longer matches a sheet: it carries data-side="${d[1] === "left" ? "start" : "end"}" (logical, it follows dir)`,
          );
      if (/test-?id/i.test(l))
        for (const t of l.matchAll(/(["'`])(sheet-grabber|sheet-close)\1/g))
          flag(
            (line.index ?? 0) + (t.index ?? 0),
            t[2] === "sheet-grabber"
              ? 'the test id sheet-grabber is gone from BottomSheet; select [data-slot="sheet-grabber"]'
              : 'the test id sheet-close is gone from BottomSheet; select the close button by its role and name ("Close")',
          );
    }

    let out = text;
    for (const e of edits.sort((p, q) => q.start - p.start))
      out = out.slice(0, e.start) + e.to + out.slice(e.end);

    out = renameTypes(out, path, notes, lineOf);

    notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
    return {
      text: out,
      manual: [...new Set(notes.map((n) => `line ${n.line}: ${n.note}`))],
    };
  },
};

/** The sheet entry, or the old Content module that declared `Side`. */
const SHEET_SOURCE = new RegExp(
  String.raw`^${AURORA}\/sheet(?:\/index(?:\.[jt]s)?|\/sheet-content\.svelte)?$`,
);
const BOTTOM_SOURCE = new RegExp(
  String.raw`^${AURORA}\/bottom-sheet(?:\/index(?:\.[jt]s)?|\/BottomSheet\.svelte)?$`,
);

/**
 * Renames an imported type in the scripts of a file (the whole of a .ts or
 * .js, the `<script>` blocks of a .svelte); only the identifier changes.
 */
function renameTypes(
  /** @type {string} */ out,
  /** @type {string} */ path,
  /** @type {{ line: number, note: string }[]} */ notes,
  /** @type {(i: number) => number} */ lineOf,
) {
  const renames = [
    { from: "Side", to: "SheetSide", source: SHEET_SOURCE },
    {
      from: "BottomSheetDismiss",
      to: "BottomSheetCloseButton",
      source: BOTTOM_SOURCE,
    },
  ];
  const svelte = path.endsWith(".svelte");
  for (const r of renames) {
    const imported = [
      ...out.matchAll(
        /\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g,
      ),
    ].filter(
      (m) =>
        r.source.test(m[2]) &&
        new RegExp(`(?:^|[\\s,{]|type\\s)${r.from}(?![\\w$])`).test(m[1]),
    );
    if (!imported.length) continue;
    const aliased = imported.some((m) =>
      new RegExp(`\\b${r.from}\\s+as\\s`).test(m[1]),
    );
    for (const m of imported)
      if (/sheet-content\.svelte$|BottomSheet\.svelte$/.test(m[2]))
        notes.push({
          line: lineOf(m.index ?? 0),
          note: `${r.to} is exported from the entry; import it from there instead of the component module`,
        });
    const word = new RegExp(`(?<![\\w$.'"\`-])${r.from}(?![\\w$'"\`-])`, "g");
    const rewrite = (/** @type {string} */ s) =>
      aliased
        ? s.replace(
            /\bimport\s+(?:type\s+)?\{[^}]*\}\s*from\s*["'][^"']+["']/g,
            (imp) =>
              imp.replace(
                new RegExp(`(?<![\\w$])${r.from}(?=\\s+as\\s)`, "g"),
                r.to,
              ),
          )
        : s.replace(word, r.to);
    out = svelte
      ? out.replace(
          /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g,
          (_, open, body, close) => open + rewrite(body) + close,
        )
      : rewrite(out);
  }
  return out;
}

export default rule;
