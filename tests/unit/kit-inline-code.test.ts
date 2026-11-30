// @vitest-environment node
/**
 * Handbuch text never shows raw Markdown backticks, and code breaks only
 * after `/` (critique A P2 and critique B Minor 3).
 *
 * The known-gaps and provenance blocks rendered `issue.what` and `row.ruling` as plain
 * text, so every component page's chapters 07 and 13 showed "`destructive`".
 * Paths broke after a hyphen (`close-` ⏎ `button`) or before the extension
 * (`…/DecisionBand` ⏎ `.test.ts`).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { codeChildren } from "../../apps/docs/.storybook/remark-code-breaks";
import { codePieces } from "../../apps/docs/src/lib/kit/handbuch/breakable";

const src = (p: string) => readFileSync(p, "utf8");

describe("Handbuch inline code", () => {
  it("sentences that carry `code` go through InlineText", () => {
    const sites: [string, RegExp][] = [
      [
        "apps/docs/.storybook/blocks/KnownGaps.tsx",
        /<InlineText text=\{issue\.what\}/,
      ],
      [
        "apps/docs/.storybook/blocks/Provenance.tsx",
        /<InlineText text=\{row\.ruling\}/,
      ],
      [
        "apps/docs/.storybook/blocks/Provenance.tsx",
        /<InlineText text=\{c\.subject\}/,
      ],
      [
        "apps/docs/src/lib/kit/handbuch/Anatomy.svelte",
        /<InlineText text=\{part\.label\}/,
      ],
    ];
    for (const [file, re] of sites) expect(src(file), file).toMatch(re);
    expect(src("apps/docs/.storybook/blocks/KnownGaps.tsx")).not.toMatch(
      /^\s*\{issue\.what\}\s*$/m,
    );
  });

  it("a short code span never breaks, except after a slash", () => {
    expect(codePieces("loading={false}")).toEqual([
      { text: "loading={false}", nowrap: true, breakAfter: false },
    ]);
    // Never after the hyphen: "bg-destructive/" stays whole.
    expect(codePieces("bg-destructive/10").map((p) => p.text)).toEqual([
      "bg-destructive/",
      "10",
    ]);
    expect(codePieces("layout/PageHeader.svelte")[0]!.breakAfter).toBe(true);
  });

  it("a source citation breaks between the file and its line numbers", () => {
    expect(codePieces("ErstattungClaimCard.svelte:148-151")).toEqual([
      { text: "ErstattungClaimCard.svelte:", nowrap: true, breakAfter: true },
      { text: "148-151", nowrap: true, breakAfter: false },
    ]);
    // A colon that is not a citation stays inside its piece.
    expect(
      codePieces("aria-describedby:none and more").map((p) => p.text),
    ).toEqual(["aria-describedby:none", " ", "and", " ", "more"]);
  });

  it("a path breaks only after a slash, each segment kept whole", () => {
    const pieces = codePieces(
      "src/lib/components/admin/inbox/DecisionBand.test.ts",
    );
    expect(pieces.map((p) => p.text).join("")).toBe(
      "src/lib/components/admin/inbox/DecisionBand.test.ts",
    );
    expect(pieces.at(-1)).toEqual({
      text: "DecisionBand.test.ts",
      nowrap: true,
      breakAfter: false,
    });
    expect(
      pieces.slice(0, -1).every((p) => p.breakAfter && p.text.endsWith("/")),
    ).toBe(true);
  });

  it("an import line breaks at its spaces and slashes, never at a hyphen", () => {
    const line =
      'import { CloseButton } from "$lib/components/ui/close-button";';
    const pieces = codePieces(line);
    expect(pieces.map((p) => p.text).join("")).toBe(line);
    expect(pieces.find((p) => p.text.includes("close-button"))?.nowrap).toBe(
      true,
    );
  });

  it("MDX inline code gets the same pieces, text unchanged", () => {
    const kids = codeChildren("tests/unit/kit-story-coverage.test.ts");
    const text = (n: (typeof kids)[number]): string =>
      n.type === "text" ? n.value : n.children.map(text).join("");
    expect(kids.map(text).join("")).toBe(
      "tests/unit/kit-story-coverage.test.ts",
    );
    expect(
      kids.filter((k) => k.type === "element" && k.tagName === "wbr"),
    ).toHaveLength(2);
  });
});
