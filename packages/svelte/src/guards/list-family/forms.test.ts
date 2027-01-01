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
    expect(wide).toContain(`@container ${box} (width >= ${rem}rem)`);
  });

  it("a line that stands alone asks the window, on both sides of one step", () => {
    expect(variant("list-phone")).toMatch(
      /@media \(width < 48rem\) \{ &:where/,
    );
    expect(variant("list-wide")).toMatch(
      /@media \(width >= 48rem\) \{ &:where/,
    );
    // A strip of key figures is its own box, unless it is kept by the window.
    for (const name of ["kpis-phone", "kpis-wide"])
      expect(variant(name)).toMatch(
        /@media \(width (?:<|>=) 48rem\) \{ &:where\(\[data-kpis-narrow-by\]/,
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
