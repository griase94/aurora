// @vitest-environment node
/** The reason a pull request's text gives for an entry's growth. */
import { describe, expect, it } from "vitest";
import { compareSizes } from "../kit-entry-size.mjs";
import { judge, sizeReasons } from "./size-check.mjs";

const reasons = (text: string) => Object.fromEntries(sizeReasons(text));

describe("sizeReasons", () => {
  it("reads one line for one entry or several", () => {
    expect(
      reasons(
        "## Why\n\nText.\n\nSize: popover, parse/iban: the registry has two more countries\nSize: the frame: the rail folds\n",
      ),
    ).toEqual({
      popover: "the registry has two more countries",
      "parse/iban": "the registry has two more countries",
      "the frame": "the rail folds",
    });
  });

  it("reads it as a list item, bold or with code marks", () => {
    expect(
      reasons("- **Size:** `dialog`: a drag handle: its own code"),
    ).toEqual({ dialog: "a drag handle: its own code" });
  });

  it("takes the printed line for no reason until it is filled in, and reads no comment", () => {
    expect(reasons("Size: popover: <why>")).toEqual({});
    expect(reasons("Size: popover:   \nNext line")).toEqual({});
    expect(reasons("<!-- Size: popover: a reason -->")).toEqual({});
  });
});

describe("judge", () => {
  const rows = compareSizes(
    new Map([
      ["popover", { now: 1000, later: 0 }],
      ["dialog", { now: 1000, later: 0 }],
      ["table", { now: 1000, later: 0 }],
    ]),
    new Map([
      ["popover", { now: 2000, later: 0 }],
      ["dialog", { now: 2000, later: 0 }],
      ["table", { now: 1100, later: 0 }],
    ]),
  );

  it("misses a reason for each entry past its room that has none, and only there", () => {
    const { explained, missing } = judge(
      rows,
      sizeReasons("Size: popover: it opens as a sheet on a phone"),
    );
    expect(explained.map((e) => [e.row.name, e.why])).toEqual([
      ["popover", "it opens as a sheet on a phone"],
    ]);
    expect(missing.map((r) => r.name)).toEqual(["dialog"]);
  });
});
