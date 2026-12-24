/**
 * rowFit's decision: the list's layout from its measured rows.
 *
 * `decideRowFit` is pure arithmetic on widths in px, so its thresholds are
 * pinned here instead of only through e2e screenshots: the band at exactly
 * the width it needs, an outlier row wrapping inside the band, the share of
 * two-line rows that stacks a list, the Sphäre naming at every width, the
 * name column never narrower than its longest word, and the per-list place
 * of a pill beside the name.
 */
import { describe, it, expect } from "vitest";
import {
  BAND_FROM_REM,
  BAND_GUTTER_REM,
  FACT_GAP_REM,
  FACT_TRACKS,
  STACKED_FROM_REM,
  TRAIL_SHARE,
  decideFacts,
  decideRowFit,
  decideTrail,
  metaLines,
  placeFacts,
  type FitFact,
  type FitInput,
  type FitRow,
} from "./row-fit.js";

const ROOT = 16;
const SEP = 14;
const GUTTER = BAND_GUTTER_REM * ROOT - SEP; // 10
/** The decision's slack (1px) and rounding margin (0.5px). */
const MARGIN = 1.5;

/** A row: a name, plain facts and an optional Sphäre (full, short). */
function row(
  title: number,
  facts: number[],
  sphere?: [number, number],
  extra = 0,
): FitRow {
  return {
    title: title + extra,
    extras: extra,
    segment: Math.min(title, 80),
    facts: [
      ...facts.map((w) => ({ full: w, short: w, sphere: false })),
      ...(sphere ? [{ full: sphere[0], short: sphere[1], sphere: true }] : []),
    ],
    lines: [],
  };
}

function input(rows: FitRow[], avail: number, over: Partial<FitInput> = {}) {
  return {
    rows,
    avail,
    rowWidth: 60 * ROOT,
    root: ROOT,
    sep: SEP,
    mode: "wrap" as const,
    ...over,
  };
}

/** A meta line's width with its separators. */
const metaOf = (facts: number[]) => facts.reduce((s, w) => s + SEP + w, 0);

describe("metaLines", () => {
  it("fills a line greedily and moves a whole fact to the next one", () => {
    const r = row(100, [100, 100, 100]);
    expect(metaLines(r, "full", 3 * (SEP + 100), SEP)).toBe(1);
    expect(metaLines(r, "full", 3 * (SEP + 100) - 1, SEP)).toBe(2);
    expect(metaLines(r, "full", SEP + 100, SEP)).toBe(3);
  });

  it("counts the Sphäre at the naming asked for", () => {
    const r = row(100, [100], [150, 50]);
    const box = metaOf([100, 50]);
    expect(metaLines(r, "short", box, SEP)).toBe(1);
    expect(metaLines(r, "full", box, SEP)).toBe(2);
  });
});

describe("decideRowFit: the band", () => {
  it("turns the band on at exactly the width a one-line list needs", () => {
    const rows = [row(160, [80, 120]), row(120, [80, 100])];
    const need = 160 + MARGIN + GUTTER + metaOf([80, 120]);
    const at = decideRowFit(input(rows, need));
    expect(at.band).toBe("on");
    expect(at.titleFit).toBe(161);
    // One pixel less: the widest meta takes a second line, and in a
    // two-row list one two-line row is allowed (at most a third, min 1).
    const less = decideRowFit(input(rows, need - 1));
    expect(less.band).toBe("on");
  });

  it("keeps the band when one outlier row wraps its meta (an eight-row list)", () => {
    const rows = [
      ...Array.from({ length: 7 }, () => row(200, [80, 100], [120, 40])),
      row(200, [80, 100, 220], [120, 40]),
    ];
    const typical = 200 + MARGIN + GUTTER + metaOf([80, 100, 120]);
    const d = decideRowFit(input(rows, typical + 40));
    expect(d.band).toBe("on");
    expect(d.names).toBe("full");
  });

  it("stacks the list when more than a third of its rows would take two lines", () => {
    const wide = row(200, [80, 100, 150]);
    const short = row(200, [80, 100]);
    const avail = 200 + MARGIN + GUTTER + metaOf([80, 100]) + 40;
    // 3 of 9 two-line rows: allowed (a third).
    const nine = [wide, wide, wide, ...Array(6).fill(short)];
    expect(decideRowFit(input(nine, avail)).band).toBe("on");
    // 4 of 9: stacked.
    const more = [wide, wide, wide, wide, ...Array(5).fill(short)];
    expect(decideRowFit(input(more, avail)).band).toBe("off");
  });

  it("never lets a meta take three lines in the band", () => {
    const rows = [row(200, [150, 150, 150])];
    const avail = 200 + MARGIN + GUTTER + 2 * (SEP + 150) - 1;
    // Two of the three facts fit a line: two lines, the band holds.
    expect(decideRowFit(input(rows, avail)).band).toBe("on");
    const narrow = 160 + MARGIN + GUTTER + (SEP + 150);
    expect(decideRowFit(input(rows, narrow)).band).toBe("off");
  });

  it("is off below the band's row width, whatever fits", () => {
    const rows = [row(80, [40])];
    const d = decideRowFit(
      input(rows, 600, { rowWidth: BAND_FROM_REM * ROOT - 1 }),
    );
    expect(d.band).toBe("off");
    expect(d.titleFit).toBeNull();
  });

  it("prefers a wrapped fact to a wrapped name at the same number of two-line rows", () => {
    // Widening the name column to the long name pushes one meta onto a
    // second line; keeping it narrow wraps the name. Same count: the name
    // stays whole.
    const rows = [row(300, [80, 100]), row(150, [80, 100, 140])];
    const avail = 300 + MARGIN + GUTTER + metaOf([80, 100]) + 10;
    const d = decideRowFit(input(rows, avail));
    expect(d.band).toBe("on");
    expect(d.titleFit).toBe(301);
  });

  it("never makes the name column narrower than the longest word", () => {
    const rows = [
      { ...row(400, [80]), segment: 200 },
      row(100, [80, 100, 100, 100]),
    ];
    const d = decideRowFit(input(rows, 900));
    expect(d.titleFloor).toBeGreaterThanOrEqual(200);
    expect(d.titleFit ?? 0).toBeGreaterThanOrEqual(200);
  });
});

describe("decideRowFit: one Sphäre naming per list", () => {
  it("takes the short name where it keeps more rows on one line", () => {
    const rows = [row(200, [80], [210, 60]), row(200, [80], [120, 40])];
    const avail = 200 + MARGIN + GUTTER + metaOf([80, 120]) + 5;
    const d = decideRowFit(input(rows, avail, { mode: "stack" }));
    expect(d.band).toBe("on");
    expect(d.names).toBe("short");
  });

  it("keeps the full name where both namings leave every row on one line", () => {
    const rows = [row(200, [80], [210, 60])];
    const d = decideRowFit(input(rows, 900));
    expect(d.names).toBe("full");
  });

  it("uses the full name in a stacked or phone list wherever it fits a line", () => {
    const rows = [row(200, [500, 400], [210, 60])];
    const phone = decideRowFit(
      input(rows, 230, { rowWidth: STACKED_FROM_REM * ROOT - 1 }),
    );
    expect(phone.band).toBe("off");
    expect(phone.names).toBe("full");
    // A meta narrower than the full name: every row takes the short one.
    const tiny = decideRowFit(
      input(rows, 200, { rowWidth: STACKED_FROM_REM * ROOT - 1 }),
    );
    expect(tiny.names).toBe("short");
  });
});

describe("decideRowFit: modes", () => {
  const rows = [
    ...Array.from({ length: 7 }, () => row(200, [80, 100])),
    row(200, [80, 100, 260]),
  ];
  const avail = 256 + MARGIN + GUTTER + metaOf([80, 100]) + 40;

  it("`wrap` keeps the band for one outlier", () => {
    expect(decideRowFit(input(rows, avail)).band).toBe("on");
  });

  it("`stack` stacks the list unless every meta fits beside a 16rem name", () => {
    expect(decideRowFit(input(rows, avail, { mode: "stack" })).band).toBe(
      "off",
    );
    const roomy = 256 + MARGIN + GUTTER + metaOf([80, 100, 260]);
    expect(decideRowFit(input(rows, roomy, { mode: "stack" })).band).toBe("on");
  });

  it("`narrow` lowers the name floor to 12rem", () => {
    const long = [row(260, [80, 100, 200])];
    const at = 192 + MARGIN + GUTTER + metaOf([80, 100, 200]);
    expect(decideRowFit(input(long, at, { mode: "stack" })).band).toBe("off");
    const d = decideRowFit(input(long, at, { mode: "narrow" }));
    expect(d.band).toBe("on");
    expect(d.titleFit).toBe(193);
  });
});

describe("decideRowFit: a pill beside the name", () => {
  const phone = { rowWidth: STACKED_FROM_REM * ROOT - 1 };

  it("leaves every pill where it is when every name fits beside it", () => {
    const rows = [row(120, [80], undefined, 60), row(100, [80], undefined, 60)];
    expect(decideRowFit(input(rows, 200, phone)).extra).toBeNull();
  });

  it("puts every pill under its name where the trail stands beside it", () => {
    const rows = [row(220, [80], undefined, 60), row(100, [80], undefined, 60)];
    const compact = { ...phone, trailBeside: true };
    expect(decideRowFit(input(rows, 200, phone)).extra).toBe("beside");
    expect(decideRowFit(input(rows, 200, compact)).extra).toBe("below");
    // Every name fits beside its pill: nothing to move.
    expect(decideRowFit(input(rows, 320, compact)).extra).toBeNull();
  });

  it("puts every pill beside its name when each name's longest word still fits", () => {
    const rows = [row(220, [80], undefined, 60), row(100, [80], undefined, 60)];
    expect(decideRowFit(input(rows, 200, phone)).extra).toBe("beside");
  });

  it("lets a compound break at its hyphen beside the pill on a phone", () => {
    // „Vereinsheim-Renovierung": the whole word does not fit beside the
    // pill, its two pieces do.
    const rows = [
      { ...row(220, [80], undefined, 60), segment: 170, piece: 90 },
      row(100, [80], undefined, 60),
    ];
    expect(decideRowFit(input(rows, 200, phone)).extra).toBe("beside");
  });

  it("puts every pill under its name when one name's longest word would not fit", () => {
    const rows = [
      { ...row(220, [80], undefined, 60), segment: 170 },
      row(100, [80], undefined, 60),
    ];
    expect(decideRowFit(input(rows, 200, phone)).extra).toBe("below");
  });
});

describe("decideRowFit: a pill beside the name in the band", () => {
  it("keeps a compound whole in the band (only a phone row breaks it at its hyphen)", () => {
    // „Vereinsheim-Renovierung" (170px, pieces 90px) beside a 60px pill.
    // A 181px column keeps every other name and pill on one line, but
    // beside the pill it leaves the compound ~115px: it would break at its
    // hyphen. Below would put all six rows on two lines. Stacked, every
    // name fits beside its pill.
    const rows = [
      { ...row(250, [80], undefined, 60), segment: 170, piece: 90 },
      ...Array.from({ length: 5 }, () => row(120, [80, 60], undefined, 60)),
    ];
    const d = decideRowFit(input(rows, 380));
    expect(d.band).toBe("off");
    expect(d.extra).toBeNull();
    // On a phone the same compound may break at its hyphen beside the pill.
    const phone = decideRowFit(
      input(rows, 200, { rowWidth: STACKED_FROM_REM * ROOT - 1 }),
    );
    expect(phone.extra).toBe("beside");
  });

  it("counts every pill row as two-line when its pill goes below the name", () => {
    // One unbreakable 190px word with a pill, five 130px names with pills.
    // A 191px column fits every name, but the outlier's pill would go
    // below, and below puts the pill under the name in EVERY row: six
    // two-line rows, not one. The list stacks.
    const rows = [
      { ...row(190, [80], undefined, 60), segment: 190 },
      ...Array.from({ length: 5 }, () => row(130, [80], undefined, 60)),
    ];
    const d = decideRowFit(input(rows, 340));
    expect(d.band).toBe("off");
    expect(d.extra).toBeNull();
  });
});

describe("decideRowFit: the share has a floor of one row", () => {
  const wide = row(200, [80, 100, 150]);
  const short = row(200, [80, 100]);
  const avail = 200 + MARGIN + GUTTER + metaOf([80, 100]) + 40;

  it("keeps the band for a one-row list whose row wraps", () => {
    expect(decideRowFit(input([wide], avail)).band).toBe("on");
  });

  it("keeps the band for a two-row list with one outlier, not for two", () => {
    expect(decideRowFit(input([wide, short], avail)).band).toBe("on");
    expect(decideRowFit(input([wide, wide], avail)).band).toBe("off");
  });
});

describe("decideTrail: the columns of status and amount", () => {
  const ROW = 800;
  const CAP = ROW * TRAIL_SHARE;

  it("makes each column as wide as the widest part of the list", () => {
    const trails = [
      { status: 70, amount: 52 },
      { status: 96, amount: 40 },
      { status: 62, amount: 88 },
    ];
    expect(decideTrail(trails, ROW)).toEqual({ status: 96, amount: 88 });
  });

  it("counts a row with only one of the two, and one without a trail", () => {
    const trails = [
      { status: 70, amount: 52 },
      { status: 96, amount: 0 },
      { status: 0, amount: 88 },
      undefined,
    ];
    expect(decideTrail(trails, ROW)).toEqual({ status: 96, amount: 88 });
  });

  it("has no column for a part no row has", () => {
    expect(decideTrail([{ status: 0, amount: 60 }], ROW)).toEqual({
      status: null,
      amount: 60,
    });
    expect(decideTrail([{ status: 70, amount: 0 }], ROW)).toEqual({
      status: 70,
      amount: null,
    });
    expect(decideTrail([undefined], ROW)).toBeNull();
    expect(decideTrail([], ROW)).toBeNull();
  });

  it("leaves out a status wider than a quarter of the row", () => {
    const usual = [
      { status: 70, amount: 52 },
      { status: 96, amount: 52 },
    ];
    const at = decideTrail([...usual, { status: CAP, amount: 52 }], ROW);
    expect(at?.status).toBe(CAP);
    const over = decideTrail([...usual, { status: CAP + 1, amount: 52 }], ROW);
    expect(over?.status).toBe(96);
  });

  it("stops at the quarter where every status is wider", () => {
    const trails = [
      { status: CAP + 10, amount: 52 },
      { status: CAP + 90, amount: 52 },
    ];
    expect(decideTrail(trails, ROW)?.status).toBe(CAP);
  });

  it("leaves a list alone once one of its trails is the app's own", () => {
    expect(decideTrail([{ status: 70, amount: 52 }, "own"], ROW)).toBeNull();
  });

  it("counts a head's labels, for the columns the rows fill", () => {
    const head = { status: 80, amount: 120 };
    expect(decideTrail([{ status: 70, amount: 52 }], ROW, head)).toEqual({
      status: 80,
      amount: 120,
    });
    expect(decideTrail([{ status: 0, amount: 52 }], ROW, head)).toEqual({
      status: null,
      amount: 120,
    });
    // One label over a list that has only a status names that status.
    const one = { status: 0, amount: 90 };
    expect(decideTrail([{ status: 70, amount: 0 }], ROW, one)).toEqual({
      status: 90,
      amount: null,
    });
  });
});

describe("placeFacts: which track a fact stands in", () => {
  it("counts the facts of a row", () => {
    expect(placeFacts([{}, {}, {}], [])).toEqual([0, 1, 2]);
  });

  it("keeps a named fact in its track where the one before it is missing", () => {
    const names: (string | null)[] = [];
    const date = { name: "date" };
    const place = { name: "place" };
    expect(placeFacts([{}, date, place], names)).toEqual([0, 1, 2]);
    expect(placeFacts([{}, place], names)).toEqual([0, 2]);
    expect(names).toEqual([null, "date", "place"]);
  });

  it("orders names by their first appearance", () => {
    const names: (string | null)[] = [];
    placeFacts([{ name: "id" }, { name: "place" }], names);
    expect(
      placeFacts([{ name: "id" }, { name: "date" }, { name: "place" }], names),
    ).toEqual([0, 2, 1]);
  });

  it("never puts two facts of a row in one track", () => {
    const names = [null, "date", "place"];
    expect(placeFacts([{ name: "place" }, {}, {}], names)).toEqual([2, 1, 3]);
    expect(placeFacts([{ name: "date" }, { name: "date" }], names)).toEqual([
      1, 2,
    ]);
  });

  it("gives a flag the end and no position", () => {
    expect(placeFacts([{ end: true }, {}, {}], [])).toEqual(["end", 0, 1]);
  });
});

describe("decideFacts: the columns of the facts", () => {
  const facts = (list: (Partial<FitFact> & { full: number })[]): FitRow => ({
    ...row(200, []),
    facts: list.map((f) => ({ short: f.full, sphere: false, ...f })),
  });
  const decide = (rows: FitRow[], avail: number, head?: FitFact[]) => {
    const i = input(rows, avail);
    return decideFacts(i, decideRowFit(i), head);
  };

  it("makes each track as wide as the widest fact in it", () => {
    const d = decide([row(200, [80, 60]), row(200, [70, 120, 40])], 900);
    expect(d?.widths).toEqual([80, 120, 40]);
    expect(d?.end).toBeNull();
  });

  it("leaves the name what the tracks and their gaps do not take", () => {
    const d = decide([row(200, [80, 60]), row(200, [70, 120, 40])], 900)!;
    const rest = 900 - 240 - 3 * FACT_GAP_REM * ROOT;
    expect(d.titleFit).toBeLessThan(rest);
    // Only what rounding the written lengths may take.
    expect(d.titleFit).toBeGreaterThan(rest - 2);
  });

  it("keeps the track of a named fact a row does not have", () => {
    const d = decide(
      [
        facts([
          { full: 50 },
          { full: 70, name: "date" },
          { full: 90, name: "place" },
        ]),
        facts([{ full: 50 }, { full: 110, name: "place" }]),
      ],
      900,
    );
    expect(d?.names).toEqual([null, "date", "place"]);
    expect(d?.widths).toEqual([50, 70, 110]);
  });

  it("gives the flags a track of their own", () => {
    const d = decide(
      [
        facts([{ full: 50 }, { full: 84, end: true }]),
        facts([{ full: 60 }, { full: 70 }]),
      ],
      900,
    );
    expect(d?.widths).toEqual([60, 70]);
    expect(d?.end).toBe(84);
  });

  it("falls back for the whole list once the name has less than its floor", () => {
    // One line holds either row; the tracks need room for both widest facts.
    const rows = [row(200, [400, 60]), row(200, [60, 400])];
    // The floor is 10rem, the two tracks 800 and their gaps.
    const need = 160 + 800 + 2 * FACT_GAP_REM * ROOT;
    expect(decide(rows, need + 3)).not.toBeNull();
    expect(decide(rows, need)).toBeNull();
    expect(decideRowFit(input(rows, need)).band).toBe("on");
  });

  it("takes the short Sphäre name before it falls back", () => {
    // The floor of names this short is the names' own width.
    const rows = [row(100, [300], [260, 80]), row(100, [100, 40])];
    const full = 100 + 560 + 2 * FACT_GAP_REM * ROOT;
    expect(decide(rows, full + 3)?.naming).toBe("full");
    const d = decide(rows, full);
    expect(d?.naming).toBe("short");
    expect(d?.widths).toEqual([300, 80]);
  });

  it("stays away from a stacked list, a full-width line and too many tracks", () => {
    const rows = [row(200, [80, 60])];
    const phone = input(rows, 300, { rowWidth: 400 });
    expect(decideFacts(phone, decideRowFit(phone))).toBeNull();
    const line = { ...row(200, [80]), lines: [10] };
    expect(decide([...rows, line], 900)).toBeNull();
    const many = (n: number) => [row(200, Array<number>(n).fill(20))];
    expect(decide(many(FACT_TRACKS), 900)).not.toBeNull();
    expect(decide(many(FACT_TRACKS + 1), 900)).toBeNull();
    expect(decide([row(200, [])], 900)).toBeNull();
  });

  it("counts a head's labels, for the tracks the rows fill", () => {
    const label = (full: number) => ({ full, short: full, sphere: false });
    const d = decide([row(200, [50, 60])], 900, [
      label(90),
      label(20),
      label(70),
    ]);
    expect(d?.widths).toEqual([90, 60]);
  });
});
