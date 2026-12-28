/** QueryRow hands the saved views' line on to ViewTabs. */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ListQueryDef } from "../../../engines/query/index.js";
import { createListQuery } from "./index.js";
import QueryRow from "./QueryRow.svelte";

afterEach(cleanup);

const def: ListQueryDef = {
  key: "test-orders",
  mode: "server",
  search: { fields: [{ key: "name", label: "Name", kind: "text" }] },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      options: [
        { value: "open", label: "Open" },
        { value: "paid", label: "Paid" },
      ],
    },
  ],
  primary: ["status"],
  sort: [{ key: "name", label: "Name" }],
  views: [{ id: "open", label: "Open orders", params: "status=open" }],
  pageSize: 50,
  noun: { one: "order", many: "orders" },
};

describe("QueryRow", () => {
  it("draws the active view's line in the brand colour, or the selection's on request", () => {
    const line = (props: { viewIndicator?: "selection" }) => {
      const query = createListQuery<unknown>(
        def,
        new URL("https://x.test/orders?status=open"),
        { rows: [], total: 2000, totalAll: 2000, page: 1, hasMore: true },
        { navigate: () => {} },
      );
      const { container } = render(QueryRow, { props: { query, ...props } });
      const tabs = container.querySelector('[data-slot="view-tabs"]')!.innerHTML;
      query.destroy();
      cleanup();
      return [tabs.includes("bg-primary"), tabs.includes("bg-selection")];
    };
    expect(line({})).toEqual([true, false]);
    expect(line({ viewIndicator: "selection" })).toEqual([false, true]);
  });

  it("opens its filters where `sheetPresentation` says", async () => {
    for (const [sheetPresentation, place] of [
      [undefined, "centered"],
      ["docked", "docked"],
    ] as const) {
      const query = createListQuery<unknown>(
        def,
        new URL("https://x.test/orders"),
        { rows: [], total: 2000, totalAll: 2000, page: 1, hasMore: true },
        { navigate: () => {} },
      );
      const sheet = { isOpen: () => true, open: vi.fn(), close: vi.fn() };
      render(QueryRow, { props: { query, sheet, sheetPresentation } });
      const dialog = await vi.waitFor(() => document.querySelector<HTMLElement>('[data-testid="list-query-sheet"]')!);
      expect(dialog.dataset["presentation"]).toBe(place);
      query.destroy();
      cleanup();
    }
  });
});
