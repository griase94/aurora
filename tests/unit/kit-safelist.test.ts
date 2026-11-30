// @vitest-environment node
/**
 * The Handbuch's Tailwind safelist (apps/docs/scripts/kit-safelist.ts) keeps exactly
 * the tokens Tailwind compiles to CSS.
 *
 * A review measured the generated file at 101 KB of about 8,300
 * tokens, most of them words from page copy ("flattering", "gardening"), and
 * found it dropped `md:min-w-(--kit-anatomy-floor)`: the trailing `)` was
 * stripped as punctuation, which left the token unbalanced. A later pass found
 * the 58 KB that was left still held code, file names and git refs, and that
 * its hand-kept list of bare utilities missed real ones (`resize`,
 * `filter`). Since then Tailwind itself decides what a utility is; this file
 * pins the shapes it must keep and the junk it must drop, plus a ceiling.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  candidates,
  safelistCss,
  utilitiesOf,
} from "../../apps/docs/scripts/kit-safelist";

// The sentinel story's utility, assembled so this file does not write it
// down (tests/unit/kit-app-css-leak.test.ts allows it in one file only).
const SENTINEL = ["rotate", "[7deg]"].join("-");
const REPO = process.cwd();

describe("kit safelist candidates", () => {
  const pick = (text: string) => candidates(text).sort();

  it("keeps a closing parenthesis that has its opener", () => {
    expect(pick("md:min-w-(--kit-anatomy-floor)")).toEqual([
      "md:min-w-(--kit-anatomy-floor)",
    ]);
  });

  it("drops sentence punctuation around a utility", () => {
    expect(pick("(see md:flex)")).toContain("md:flex");
    expect(pick("Use text-micro.")).toContain("text-micro");
  });
});

describe("kit safelist utilities", () => {
  it("keeps utilities of every shape, the repo's own among them", async () => {
    const keep = [
      "flex",
      "resize",
      "filter",
      "md:min-w-(--kit-anatomy-floor)",
      "[contain:layout]",
      "bg-primary/5",
      "!hidden",
      SENTINEL,
      "focus-ring",
      "text-micro",
      "rounded-inner",
      "pointer-fine:min-h-9",
      "max-sm:-ml-3",
    ];
    expect(await utilitiesOf(REPO, keep)).toEqual(keep);
  });

  it("drops prose, code, file names and refs", async () => {
    const junk = [
      "flattering",
      "gardening",
      "l.getPropertyValue(name).trim()",
      "last.rows.push(row)",
      "money.test.ts:24",
      "list-status-track.ts:111-116",
      "kit-parameters-staleness.test.ts",
      "label.svelte:16",
      "markedText(entry.purpose)",
      "origin/main",
    ];
    expect(await utilitiesOf(REPO, junk)).toEqual([]);
  });
});

describe("kit safelist file", () => {
  let css = "";
  let tokens: string[] = [];
  beforeAll(async () => {
    css = await safelistCss(REPO);
    tokens = [...css.matchAll(/@source inline\("([^"]*)"\)/g)].flatMap((m) =>
      m[1]!.split(" "),
    );
  });

  it("carries the sentinel story's utility", () => {
    expect(tokens).toContain(SENTINEL);
  });

  it("holds no call, file name or line reference", () => {
    const bad = tokens.filter(
      (t) =>
        /\w\(.*\)\./.test(t) ||
        /\(\)$/.test(t) ||
        /\.(ts|svelte|mdx|test)\b/.test(t) ||
        /:\d+(-\d+)?$/.test(t),
    );
    expect(bad).toEqual([]);
  });

  it("stays under 40 KB", () => {
    expect(Buffer.byteLength(css)).toBeLessThan(40_000);
  });
});
