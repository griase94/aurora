// @vitest-environment node
/**
 * The browser test of the screen's edges proves the way back its upgrade note
 * gives. No spec of the docs reads the notes (kit-unread-folders.test.ts), so
 * the spec writes the recipe out, and this holds it to the note.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { NOTES_DIR, readFragments } from "../../scripts/upgrade-notes.mjs";

it("the screen-edges spec proves the recipe its note gives", () => {
  const note = readFragments(NOTES_DIR).fragments.find(
    (f) => f.slug === "screen-edges",
  );
  const css = note?.entry?.changes?.[0]?.keep?.css;
  expect(css).toBeTruthy();
  expect(
    readFileSync("apps/docs/tests/kit/screen-edges.spec.ts", "utf8"),
  ).toContain(`\`${css}\``);
});
