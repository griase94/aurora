/**
 * The two forms of a list's parts are asked for by one set of variants
 * (styles/list-variants.css) and by nothing else, so that a phone class and
 * its wide counterpart are always complements. What they draw is measured in
 * apps/docs/tests/kit/list-head-width.spec.ts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIST_BANDS } from "../../lib/components/ui/list-query/layout.js";
import { familyFiles, readFamilyFile } from "./scan.js";

const LIB = join(import.meta.dirname, "../../lib");
const css = (file: string) =>
  readFileSync(join(LIB, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const variants = css("styles/list-variants.css");
const rem = LIST_BANDS.compact;

/** The block of one `@custom-variant`, on one line. */
const variant = (name: string) =>
  variants
    .split("@custom-variant ")
    .find((v) => v.startsWith(`${name} `))!
    .replace(/\s+/g, " ");

describe("the forms of a list's parts", () => {
  it.each(["list", "kpis"])("%s: phone and wide leave no width out", (box) => {
    const phone = variant(`${box}-phone`);
    const wide = variant(`${box}-wide`);
    expect(phone).toContain(`@container ${box} (width < ${rem}rem)`);
    expect(phone).toContain(`@container ${box}-handheld (width >= 0)`);
    expect(wide).toContain(`@container ${box} (width >= ${rem}rem)`);
    expect(wide).not.toContain("handheld");
    // Where the window alone decides it answers by itself, on both sides of one step.
    expect(phone).toMatch(/@media \(width < 48rem\) \{ &:where/);
    expect(wide).toMatch(/@media \(width >= 48rem\) \{ &:where/);
  });

  it("the window's step is one number, in the names and in the variants", () => {
    const forms = css("components/ui/_shared/list-forms.css");
    const names = forms.slice(0, forms.indexOf("@layer utilities"));
    for (const sheet of [names, variants])
      expect(new Set(sheet.match(/[\d.]+rem(?=\) \{)/g))).toEqual(
        new Set(sheet === names ? ["48rem"] : ["48rem", `${rem}rem`]),
      );
  });

  it("no part asks its container for the form in its own words", () => {
    for (const { file } of familyFiles())
      expect(readFamilyFile(file), file).not.toMatch(
        /@(?:max|min)-\[34rem\]\/(?:list|kpis)\b|@container\/(?:list|kpis)\b/,
      );
    for (const part of ["StatCard", "StatCardStrip"])
      expect(
        readFileSync(
          join(LIB, `components/ui/stat-card/${part}.svelte`),
          "utf8",
        ),
      ).not.toMatch(/\[34rem\]\/kpis|(?:max-)?md:/);
  });
});
