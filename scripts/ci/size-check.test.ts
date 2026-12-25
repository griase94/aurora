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
  namesOne,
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

  it("keeps every line for an entry", () => {
    expect(
      reasons("Size: popover: drag.ts\nSize: popover: also nicer"),
    ).toEqual({ popover: "drag.ts; also nicer" });
  });

  it("reads it as a list item, bold or with code marks", () => {
    expect(
      reasons("- **Size:** `dialog`: a drag handle: its own code"),
    ).toEqual({ dialog: "a drag handle: its own code" });
  });

  it("takes the printed line for no reason until it is filled in, and reads no comment", () => {
    const printed =
      "Size: popover: <what grew, with a file this pull request changes, and why it has to>";
    expect(reasons(printed)).toEqual({});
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

describe("namesOne", () => {
  const files = [
    "packages/svelte/src/lib/ui/popover/drag.ts",
    "packages/svelte/src/lib/ui/popover/index.ts",
    "packages/svelte/src/lib/ui/_shared/lock.svelte.ts",
    "packages/svelte/package.json",
    "README.md",
  ];

  it.each([
    "drag.ts: its own pointer handling",
    "its own pointer handling, in `popover/drag.ts`.",
    "./popover/drag.ts",
    "_drag.ts_ handles the pointer",
    "drag.ts's pointer handling",
    "packages/svelte/src/lib/ui/popover/drag.ts",
    "https://github.com/someone/aurora/blob/main/packages/svelte/src/lib/ui/popover/drag.ts",
    "popover/index.ts",
    "_shared/lock.svelte.ts",
    "all of ui/popover",
    "all of popover/",
  ])("finds the changed source in: %s", (why) => {
    expect(namesOne(why, files)).toBe(true);
  });

  it.each([
    "the popover got larger",
    "bumped to make CI green",
    "it grew in packages/svelte",
    "src/lib got bigger",
    "it grew, see README.md and package.json",
    "index.ts",
    "and/or",
    "dialog/drag.ts",
    "rag.ts",
    "ui/pop",
  ])("finds none in: %s", (why) => {
    expect(namesOne(why, files)).toBe(false);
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

  const files = [
    "packages/svelte/src/lib/components/ui/popover/popover-sheet.svelte",
    "pnpm-lock.yaml",
  ];

  it("misses a reason for each entry past its room that has none, and only there", () => {
    const { explained, missing } = judge(
      rows,
      sizeReasons(
        "Size: popover: popover-sheet.svelte, a sheet on a phone\nSize: dialog: it grew",
      ),
      files,
    );
    expect(explained.map((e) => [e.row.name, e.why])).toEqual([
      ["popover", "popover-sheet.svelte, a sheet on a phone"],
    ]);
    expect(missing.map((r) => r.name)).toEqual(["dialog"]);
  });

  it("is red until every one has its reason", () => {
    const red = verdict(rows, "", { files });
    expect(red.red).toBe(true);
    expect(red.annotations).toHaveLength(2);
    expect(red.annotations[0]).toMatch(
      /^::error title=Size::popover: at once 2000 B, \+1000 B \(\+100\.0 %25\)/,
    );
    expect(red.help.join("\n")).toContain("Size: popover, dialog: <what grew");
    // The line as it is printed is no reason yet.
    expect(verdict(rows, red.help.join("\n"), { files }).red).toBe(true);
    const lazy = verdict(rows, "Size: popover, dialog: it grew", { files });
    expect(lazy.red).toBe(true);
    expect(lazy.help.join("\n")).toContain("One given here does not");
    const green = verdict(
      rows,
      "Size: popover, dialog: both open as popover-sheet.svelte",
      { files },
    );
    expect(green).toMatchObject({ red: false, annotations: [], help: [] });
    expect(green.report).toContain(
      "reason given for dialog: both open as popover-sheet.svelte",
    );
  });

  it("only reports a combined draft", () => {
    const combined = verdict(rows, "", { files, combined: true });
    expect(combined.red).toBe(false);
    expect(combined.annotations[0]).toMatch(/^::warning /);
  });

  it("names a new entry, which has no limit", () => {
    const fresh = compareSizes(
      new Map(),
      new Map([["meter", { now: 50_000, later: 0 }]]),
    );
    const v = verdict(fresh, "", { files });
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
