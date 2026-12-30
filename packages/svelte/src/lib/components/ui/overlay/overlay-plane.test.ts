// @vitest-environment node
/**
 * In Dark an overlay is lighter than a card, so what paints the overlay's
 * ground says so with `data-aurora-plane`: the tints inside it are then mixed
 * for it. A new overlay that forgets the attribute shows tints that are
 * hardly there, in Dark only, where nobody looks first.
 */
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const UI = join(import.meta.dirname, "..");
const GROUND =
  /\bbg-popover\b|--au-surface-overlay\b|--color-popover\b|--popover\b(?!-)/;
const PLANE = /\bdata-aurora-plane=/;

/** What paints the ground and holds no tint of its own, with the reason. */
const NOT_A_PLANE: Readonly<Record<string, string>> = {
  "dialog/dialog-footer.svelte": "a bar inside a dialog",
  "dialog/dialog.css": "the dialog's own sheet, whose element carries it",
  "sheet/sheet-footer.svelte": "a bar inside a sheet",
  "sheet/sheet.css": "the sheet's own sheet, whose element carries it",
  "toggletip/toggletip.css": "its element carries it",
  "tooltip/tooltip.css": "a few words, no tint",
  "inline-confirm/InlineConfirm.svelte": "one sentence, no tint",
  "list-query/ListContinuation.svelte": "one count, no tint",
  "overlay/SheetRuleProbe.svelte": "a drawing of an overlay",
  "select/select.svelte": "the browser's own list of options",
  "date-field/DateCalendar.svelte": "the browser's own list of options",
};

const files = globSync("**/*.{svelte,css}", { cwd: UI })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => !/\.(stories|showcase|demo|test)\.svelte$/.test(file));
const read = (file: string) => readFileSync(join(UI, file), "utf8");
const painting = files.filter((file) => GROUND.test(read(file)));

describe("an overlay names its plane", () => {
  it("every component that paints the overlay's ground carries the attribute", () => {
    expect(
      painting.filter((f) => !(f in NOT_A_PLANE) && !PLANE.test(read(f))),
    ).toEqual([]);
  });

  it("no component mixes a tint into the card's ground: it would not follow into an overlay", () => {
    expect(files.filter((file) => /--(?:au-)?tint-ground\b/.test(read(file)))).toEqual([]);
  });

  it("the exceptions still paint it and still carry none", () => {
    expect(
      Object.keys(NOT_A_PLANE).filter(
        (f) => !painting.includes(f) || PLANE.test(read(f)),
      ),
    ).toEqual([]);
  });
});
