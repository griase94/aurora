/**
 * One ellipsis form on the kit's buttons: a trigger that opens
 * one more step attaches it („Pseudonymisieren…“, as the app writes it); a
 * busy label is a sentence in progress and keeps its space („Wird
 * gespeichert …“). Scans the actions and overlays families (their paths);
 * an elision after a colon („Fehlt noch: …“) is a placeholder, not a label.
 */
import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";

const files = globSync(
  "packages/svelte/src/lib/components/ui/{button,close-button,quiet-action,drill-link,chevron-slide,icon-swap,inline-confirm,gate-line,sticky-action-bar,dialog,sheet,bottom-sheet,popover,dropdown-menu,overlay-motion}/**/*.{svelte,mdx}",
).concat(
  globSync("packages/svelte/src/lib/components/ui/{FormFooter,ConfirmDialog}.*"),
  globSync("apps/docs/src/lib/kit/patterns/Confirm.*"),
);

// The text of a <Button>…</Button> on one line, and „…“ quotes in prose.
const BUTTON_TEXT = /<Button\b[^>]*>([^<{]*…)\s*<\/Button>/g;
const QUOTED = /„([^“]*…)“/g;

function offenders(src: string): string[] {
  const out: string[] = [];
  for (const re of [BUTTON_TEXT, QUOTED])
    for (const m of src.matchAll(re)) {
      const label = m[1]!.trim();
      if (/: …$/.test(label)) continue;
      const busy = /^Wird\b/.test(label);
      if (busy ? !/ …$/.test(label) : / …$/.test(label)) out.push(label);
    }
  return out;
}

describe("button ellipsis", () => {
  it("the guard sees both forms", () => {
    expect(offenders("<Button>Festschreiben …</Button>")).toEqual(["Festschreiben …"]);
    expect(offenders("„Wird gespeichert…“")).toEqual(["Wird gespeichert…"]);
    expect(offenders("<Button>Festschreiben…</Button> „Wird geprüft …“")).toEqual([]);
  });

  it.each(files)("%s writes trigger ellipses attached, busy ones spaced", (f) => {
    expect(offenders(readFileSync(f, "utf8"))).toEqual([]);
  });
});
