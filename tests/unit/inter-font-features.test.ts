/**
 * The shipped Inter files carry every OpenType feature the CSS asks for.
 *
 * An audit found `cv11` on <html> and `zero` / `cv08` on `text-id`
 * applied in the computed style and rendering nothing: the fontsource files
 * had dropped every character variant. A computed-style check cannot see that;
 * only the font's own GSUB table can. This reads it straight from the woff2.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const FONTS = join(ROOT, "packages/svelte/src/lib/styles/fonts");

// WOFF2 known-table index (W3C WOFF2 §5.1), enough to name what we walk.
const KNOWN = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF ",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG ",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill",
];

/** The decompressed tables of a WOFF2 file, by tag (transformed ones as stored). */
function woff2Tables(buf: Buffer): Map<string, Buffer> {
  const numTables = buf.readUInt16BE(12);
  let p = 48;
  const base128 = () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const b = buf[p++]!;
      v = v * 128 + (b & 0x7f);
      if (!(b & 0x80)) return v;
    }
    throw new Error("bad UIntBase128");
  };
  const dir: Array<{ tag: string; length: number }> = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[p++]!;
    const idx = flags & 0x3f;
    const version = flags >> 6;
    let tag: string;
    if (idx === 63) {
      tag = buf.toString("latin1", p, p + 4);
      p += 4;
    } else tag = KNOWN[idx] ?? `#${idx}`;
    const orig = base128();
    const transformed =
      tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0;
    const length = transformed ? base128() : orig;
    dir.push({ tag, length });
  }
  const compressedSize = buf.readUInt32BE(20);
  const data = brotliDecompressSync(buf.subarray(p, p + compressedSize));
  const out = new Map<string, Buffer>();
  let off = 0;
  for (const { tag, length } of dir) {
    out.set(tag, data.subarray(off, off + length));
    off += length;
  }
  return out;
}

/** Feature tags in a GSUB or GPOS table's FeatureList. */
function featureTags(table: Buffer): Set<string> {
  const list = table.readUInt16BE(6);
  const count = table.readUInt16BE(list);
  const tags = new Set<string>();
  for (let i = 0; i < count; i++) {
    tags.add(table.toString("latin1", list + 2 + i * 6, list + 6 + i * 6));
  }
  return tags;
}

/** Axis tags in the fvar table. */
function axes(table: Buffer): string[] {
  const offset = table.readUInt16BE(4);
  const count = table.readUInt16BE(8);
  const size = table.readUInt16BE(10);
  return Array.from({ length: count }, (_, i) =>
    table.toString("latin1", offset + i * size, offset + i * size + 4),
  );
}

/** Every feature tag the CSS names in font-feature-settings. */
function cssFeatures(): string[] {
  const css = [
    // the application's own stylesheet, where the tree has one
    ...(existsSync(join(ROOT, "src/app.css")) ? ["src/app.css"] : []),
    "packages/svelte/src/lib/styles/fonts.css",
    "packages/svelte/src/lib/styles/base.css",
    "packages/svelte/src/lib/styles/utilities.css",
  ]
    .map((f) => readFileSync(join(ROOT, f), "utf8"))
    .join("\n");
  const tags = new Set<string>();
  for (const [, list] of css.matchAll(/font-feature-settings:\s*([^;]+);/g)) {
    for (const [, tag] of list!.matchAll(/"([a-z0-9]{4})"/g)) tags.add(tag!);
  }
  // tabular-nums and proportional-nums map onto tnum / pnum.
  if (/tabular-nums/.test(css)) tags.add("tnum");
  return [...tags];
}

describe.each(["inter-latin.woff2", "inter-latin-ext.woff2"])("%s", (file) => {
  const tables = woff2Tables(readFileSync(join(FONTS, file)));
  const gsub = featureTags(tables.get("GSUB")!);

  it("carries the features its glyphs take part in", () => {
    const wanted = cssFeatures();
    expect(wanted).toEqual(
      expect.arrayContaining(["cv11", "zero", "cv08", "tnum"]),
    );
    // Digits, arrows and contextual forms live in the latin file only; the
    // subsetter drops a feature with no glyph in the subset, and the browser
    // takes those glyphs from the latin face anyway (unicode-range).
    const here =
      file === "inter-latin.woff2"
        ? wanted
        : wanted.filter((t) => /^cv\d\d$/.test(t));
    expect(here.filter((t) => !gsub.has(t))).toEqual([]);
  });

  it("is variable on weight and optical size", () => {
    expect(axes(tables.get("fvar")!).sort()).toEqual(["opsz", "wght"]);
  });

  it("keeps kerning", () => {
    expect(featureTags(tables.get("GPOS")!).has("kern")).toBe(true);
  });
});

describe.each([
  "inter-latin.woff2",
  "inter-latin-ext.woff2",
  "inter-vietnamese.woff2",
  "inter-greek.woff2",
  "inter-greek-ext.woff2",
  "inter-cyrillic.woff2",
  "inter-cyrillic-ext.woff2",
])("%s rasteriser tables", (file) => {
  const tables = woff2Tables(readFileSync(join(FONTS, file)));

  // Without a prep program FreeType runs its autohinter on the font, and
  // Linux Chromium then rounds every advance up: a 10px caption at weight 800
  // measured 187px instead of 173px and four e2e layout guards broke on CI.
  // scripts/subset-inter.py adds the same two tables fontsource ships.
  it("carries fontsource's gasp and prep, so Linux keeps the advances", () => {
    const gasp = tables.get("gasp");
    expect(gasp, "gasp").toBeDefined();
    // version 1, one range: every size up to 0xFFFF, flags 0x000F.
    expect([...gasp!]).toEqual([0, 1, 0, 1, 0xff, 0xff, 0, 0x0f]);
    // PUSHW 511, SCANCTRL, PUSHB 4, SCANTYPE.
    expect([...tables.get("prep")!]).toEqual([
      0xb8, 0x01, 0xff, 0x85, 0xb0, 0x04, 0x8d,
    ]);
  });
});

// Linux Chromium sizes an <input> without a width from OS/2 xAvgCharWidth.
// The full font's 1311 units made the Beitragssatz amount field 11px wider
// than a 375px phone's table pane; fontsource's latin face says 1250, and the
// subset recalculates it over its own glyphs.
it("the latin face's average width is no wider than fontsource's", () => {
  const os2 = woff2Tables(readFileSync(join(FONTS, "inter-latin.woff2"))).get(
    "OS/2",
  )!;
  expect(os2.readInt16BE(2)).toBeLessThanOrEqual(1250);
});
