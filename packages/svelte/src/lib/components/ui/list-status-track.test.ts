/**
 * The status track is written twice — `md:` for TransactionRow, `@lg:` for
 * the member Auslagen panel — because Tailwind needs literal class names. This
 * keeps the two sets from drifting apart.
 */
import { describe, it, expect } from "vitest";
import {
  AMOUNT_TRACK,
  PANEL_AMOUNT_TRACK,
  PANEL_ROW,
  PANEL_STATUS_TRACK,
  PANEL_TRAILING,
  PANEL_TRAILING_ALIGN,
  STATUS_TRACK,
  TEXT_ALIGN,
  TITLE_WRAP,
  TRAILING,
} from "./list-status-track.js";

const tokens = (cls: string) => cls.split(/\s+/).filter(Boolean);
/** Tokens that start exactly with `prefix`, with the prefix stripped. */
const prefixed = (cls: string, prefix: string) =>
  tokens(cls)
    .filter((t) => t.startsWith(prefix))
    .map((t) => t.slice(prefix.length))
    .sort();
/** Tokens without any variant prefix (the shared base). */
const base = (cls: string) =>
  tokens(cls)
    .filter((t) => !t.includes(":"))
    .sort();

describe("list-status-track — md: and @lg: sets stay equal", () => {
  it("status track", () => {
    expect(prefixed(STATUS_TRACK, "md:")).toEqual(
      prefixed(PANEL_STATUS_TRACK, "@lg:"),
    );
    expect(prefixed(STATUS_TRACK, "md:").length).toBeGreaterThan(0);
  });

  it("amount track", () => {
    expect(prefixed(AMOUNT_TRACK, "md:")).toEqual(
      prefixed(PANEL_AMOUNT_TRACK, "@lg:"),
    );
    expect(prefixed(AMOUNT_TRACK, "md:").length).toBeGreaterThan(0);
  });

  it("trailing cluster: the same base and the same switched layout", () => {
    // Only exact `md:` tokens are compared against `@lg:`: the stacked
    // top-alignment is `max-md:` in the row and lives in its own constant for
    // the panel (EntityRow's wrapper, below).
    expect(base(TRAILING)).toEqual(base(PANEL_TRAILING));
    expect(base(TRAILING)).toEqual(["flex", "flex-col", "items-end"]);
    expect(prefixed(TRAILING, "md:")).toEqual(prefixed(PANEL_TRAILING, "@lg:"));
  });

  it("stacked cluster is top-aligned in both: max-md:self-start twins @max-lg:", () => {
    // A13: a centred stack floats between the title and the meta line. The
    // row's `-mb-px` (divide-y pixel on a 52px row) has no panel counterpart:
    // a stacked panel row is taller than its cluster.
    expect(prefixed(TRAILING, "max-md:")).toContain("self-start");
    expect(prefixed(PANEL_TRAILING_ALIGN, "@max-lg:")).toEqual(["self-start"]);
  });
});

describe("list-status-track — the narrowest widths", () => {
  it("the phone title breaks long words, only below md", () => {
    // md:truncate keeps desktop titles on one line with an ellipsis; the
    // break rule must not leak there.
    expect(tokens(TITLE_WRAP).length).toBeGreaterThan(0);
    for (const t of tokens(TITLE_WRAP)) expect(t.startsWith("max-md:")).toBe(true);
    expect(tokens(TITLE_WRAP)).toContain("max-md:[overflow-wrap:anywhere]");
  });

  it("the hyphenation limits reach both engines", () => {
    // WebKit (every iPhone browser) ignores hyphenate-limit-chars; without its
    // own -webkit- pair it ran on its defaults and split „Kabel-/binder".
    // The pair is gated on the title box, so the column must be the container.
    expect(tokens(TITLE_WRAP)).toEqual(
      expect.arrayContaining([
        "max-md:hyphens-auto",
        "max-md:[hyphenate-limit-chars:12_6_4]",
        "max-md:@min-[6rem]:[-webkit-hyphenate-limit-before:6]",
        "max-md:@min-[6rem]:[-webkit-hyphenate-limit-after:4]",
      ]),
    );
    expect(tokens(TEXT_ALIGN)).toContain("max-md:@container");
  });

  it("narrow panel: nothing unboxes; EntityRow's grid stacks the trail itself", () => {
    // `contents` on the cluster dropped the amount and the pill into the
    // grid's lead column at 320.
    for (const cls of [PANEL_ROW, PANEL_TRAILING, PANEL_TRAILING_ALIGN, PANEL_STATUS_TRACK, PANEL_AMOUNT_TRACK]) {
      expect(prefixed(cls, "@max-xs:")).toEqual([]);
      expect(tokens(cls)).not.toContain("contents");
    }
  });
});
