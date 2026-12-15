/**
 * The list family answers to the width of its container (C-RESP-1), and only
 * at the widths of its scale (`ui/list-query/layout.ts`).
 *
 * Fails on a container threshold off the scale and on any viewport variant or
 * width query, in the family's source files. What the family does today is in
 * `allow/<folder>.json` (file, then count), one file per component folder. The
 * allowlist only shrinks: a file that gains an offender fails, and one that
 * loses an offender fails until its count is lowered to match.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FAMILY_FOLDERS,
  LOOSE_FILES,
  familyFiles,
  offendersIn,
  onScale,
  readFamilyFile,
} from "./scan.js";
import {
  LIST_BANDS,
  LIST_LOCAL,
  LIST_SCALE_REM,
} from "../../lib/components/ui/list-query/layout.js";

const ALLOW_DIR = join(import.meta.dirname, "allow");

function allowlist(folder: string): Record<string, number> {
  const p = join(ALLOW_DIR, `${folder}.json`);
  return existsSync(p)
    ? (JSON.parse(readFileSync(p, "utf8")) as Record<string, number>)
    : {};
}

describe("the scale", () => {
  it("holds the four bands and the four local thresholds", () => {
    expect(Object.values(LIST_BANDS)).toEqual([20, 40, 64, 100]);
    expect(Object.values(LIST_LOCAL)).toEqual([18, 30, 45, 60]);
    expect(LIST_SCALE_REM).toEqual([18, 20, 30, 40, 45, 60, 64, 100]);
    expect(onScale(40)).toBe(true);
    expect(onScale(41)).toBe(false);
  });
});

describe("the scanner", () => {
  const kinds = (s: string) => offendersIn(s).map((o) => o.text);

  it("accepts the scale and named sizes on it", () => {
    expect(
      kinds(
        `class="@[40rem]:flex @max-[20rem]/pg:hidden @min-[64rem]:grid @5xl:p-2 @xs:p-1 @[640px]:p-2 @container/qr"`,
      ),
    ).toEqual([]);
  });

  it("flags a container threshold off the scale", () => {
    expect(kinds(`class="@[41rem]:flex @max-3xl/vt:hidden @md:p-1"`)).toEqual([
      "@[41rem]",
      "@max-3xl",
      "@md",
    ]);
  });

  it("flags CSS container conditions off the scale", () => {
    expect(
      kinds(`@container (min-width: 40rem) { a {} }
@container pg (width >= 41rem) { a {} }`),
    ).toEqual(["@container (width >= 41rem)"]);
  });

  it("flags viewport variants and width queries", () => {
    expect(
      kinds(
        `class="md:flex dark:lg:p-2 max-md:hidden min-[40rem]:grid class:sm:x" @media (min-width: 40rem) { } matchMedia("(max-width: 600px)") new MediaQuery('(width < 48rem)')`,
      ),
    ).toEqual([
      "md:flex",
      "dark:lg:p-2",
      "max-md:hidden",
      "min-[40rem]:grid",
      "class:sm:x",
      "@media (min-width: 40rem)",
      `matchMedia("(max-width: 600px)"`,
      `MediaQuery('(width < 48rem)'`,
    ]);
  });

  it("leaves other media queries, pointer variants and comments alone", () => {
    expect(
      kinds(`<!-- md:flex @[41rem]: -->
// @[41rem]:flex
/* sm:p-2 */
class="pointer-coarse:min-h-11 @container/x" matchMedia("(prefers-reduced-motion: reduce)")`),
    ).toEqual([]);
  });
});

describe("the family's source", () => {
  const files = familyFiles();
  const counted = new Map(
    files.map((f) => [f.file, offendersIn(readFamilyFile(f.file)).length]),
  );

  it("finds the family's files", () => {
    for (const loose of Object.keys(LOOSE_FILES))
      expect(counted.has(loose), loose).toBe(true);
    for (const folder of FAMILY_FOLDERS)
      expect(
        files.some((f) => f.folder === folder),
        folder,
      ).toBe(true);
  });

  for (const folder of FAMILY_FOLDERS)
    describe(folder, () => {
      const allow = allowlist(folder);
      const mine = files.filter((f) => f.folder === folder);

      it("names only files that exist in it", () => {
        const known = new Set(mine.map((f) => f.file));
        expect(Object.keys(allow).filter((f) => !known.has(f))).toEqual([]);
      });

      for (const { file } of mine)
        it(`${file} has no more offenders than its allowance`, () => {
          const found = counted.get(file)!;
          const allowed = allow[file] ?? 0;
          expect(
            found,
            found > allowed
              ? `${file}: ${found} threshold or viewport offenders, ${allowed} allowed. Use a container threshold of the scale (ui/list-query/layout.ts); the allowlist never grows.`
              : `${file}: ${found} offenders, ${allowed} allowed. Lower allow/${folder}.json to ${found}${found === 0 ? " (delete the entry)" : ""}.`,
          ).toBe(allowed);
        });
    });

  it("has an allowlist file for no other folder", () => {
    const names = new Set(FAMILY_FOLDERS.map((f) => `${f}.json`));
    const present = readdirSync(ALLOW_DIR).filter((n) => n.endsWith(".json"));
    expect(present.filter((n) => !names.has(n))).toEqual([]);
  });
});
