/** What the type refuses: a vertical line has no inset and no label. */
import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import type { SeparatorProps } from "./index.js";

const label = createRawSnippet(() => ({ render: () => "<span>or</span>" }));

describe("Separator types", () => {
  it("a horizontal line takes an inset and a label", () => {
    const ok: SeparatorProps[] = [{ inset: "both" }, { orientation: "horizontal", children: label }];
    expect(ok).toHaveLength(2);
  });

  it("a vertical line takes neither", () => {
    // @ts-expect-error inset is for a horizontal line
    const inset: SeparatorProps = { orientation: "vertical", inset: "start" };
    // @ts-expect-error a label is for a horizontal line
    const labelled: SeparatorProps = { orientation: "vertical", children: label };
    expect([inset, labelled]).toHaveLength(2);
  });
});
