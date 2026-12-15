/**
 * The list family answers to the width of its container (C-RESP-1), and only
 * at the widths of its scale (`ui/list-query/layout.ts`).
 *
 * Fails on a container threshold off the scale and on any viewport variant or
 * width query, in the family's source files. What the family does today is in
 * `allow/<folder>.json` (file, then a count per kind: viewport, threshold, script), one file per
 * component folder. The allowlist only shrinks: a file that gains an offender
 * fails, one that loses an offender fails until its count is lowered to match,
 * and one kind of offender never pays for another.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FAMILY_FOLDERS,
  LOOSE_FILES,
  familyFiles,
  KINDS,
  type OffenderKind,
  countsIn,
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

type Counts = Partial<Record<OffenderKind, number>>;

function allowlist(folder: string): Record<string, Counts> {
  const p = join(ALLOW_DIR, `${folder}.json`);
  return existsSync(p)
    ? (JSON.parse(readFileSync(p, "utf8")) as Record<string, Counts>)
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

  it("flags a threshold it cannot read as off the scale", () => {
    expect(
      kinds(
        `class="@[30ch]:flex @[var(--w)]:grid @min-[calc(100%-2rem)]:p-1 @[40rem]:p-2"`,
      ),
    ).toEqual(["@[30ch]", "@[var(--w)]", "@min-[calc(100%-2rem)]"]);
  });

  it("flags CSS container conditions off the scale or unreadable", () => {
    expect(
      kinds(`@container (min-width: 40rem) { a {} }
@container pg (width >= 41rem) { a {} }
@container (min-inline-size: 41rem) { a {} }
@container (min-width: calc(40rem + 1px)) { a {} }
@container (40rem <= width <= 64rem) { a {} }`),
    ).toEqual([
      "@container (width >= 41rem)",
      "@container (min-inline-size: 41rem)",
      "@container (min-width: calc(40rem + 1px))",
    ]);
  });

  it("flags viewport variants, also in a template literal", () => {
    expect(
      kinds(
        'class="md:flex dark:lg:p-2 max-md:hidden min-[40rem]:grid class:sm:x" cn(`md:${x}`, `p-1 lg:${y}`)',
      ),
    ).toEqual([
      "md:flex",
      "dark:lg:p-2",
      "max-md:hidden",
      "min-[40rem]:grid",
      "class:sm:x",
      "md:${x}",
      "lg:${y}",
    ]);
  });

  it("flags width queries in CSS and in script", () => {
    expect(
      kinds(
        `@media (min-width: 40rem) { } @media (max-inline-size: 40rem) { } @media (hover: hover) { } matchMedia("(max-width: 600px)") new MediaQuery('(width < 48rem)') matchMedia(query) new MediaQuery(q, true) matchMedia("(prefers-reduced-motion: reduce)")`,
      ),
    ).toEqual([
      "@media (min-width: 40rem)",
      "@media (max-inline-size: 40rem)",
      `matchMedia("(max-width: 600px)"`,
      `MediaQuery('(width < 48rem)'`,
      "matchMedia(",
      "MediaQuery(",
    ]);
  });

  it("flags the window's width read in script", () => {
    expect(
      kinds(`<svelte:window bind:innerWidth={w} bind:scrollY={y} />
import { innerWidth } from "svelte/reactivity/window";
import { scrollY } from "svelte/reactivity/window";`),
    ).toEqual([
      "<svelte:window bind:innerWidth",
      `import { innerWidth } from "svelte/reactivity/window"`,
    ]);
  });

  it("counts per kind", () => {
    expect(
      countsIn(`class="md:flex @[41rem]:p-1 lg:hidden" matchMedia(q)`),
    ).toEqual({ viewport: 2, threshold: 1, script: 1 });
  });

  it("leaves other media queries, pointer variants, values and comments alone", () => {
    expect(
      kinds(`<!-- md:flex @[41rem]: -->
// @[41rem]:flex
/* sm:p-2 */
const a = 1; // md:flex @[41rem]:p-1
const url = "https://example.test/lg:x";
<div data-variant="lg:x" aria-label="md:y" class="pointer-coarse:min-h-11 @container/x"></div>
matchMedia("(prefers-reduced-motion: reduce)")`),
    ).toEqual([]);
  });
});

describe("the family's source", () => {
  const files = familyFiles();
  const counted = new Map(
    files.map((f) => [f.file, countsIn(readFamilyFile(f.file))]),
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
        for (const kind of KINDS)
          it(`${file} has no more ${kind} offenders than its allowance`, () => {
            const found = counted.get(file)![kind] ?? 0;
            const allowed = allow[file]?.[kind] ?? 0;
            expect(
              found,
              found > allowed
                ? `${file}: ${found} ${kind} offenders, ${allowed} allowed. Use a container threshold of the scale (ui/list-query/layout.ts); the allowlist never grows, and one kind never pays for another.`
                : `${file}: ${found} ${kind} offenders, ${allowed} allowed. Lower allow/${folder}.json to ${found}${found === 0 ? " (delete the entry)" : ""}.`,
            ).toBe(allowed);
          });
    });

  it("has an allowlist file for no other folder", () => {
    const names = new Set(FAMILY_FOLDERS.map((f) => `${f}.json`));
    const present = readdirSync(ALLOW_DIR).filter((n) => n.endsWith(".json"));
    expect(present.filter((n) => !names.has(n))).toEqual([]);
  });
});
