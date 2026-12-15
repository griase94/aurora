/**
 * Moves toast callers to the facade in `@aurora/svelte/toast`. Plain Node,
 * no dependencies. Safe to run twice.
 *
 * Rewritten:
 *   imports from `svelte-sonner` and from the deprecated `<aurora>/sonner`
 *     entry come from `<aurora>/toast` (`@aurora/svelte/...` or a published
 *     `@<scope>/aurora-svelte/...`, whichever the file used; a bare
 *     `svelte-sonner` import becomes `@aurora/svelte/toast`);
 *   in a file that imports the facade's `toast`: `toast.message(` becomes
 *     `toast(`, `toast.error(` becomes `toast.critical(`, `toast.warning(`
 *     becomes `toast.warn(`;
 *   on `<Toaster`: the deprecated `clearTabBar` (still mapped until 0.17)
 *     is dropped, `visibleToasts=` becomes `limit=`.
 *
 * Reported and left as written: the dropped `clearTabBar` (inside AppShell
 * nothing to do; otherwise set `--au-toast-inset`), an app-set
 * `--toaster-inset`, svelte-sonner's other Toaster props, names the facade
 * does not export, and `toast.promise` (its failure state is `critical`).
 *
 * The facade's own sources (`components/ui/toast/`, and the deprecated
 * entry's aliases in `components/ui/sonner/index.ts`) import svelte-sonner on
 * purpose and are skipped. Every manual note counts lines in the file as it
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
  "ToastOptions",
  "ToastTone",
  "UndoOutcome",
  "UndoToastOptions",
  "ToastMessages",
  "UndoSnackOptions",
]);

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
  "dir",
  "containerAriaLabel",
  "closeButtonAriaLabel",
  "pauseWhenPageIsHidden",
  "swipeDirections",
  "face",
];

const IMPORT =
  /(import\s+(?:type\s+)?)(\{[^}]*\}|[\w$]+|\*\s+as\s+[\w$]+)(\s*from\s*)(["'])(svelte-sonner|(@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/sonner)\4/g;
const FACADE_IMPORT =
  /import\s+\{[^}]*\btoast\b[^}]*\}\s*from\s*["'](?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/toast["']/;

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "toast-facade",
  description:
    "Moves svelte-sonner and <aurora>/sonner imports to <aurora>/toast; renames toast.message, toast.error and toast.warning; drops clearTabBar and renames visibleToasts on <Toaster>; reports the rest by hand.",
  files: "**/*.{svelte,ts,js}",
  apply(text, path = "") {
    if (
      /components\/ui\/(toast\/|sonner\/index\.ts$)/.test(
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

    for (const m of text.matchAll(IMPORT)) {
      const [whole, head, names, mid, q, source, aurora] = m;
      const base = aurora ?? "@aurora/svelte";
      edits.push({
        start: m.index,
        end: m.index + whole.length,
        to: `${head}${names}${mid}${q}${base}/toast${q}`,
      });
      if (source === "svelte-sonner" && names.startsWith("{")) {
        for (const part of names.slice(1, -1).split(",")) {
          const name = part
            .trim()
            .replace(/^type\s+/, "")
            .split(/\s+as\s+/)[0];
          if (name && !FACADE.has(name))
            flag(
              m.index,
              `${name} is svelte-sonner's own; the facade has no such export, replace it by hand`,
            );
        }
      } else if (!names.startsWith("{")) {
        flag(
          m.index,
          "a default or namespace import: import the facade's names by hand",
        );
      }
    }

    const facade = edits.length > 0 || FACADE_IMPORT.test(text);
    if (facade) {
      for (const m of text.matchAll(/\btoast\.(message|error|warning)\(/g)) {
        const to = {
          message: "toast(",
          error: "toast.critical(",
          warning: "toast.warn(",
        }[m[1]];
        edits.push({ start: m.index, end: m.index + m[0].length, to });
      }
      for (const m of text.matchAll(/\btoast\.promise\(/g))
        flag(
          m.index,
          "toast.promise takes { loading, success, critical } now: rename its error state by hand",
        );
    }

    for (const m of text.matchAll(/<Toaster(?=[\s/>])/g)) {
      const end = text.indexOf(">", m.index);
      const tag = text.slice(m.index, end < 0 ? text.length : end);
      for (const a of tag.matchAll(
        /(\s+)clearTabBar(?:=\{[^}]*\})?(?=[\s/>]|$)/g,
      )) {
        const at = m.index + a.index;
        edits.push({ start: at, end: at + a[0].length, to: "" });
        flag(
          at,
          "clearTabBar is deprecated (still mapped until 0.17) and was removed: inside AppShell nothing to do; otherwise set --au-toast-inset to the bottom bar's height",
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
