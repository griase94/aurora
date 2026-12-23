/**
 * Moves toast callers to the facade in `@aurora/svelte/toast`. Plain Node,
 * no dependencies. Safe to run twice.
 *
 * Rewritten:
 *   names the facade exports, imported from `svelte-sonner` or from the
 *     deprecated `<aurora>/sonner` entry, come from `<aurora>/toast`
 *     (`@aurora/svelte/...` or a published `@<scope>/aurora-svelte/...`,
 *     whichever the file used; a bare `svelte-sonner` import becomes
 *     `@aurora/svelte/toast`). Every other name stays on its old source, in
 *     an import of its own, and so do `ToastOptions` and `ToasterProps`
 *     imported from `svelte-sonner` (its own types of the same names);
 *   in a file that imports the facade's `toast` (under any local name):
 *     `toast.message(` becomes `toast(`, `toast.error(` becomes
 *     `toast.critical(`, `toast.warning(` becomes `toast.warn(`;
 *   on `<Toaster`: the deprecated `clearTabBar` (still mapped until a cleanup release)
 *     is dropped, `visibleToasts=` becomes `limit=`.
 *
 * Reported and left as written: the dropped `clearTabBar` (inside AppShell
 * nothing to do; otherwise set `--au-toast-inset`), an app-set
 * `--toaster-inset`, a physical `position` (`…-left`, `…-right`) on
 * `<Toaster`, svelte-sonner's other Toaster props, names the facade
 * does not export, `toast.promise` (its failure state is `critical`), an
 * `action: { onClick }` (the facade's action takes `onAction`) and, though
 * rewritten, every former `toast.error`: a critical toast has no timer.
 *
 * The facade's own sources (`components/ui/toast/`, and the deprecated
 * entry's aliases in `components/ui/sonner/index.ts` and `sonner.svelte`)
 * import svelte-sonner on purpose and are skipped. Every manual note counts lines in the file as it
 * was before the rewrite.
 */

/** The names `@aurora/svelte/toast` exports. */
const FACADE = new Set([
  "Toaster",
  "ToasterProps",
  "ToasterPosition",
  "ToasterStacking",
  "toast",
  "toastFacts",
  "undoToast",
  "ToastAction",
  "ToastApi",
  "ToastDismissReason",
  "ToastFace",
  "ToastLifetime",
  "ToastLifetimes",
  "ToastOptions",
  "ToastTone",
  "UndoOutcome",
  "UndoToastOptions",
  "ToastMessages",
]);

/**
 * svelte-sonner types that share a name with a facade type but are not the
 * same type: imported from `svelte-sonner`, they stay there.
 */
const SAME_NAME = new Set(["ToastOptions", "ToasterProps"]);

/** svelte-sonner Toaster props that are no Toaster prop any more. */
const SONNER_PROPS = [
  "richColors",
  "theme",
  "expand",
  "duration",
  "closeButton",
  "offset",
  "mobileOffset",
  "toastOptions",
  "hotkey",
  "invert",
  "gap",
  "containerAriaLabel",
  "closeButtonAriaLabel",
  "pauseWhenPageIsHidden",
  "swipeDirections",
];

/** The note at every former `toast.error`. */
const CRITICAL_STAYS =
  'toast.error is toast.critical now and, unless the call names a duration, stays until dismissed: right for a failure the reader must see; otherwise pass a lifetime (duration: "long", "short" or ms), or set toastLifetimes={{ tone: { critical: "long" } }} once on AuroraRoot';

const IMPORT =
  /(import\s+(?:type\s+)?)(\{[^}]*\}|[\w$]+|\*\s+as\s+[\w$]+)(\s*from\s*)(["'])(svelte-sonner|(@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/sonner)\4/g;
const FACADE_IMPORT =
  /import\s+(\{[^}]*\})\s*from\s*["'](?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/toast["']/g;

/**
 * Where the tag that starts at `from` ends: its `>`, skipping any `>`
 * inside a `{…}` expression or a quoted value. Inside an expression a
 * string or template (`"{"`, `` `}` ``) does not count its braces. -1 when
 * it does not end.
 */
function tagEnd(/** @type {string} */ text, /** @type {number} */ from) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (depth > 0 && c === "\\") i++;
      else if (c === quote) quote = null;
    } else if (c === "{") depth++;
    else if (c === "}") depth = Math.max(0, depth - 1);
    else if (c === '"' || c === "'" || (depth > 0 && c === "`")) quote = c;
    else if (depth === 0 && c === ">") return i;
  }
  return -1;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "toast-facade",
  description:
    "Moves svelte-sonner and <aurora>/sonner imports to <aurora>/toast; renames toast.message, toast.error and toast.warning; drops clearTabBar and renames visibleToasts on <Toaster>; reports the rest by hand.",
  files: "**/*.{svelte,ts,js}",
  apply(text, path = "") {
    if (
      /components\/ui\/(toast\/|sonner\/(index\.ts|sonner\.svelte)$)/.test(
        path.replaceAll("\\", "/"),
      )
    )
      return { text, manual: [] };
    const notes = [];
    const lineOf = (/** @type {number} */ i) =>
      text.slice(0, i).split("\n").length;
    const flag = (/** @type {number} */ i, /** @type {string} */ msg) =>
      notes.push({ line: lineOf(i), note: msg });
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];

    /** Local names the facade's `toast` goes by in this file. */
    const toastNames = new Set();
    const localToast = (/** @type {string} */ names) => {
      for (const part of names.slice(1, -1).split(",")) {
        const [name, local] = part
          .trim()
          .replace(/^type\s+/, "")
          .split(/\s+as\s+/);
        if (name === "toast") toastNames.add(local ?? name);
      }
    };
    for (const m of text.matchAll(FACADE_IMPORT)) localToast(m[1]);

    for (const m of text.matchAll(IMPORT)) {
      const [whole, head, names, mid, q, source, aurora] = m;
      const base = aurora ?? "@aurora/svelte";
      const moved = `${head}${names}${mid}${q}${base}/toast${q}`;
      if (!names.startsWith("{")) {
        edits.push({ start: m.index, end: m.index + whole.length, to: moved });
        flag(
          m.index,
          "a default or namespace import: import the facade's names by hand",
        );
        continue;
      }
      const parts = names
        .slice(1, -1)
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const nameOf = (/** @type {string} */ part) =>
        part.replace(/^type\s+/, "").split(/\s+as\s+/)[0];
      const moves = (/** @type {string} */ part) =>
        FACADE.has(nameOf(part)) &&
        !(source === "svelte-sonner" && SAME_NAME.has(nameOf(part)));
      const keep = parts.filter((part) => !moves(part));
      const move = parts.filter(moves);
      for (const part of keep)
        flag(
          m.index,
          source !== "svelte-sonner"
            ? `${nameOf(part)} is not in the facade; it stays on ${source} (deprecated): replace it by hand`
            : SAME_NAME.has(nameOf(part))
              ? `${nameOf(part)} is svelte-sonner's own type, not the facade's type of the same name, so it stays on svelte-sonner: replace it by hand`
              : `${nameOf(part)} is svelte-sonner's own; the facade has no such export, so it stays on svelte-sonner: replace it by hand`,
        );
      if (move.some((part) => nameOf(part) === "ToastFace"))
        flag(
          m.index,
          'ToastFace is "panel", "tint" or "quiet" now: replace a "loud" by hand',
        );
      if (move.length === 0) continue;
      localToast(`{${move.join(",")}}`);
      if (keep.length === 0) {
        edits.push({ start: m.index, end: m.index + whole.length, to: moved });
        continue;
      }
      const lineStart = text.lastIndexOf("\n", m.index) + 1;
      const indent = /^[ \t]*/.exec(text.slice(lineStart))?.[0] ?? "";
      const list = (/** @type {string[]} */ xs) => `{ ${xs.join(", ")} }`;
      edits.push({
        start: m.index,
        end: m.index + whole.length,
        to:
          `${head}${list(move)}${mid}${q}${base}/toast${q};\n` +
          `${indent}${head}${list(keep)}${mid}${q}${source}${q}`,
      });
    }

    if (toastNames.size > 0) {
      for (const local of toastNames) {
        const name = local.replace(/\$/g, "\\$");
        for (const m of text.matchAll(
          new RegExp(`(?<![\\w$.])${name}\\.(message|error|warning)\\(`, "g"),
        )) {
          const to = {
            message: `${local}(`,
            error: `${local}.critical(`,
            warning: `${local}.warn(`,
          }[m[1]];
          edits.push({ start: m.index, end: m.index + m[0].length, to });
          if (m[1] === "error") flag(m.index, CRITICAL_STAYS);
        }
        for (const m of text.matchAll(
          new RegExp(`(?<![\\w$.])${name}\\.promise\\(`, "g"),
        ))
          flag(
            m.index,
            "toast.promise takes { loading, success, critical } now: rename its error state by hand",
          );
      }
      for (const m of text.matchAll(/\baction\s*:\s*\{[^{}]*?\bonClick\b/g))
        flag(
          m.index,
          "a toast's action is { label, onAction } now: rename onClick to onAction by hand",
        );
    }

    for (const m of text.matchAll(/<Toaster(?=[\s/>])/g)) {
      const end = tagEnd(text, m.index);
      const tag = text.slice(m.index, end < 0 ? text.length : end);
      for (const a of tag.matchAll(
        /(\s+)clearTabBar(?:=\{[^}]*\})?(?=[\s/>]|$)/g,
      )) {
        const at = m.index + a.index;
        edits.push({ start: at, end: at + a[0].length, to: "" });
        flag(
          at,
          "clearTabBar is deprecated (still mapped until a cleanup release) and was removed: inside AppShell nothing to do; otherwise set --au-toast-inset to the bottom bar's height",
        );
      }
      for (const a of tag.matchAll(/(\s)visibleToasts=/g)) {
        const at = m.index + a.index + 1;
        edits.push({
          start: at,
          end: at + "visibleToasts=".length,
          to: "limit=",
        });
      }
      for (const a of tag.matchAll(
        /\sposition=(?:\{\s*)?(["'`])(top|bottom)-(left|right)\1/g,
      ))
        flag(
          m.index + a.index + 1,
          a[3] === "right"
            ? `position="${a[2]}-right" is physical; the Toaster takes logical corners: set position="${a[2]}-end" by hand`
            : `position="${a[2]}-left" is physical and the Toaster has no start corner (it draws at ${a[2]}-end): set position="${a[2]}-end" or "${a[2]}-center" by hand`,
        );
      for (const a of tag.matchAll(
        /\sface=(?:(["'])loud\1|\{[^}]*?(["'`])loud\2)/g,
      ))
        flag(
          m.index + a.index + 1,
          'face="loud" is gone: drop it for the default face (panel), or name "tint", the nearest look',
        );
      for (const p of SONNER_PROPS)
        for (const a of tag.matchAll(new RegExp(`\\s${p}(?=[\\s=/>]|$)`, "g")))
          flag(
            m.index + a.index + 1,
            `${p} is no Toaster prop any more; drop it by hand`,
          );
    }

    for (const m of text.matchAll(/--toaster-inset\b/g))
      flag(
        m.index,
        "--toaster-inset is now --au-toast-inset (default: the shell's bottom inset); inside AppShell drop it, otherwise rename it by hand",
      );

    edits.sort((a, b) => b.start - a.start);
    let out = text;
    for (const e of edits)
      out = out.slice(0, e.start) + e.to + out.slice(e.end);

    notes.sort((a, b) => a.line - b.line || a.note.localeCompare(b.note));
    return {
      text: out,
      manual: [...new Set(notes.map((n) => `line ${n.line}: ${n.note}`))],
    };
  },
};

export default rule;
