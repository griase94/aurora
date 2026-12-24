// @vitest-environment node
/** The reason a pull request's text gives for an entry's growth. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { compareSizes } from "../kit-entry-size.mjs";
import {
  harmless,
  isCombinedDraft,
  judge,
  sizeReasons,
  verdict,
} from "./size-check.mjs";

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

describe("the reason's text", () => {
  it("may start with a tag's name", () => {
    expect(reasons("Size: dialog: <dialog> needs a fallback")).toEqual({
      dialog: "<dialog> needs a fallback",
    });
  });

  it("starts no workflow command and no HTML in the log and the summary", () => {
    expect(harmless("a ##[stop-commands]x ::error::y <!-- z")).toBe(
      "a ## [stop-commands]x : :error: :y &lt;!-- z",
    );
    expect(harmless(":::error:::x")).not.toContain("::");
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

  it("is red until every one has its reason", () => {
    const red = verdict(rows, "");
    expect(red.red).toBe(true);
    expect(red.annotations).toHaveLength(2);
    expect(red.annotations[0]).toMatch(
      /^::error title=Size::popover: at once 2000 B, \+1000 B \(\+100\.0 %25\)/,
    );
    expect(red.help).toContain("Size: popover, dialog: <why>");
    // The line as it is printed is no reason yet.
    expect(verdict(rows, red.help.join("\n")).red).toBe(true);
    const green = verdict(rows, "Size: popover, dialog: both open as a sheet");
    expect(green).toMatchObject({ red: false, annotations: [], help: [] });
    expect(green.report).toContain(
      "reason given for dialog: both open as a sheet",
    );
  });

  it("only reports a combined draft", () => {
    const combined = verdict(rows, "", { combined: true });
    expect(combined.red).toBe(false);
    expect(combined.annotations[0]).toMatch(/^::warning /);
  });

  it("names a new entry, which has no limit", () => {
    const fresh = compareSizes(
      new Map(),
      new Map([["meter", { now: 50_000, later: 0 }]]),
    );
    const v = verdict(fresh, "");
    expect(v.red).toBe(false);
    expect(v.annotations).toEqual([
      "::notice title=Size::new, so without a limit; its size is for the review: meter: at once 50000 B, new",
    ]);
  });
});

describe("a combined draft", () => {
  const env = {
    DRAFT: "true",
    REPO: "someone/aurora",
    HEAD_REPO: "someone/aurora",
    HEAD_REF: "train/12",
  };

  it("is a draft of this repository on a branch train/<n>, and nothing else", () => {
    expect(isCombinedDraft(env)).toBe(true);
    for (const other of [
      { DRAFT: "false" },
      { HEAD_REPO: "stranger/aurora" },
      { HEAD_REPO: "", REPO: "" },
      { HEAD_REF: "train/of-thought" },
      { HEAD_REF: "fix/train/12" },
    ])
      expect(isCombinedDraft({ ...env, ...other })).toBe(false);
  });
});

describe("the job", () => {
  const ci = parseYaml(
    readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    ),
  );

  it("checks out the merge commit with its first parent, and measures against that", () => {
    const { steps } = ci.jobs.size;
    const checkout = steps.find((s: { uses?: string }) =>
      s.uses?.startsWith("actions/checkout@"),
    );
    expect(checkout.with["fetch-depth"]).toBe(2);
    expect(steps.at(-1).run).toBe(
      "node scripts/ci/size-check.mjs --base HEAD^1",
    );
  });
});
