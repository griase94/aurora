/**
 * The list measure: which box of each list part carries it. The widths are
 * measured in a browser (apps/docs/tests/kit/lists-chrome-geometry.spec.ts).
 */
import { createRawSnippet } from "svelte";
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import EntityList from "../entity-row/EntityList.svelte";
import ListHeadHarness from "../list-toolbar/ListHead.test.svelte";
import StripHarness from "../stat-card/StatCardStripCompact.test.svelte";

afterEach(cleanup);

const rows = createRawSnippet(() => ({
  render: () => '<div role="listitem">Row</div>',
}));
const measured = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>("[data-list-measure]"),
];

describe("the list measure", () => {
  it.each([
    ["ledger", { variant: "ledger" as const }],
    ["cards", { variant: "cards" as const }],
    ["loading", { loading: true }],
  ])("EntityList carries it on its root: %s", (_name, props) => {
    const { container } = render(EntityList, {
      props: { label: "List", children: rows, ...props },
    });
    const boxes = measured(container);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.dataset["slot"]).toBe("entity-list");
  });

  it.each(["card", "compact"] as const)(
    "StatCardStrip carries it on its outer box, where a caller's class lands: %s",
    (density) => {
      const { container } = render(StripHarness, { props: { density } });
      const boxes = measured(container);
      expect(boxes).toHaveLength(1);
      const strip = container.querySelector('[data-slot="stat-card-strip"]')!;
      expect(boxes[0]).toBe(
        density === "compact" ? strip : strip.parentElement,
      );
    },
  );

  it("ListHead carries it on its scope, and a docked rail is the scope's child", () => {
    const { container } = render(ListHeadHarness, { props: { rail: true } });
    const [scope] = measured(container);
    expect(scope!.dataset["testid"]).toBe("list-head-scope");
    expect(scope!.dataset["listMeasure"]).toBe("head");
    expect(scope!.querySelector(":scope > [data-list-rail]")).not.toBeNull();
  });
});
