import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import {
  afterEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { SortState } from "../../../engines/collection/index.js";
import { BUSY_DELAY_MS } from "../_shared/timing.js";
import Host from "./table.test.svelte";
import { lookAtRows } from "./row-use.js";
import type { TableHeadProps, TableSort } from "./index.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// The status is set a frame after it is cleared.
const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const status = (c: HTMLElement) =>
  c.querySelector('[role="status"]')!.textContent;
const table = (c: HTMLElement) => c.querySelector("table")!;
const heads = (c: HTMLElement) => [...c.querySelectorAll("thead th")];
const sortButton = (c: HTMLElement, name: string) =>
  [...c.querySelectorAll<HTMLButtonElement>('[data-slot="table-sort"]')].find(
    (b) => b.textContent?.includes(name),
  )!;

describe("Table.Root", () => {
  it("names the table, not its wrapper, and spreads rest on the root", () => {
    const { container, getByTestId } = render(Host);
    expect(table(container).getAttribute("aria-label")).toBe("Staff");
    const root = getByTestId("table");
    expect(root.dataset["slot"]).toBe("table");
    expect(root.hasAttribute("aria-label")).toBe(false);
  });

  it("keeps one status node, always mounted", () => {
    const { container } = render(Host);
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
  });

  it("stamps the density scope only when the prop is passed", () => {
    const a = render(Host);
    expect(a.getByTestId("table").hasAttribute("data-aurora-density")).toBe(
      false,
    );
    cleanup();
    const b = render(Host, { props: { density: "compact" } });
    expect(b.getByTestId("table").getAttribute("data-aurora-density")).toBe(
      "compact",
    );
    expect(
      b.container.querySelector("[data-density]"),
      "no part writes data-density",
    ).toBeNull();
  });
});

describe("the column registry", () => {
  it("hands a head's facts to the cells of its column", () => {
    const { getByTestId } = render(Host);
    const cell = getByTestId("hours-a");
    expect(cell.dataset["align"]).toBe("end");
    expect(cell.hasAttribute("data-numeric")).toBe(true);
  });

  it("lets a cell's own prop win", () => {
    const { getByTestId } = render(Host, { props: { cellAlign: "center" } });
    expect(getByTestId("hours-a").dataset["align"]).toBe("center");
  });

  it("inherits the pin into the row header", () => {
    const { getByTestId } = render(Host);
    const th = getByTestId("row-a").querySelector("th")!;
    expect(th.dataset["pin"]).toBe("start");
  });
});

describe("sorting", () => {
  it("cycles two states, keeps one aria-sort and announces the change", async () => {
    const onSortChange = vi.fn();
    const { container } = render(Host, { props: { onSortChange } });
    expect(heads(container).filter((h) => h.hasAttribute("aria-sort"))).toEqual(
      [],
    );

    await fireEvent.click(sortButton(container, "Name"));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: "name",
      direction: "asc",
    });
    const sorted = heads(container).filter((h) => h.hasAttribute("aria-sort"));
    expect(sorted).toHaveLength(1);
    expect(sorted[0]!.getAttribute("aria-sort")).toBe("ascending");
    await frame();
    expect(status(container)).toBe("Sorted by Name, ascending");

    await fireEvent.click(sortButton(container, "Name"));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: "name",
      direction: "desc",
    });

    // A first sort by Hours starts where the head says.
    await fireEvent.click(sortButton(container, "Hours"));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: "hours",
      direction: "desc",
    });
    expect(
      heads(container).filter((h) => h.hasAttribute("aria-sort")),
    ).toHaveLength(1);
    await frame();
    expect(status(container)).toBe("Sorted by Hours, descending");
    expect(onSortChange).toHaveBeenCalledTimes(3);
  });

  it("announces the same sort again: cleared, then set a frame later", async () => {
    const { container, rerender } = render(Host);
    await fireEvent.click(sortButton(container, "Name"));
    await frame();
    expect(status(container)).toBe("Sorted by Name, ascending");
    await rerender({ sort: null });
    await fireEvent.click(sortButton(container, "Name"));
    expect(status(container)).toBe("");
    await frame();
    expect(status(container)).toBe("Sorted by Name, ascending");
  });

  it("names a sort button with custom content by its label", () => {
    const { container } = render(Host, { props: { customHead: true } });
    const button = container.querySelector<HTMLButtonElement>(
      'th:first-child [data-slot="table-sort"]',
    )!;
    expect(button.getAttribute("aria-label")).toBe("Name");
    expect(sortButton(container, "Hours").hasAttribute("aria-label")).toBe(
      false,
    );
  });

  it("fires nothing when a function binding refuses the write", async () => {
    const onSortChange = vi.fn();
    const { container } = render(Host, {
      props: { onSortChange, refuse: true },
    });
    await fireEvent.click(sortButton(container, "Name"));
    expect(onSortChange).not.toHaveBeenCalled();
    expect(
      heads(container).filter((h) => h.hasAttribute("aria-sort")),
    ).toHaveLength(0);
    expect(container.querySelector('[role="status"]')!.textContent).toBe("");
  });

  it("does not fire when the caller sets the sort", async () => {
    const onSortChange = vi.fn();
    const { container, rerender } = render(Host, { props: { onSortChange } });
    await rerender({ sort: { key: "hours", direction: "asc" } });
    expect(onSortChange).not.toHaveBeenCalled();
    expect(
      heads(container)
        .find((h) => h.textContent?.includes("Hours"))!
        .getAttribute("aria-sort"),
    ).toBe("ascending");
  });

  it("aliases the collection's sort, null included", () => {
    expectTypeOf<TableSort<"a">>().toEqualTypeOf<SortState<"a">>();
    expectTypeOf<null>().toMatchTypeOf<TableSort<"a">>();
    // @ts-expect-error a head needs its label
    const head: TableHeadProps = { column: "a" };
    expect(head).toBeTruthy();
  });
});

describe("body states", () => {
  it("shows skeleton rows while loading and marks the table busy", () => {
    const { container } = render(Host, { props: { state: "loading" } });
    expect(
      container.querySelectorAll('[data-slot="table-skeleton-row"]'),
    ).toHaveLength(5);
    expect(table(container).getAttribute("aria-busy")).toBe("true");
    // Deterministic: the same widths on every load.
    const widths = () =>
      [
        ...container.querySelectorAll<HTMLElement>(
          '[data-slot="table-skeleton-bar"]',
        ),
      ].map((b) => b.style.inlineSize);
    const first = widths();
    cleanup();
    const again = render(Host, { props: { state: "loading" } });
    expect(
      [
        ...again.container.querySelectorAll<HTMLElement>(
          '[data-slot="table-skeleton-bar"]',
        ),
      ].map((b) => b.style.inlineSize),
    ).toEqual(first);
  });

  it("shows the empty row across every column", () => {
    const { container } = render(Host, { props: { state: "empty" } });
    const td = container.querySelector('[data-slot="table-empty"] td')!;
    expect(td.textContent?.trim()).toBe("Nothing here yet");
    expect(td.getAttribute("colspan")).toBe("3");
  });

  it("draws the no-value dash and says it", () => {
    const { getByTestId } = render(Host, {
      props: { rows: [{ id: "x", name: "Cy Dale", hours: null }] },
    });
    const cell = getByTestId("hours-x");
    expect(
      cell.querySelector('[data-slot="table-empty-value"]')!.textContent,
    ).toBe("–");
    expect(cell.querySelector(".sr-only")!.textContent).toBe("No value");
  });
});

describe("pending", () => {
  it("is busy at once and draws the busy line only after the delay", async () => {
    vi.useFakeTimers();
    const { container } = render(Host, { props: { pending: true } });
    await tick();
    expect(table(container).getAttribute("aria-busy")).toBe("true");
    expect(container.querySelector('[data-slot="table-busy"]')).toBeNull();
    vi.advanceTimersByTime(BUSY_DELAY_MS - 1);
    await tick();
    expect(container.querySelector('[data-slot="table-busy"]')).toBeNull();
    vi.advanceTimersByTime(1);
    await tick();
    expect(container.querySelector('[data-slot="table-busy"]')).not.toBeNull();
  });
});

describe("error", () => {
  it("without rows, the body shows the error row", () => {
    const onRetry = vi.fn();
    const { container } = render(Host, {
      props: { state: "loading", error: true, onRetry },
    });
    const row = container.querySelector('[data-slot="table-error-row"]')!;
    expect(row.textContent).toContain("The rows could not be loaded");
    expect(container.querySelector('[data-slot="table-notice"]')).toBeNull();
    const retry = [...row.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Try again",
    )!;
    retry.click();
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("focus goes on from „Try again“ into the table once the rows are back", async () => {
    const { container, rerender } = render(Host, {
      props: { error: "Offline", onRetry: () => {} },
    });
    container
      .querySelector<HTMLElement>('[data-slot="table-notice"] button')!
      .focus();
    await rerender({ error: undefined });
    await tick();
    await tick();
    expect(
      container
        .querySelector('[data-slot="table-frame"]')!
        .contains(document.activeElement),
    ).toBe(true);
  });

  it("a ready body without rows shows the error row, not the notice", async () => {
    const { container } = render(Host, {
      props: { error: "Offline", rows: [] },
    });
    await tick();
    expect(
      container.querySelector('[data-slot="table-error-row"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-slot="table-notice"]')).toBeNull();
  });

  it("with rows, they stay and the notice stands above them", () => {
    const { container } = render(Host, {
      props: { error: "The connection dropped." },
    });
    const notice = container.querySelector('[data-slot="table-notice"]')!;
    expect(notice.textContent).toContain("The connection dropped.");
    expect(notice.getAttribute("data-control-scope")).toBe("row");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(container.querySelector('[data-slot="table-error-row"]')).toBeNull();
  });

  it("offers a retry only with onRetry", () => {
    const { container } = render(Host, { props: { error: "Offline" } });
    const notice = container.querySelector('[data-slot="table-notice"]')!;
    expect(
      [...notice.querySelectorAll("button")].some(
        (b) => b.textContent?.trim() === "Try again",
      ),
    ).toBe(false);
  });
});

describe("Table.Footer", () => {
  it("names the total by its scope", () => {
    const all = render(Host, { props: { scope: "all" } });
    expect(all.container.querySelector("tfoot th")!.textContent?.trim()).toBe(
      "Total",
    );
    cleanup();
    const page = render(Host, { props: { scope: "page" } });
    expect(page.container.querySelector("tfoot th")!.textContent?.trim()).toBe(
      "Page total",
    );
  });
});

describe("row-click forwarding", () => {
  it("forwards a plain click on the row to the row's action", async () => {
    const onAction = vi.fn();
    const { getByTestId } = render(Host, { props: { onAction } });
    await fireEvent.click(getByTestId("hours-a"));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("leaves a click on an inner control alone", async () => {
    const onAction = vi.fn();
    const { getByTestId } = render(Host, { props: { onAction } });
    await fireEvent.click(getByTestId("inner-a"));
    expect(onAction).not.toHaveBeenCalled();
  });

  it.each(["radio", "radiogroup", "checkbox", "switch"])(
    "leaves a click on a control with the role %s alone",
    async (role) => {
      const onAction = vi.fn();
      const { getByTestId } = render(Host, { props: { onAction } });
      const control = document.createElement("span");
      control.setAttribute("role", role);
      getByTestId("hours-a").append(control);
      await fireEvent.click(control);
      expect(onAction).not.toHaveBeenCalled();
    },
  );

  it("leaves a click that ends a text selection alone", async () => {
    const onAction = vi.fn();
    const { getByTestId } = render(Host, { props: { onAction } });
    const cell = getByTestId("hours-a");
    const range = document.createRange();
    range.selectNodeContents(cell);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    await fireEvent.click(cell);
    expect(onAction).not.toHaveBeenCalled();
    document.getSelection()!.removeAllRanges();
  });

  it("does nothing on a disabled row, whose name is plain text", async () => {
    const onAction = vi.fn();
    const { getByTestId } = render(Host, {
      props: { onAction, disabled: true },
    });
    const row = getByTestId("row-a");
    expect(row.getAttribute("aria-disabled")).toBe("true");
    expect(row.querySelector('[data-slot="table-row-action"]')).toBeNull();
    await fireEvent.click(getByTestId("hours-a"));
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("a linked row", () => {
  const cover = (cell: HTMLElement) =>
    cell.querySelector<HTMLAnchorElement>('[data-slot="table-cell-link"]');

  it("makes every cell the row's link, and one of them a stop", () => {
    const { getByTestId, getAllByRole } = render(Host, {
      props: { href: "/staff/a", rows: [{ id: "a", name: "Ada", hours: "1:00" }] },
    });
    const links = [...getByTestId("row-a").querySelectorAll("a")];
    expect(links).toHaveLength(3);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      Array(3).fill("/staff/a"),
    );
    // To a screen reader and the Tab key there is one: the name.
    expect(getAllByRole("link").map((a) => a.textContent)).toEqual(["Ada"]);
    expect(links.filter((a) => a.tabIndex === 0)).toHaveLength(1);
  });

  it("follows a cell's link once: the row does not forward it as well", async () => {
    const { getByTestId } = render(Host, { props: { href: "/staff/a" } });
    const forwarded = vi.fn();
    getByTestId("row-a")
      .querySelector('[data-slot="table-row-action"]')!
      .addEventListener("click", forwarded);
    // Last of all, so the row's own handler sees the click as it came.
    window.addEventListener("click", (e) => e.preventDefault(), { once: true });
    await fireEvent.click(cover(getByTestId("hours-a"))!);
    expect(forwarded).not.toHaveBeenCalled();
  });

  it("leaves a cell out with opensRow={false}: no link, and no click passed on", async () => {
    const linked = render(Host, {
      props: { href: "/staff/a", opensRow: false },
    });
    const cell = linked.getByTestId("actions-a");
    expect(cover(cell)).toBeNull();
    expect(cover(linked.getByTestId("hours-a"))).not.toBeNull();
    const followed = vi.fn((e: Event) => e.preventDefault());
    linked
      .getByTestId("row-a")
      .querySelector('[data-slot="table-row-action"]')!
      .addEventListener("click", followed);
    await fireEvent.click(cell);
    expect(followed).not.toHaveBeenCalled();
    cleanup();
    const onAction = vi.fn();
    const action = render(Host, { props: { onAction, opensRow: false } });
    await fireEvent.click(action.getByTestId("actions-a"));
    expect(onAction).not.toHaveBeenCalled();
    await fireEvent.click(action.getByTestId("hours-a"));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("forwards a click on content above the link, with its modifier keys", async () => {
    const { getByTestId } = render(Host, { props: { href: "/staff/a" } });
    const link = getByTestId("row-a").querySelector("a")!;
    const seen = vi.fn((e: MouseEvent) => {
      e.preventDefault();
      return e.ctrlKey;
    });
    link.addEventListener("click", seen);
    await fireEvent.click(getByTestId("hours-a"), { ctrlKey: true });
    expect(seen).toHaveBeenCalledOnce();
    expect(seen.mock.results[0]!.value).toBe(true);
  });

  it("hands the focus a press gives a cell's link to the name", () => {
    const { getByTestId } = render(Host, { props: { href: "/staff/a" } });
    cover(getByTestId("hours-a"))!.focus();
    expect(document.activeElement).toBe(
      getByTestId("row-a").querySelector('[data-slot="table-row-action"]'),
    );
  });

  it("gives the cells' links the navigation attributes and handlers, not the identity", async () => {
    const onclick = vi.fn((e: Event) => e.preventDefault());
    const { getByTestId } = render(Host, {
      props: {
        href: "/staff/a",
        rows: [{ id: "a", name: "Ada", hours: "1:00" }],
        linkProps: {
          target: "_blank",
          rel: "noopener",
          "data-sveltekit-preload-data": "tap",
          id: "only",
          title: "Open Ada",
          "aria-label": "Ada Brook",
          class: "own",
          onclick,
        },
      },
    });
    const link = cover(getByTestId("hours-a"))!;
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
    expect(link.getAttribute("data-sveltekit-preload-data")).toBe("tap");
    for (const own of ["id", "title", "aria-label"])
      expect(link.hasAttribute(own), own).toBe(false);
    // Its own name only, not the header link's classes.
    expect(link.className).toBe("table-cell-link");
    await fireEvent.click(link);
    expect(onclick).toHaveBeenCalledOnce();
  });

  it("has no cell links without an href, or on a disabled row", async () => {
    const action = render(Host, { props: { onAction: () => {} } });
    expect(cover(action.getByTestId("hours-a"))).toBeNull();
    cleanup();
    const { getByTestId, rerender } = render(Host, {
      props: { href: "/staff/a", disabled: true },
    });
    expect(getByTestId("row-a").querySelector("a")).toBeNull();
    await rerender({ disabled: false });
    expect(cover(getByTestId("hours-a"))).not.toBeNull();
    await rerender({ href: undefined });
    expect(cover(getByTestId("hours-a"))).toBeNull();
  });
});

describe("the sticky head as pinned chrome", () => {
  it("is opaque with no blur, squares its corners and fades only while stuck", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const src = readFileSync(resolve(__dirname, "Table.svelte"), "utf8");
    const css = src.slice(src.indexOf("<style>"));
    expect(css, "no glass").not.toMatch(/backdrop-filter|blur\(/);
    expect(css).toMatch(
      /\.au-table\[data-head-stuck\]\[data-variant\] :global\(thead tr:first-child > th:is\(:first-child, :last-child\)\) \{\s*border-start-start-radius: 0;\s*border-start-end-radius: 0;/,
    );
    expect(css).toMatch(
      /\.au-table\[data-head-stuck\] :global\(thead tr:last-child > th::before\) \{\s*opacity: 1;/,
    );
    expect(css).toMatch(/:global\(thead th\) \{[^}]*background: var\(--au-table-head-ground, var\(--au-table-ground\)\)/);
  });

  it("is not stuck at rest", () => {
    const { container } = render(Host, { props: {} });
    expect(
      container.querySelector('[data-slot="table"]')!.hasAttribute("data-head-stuck"),
    ).toBe(false);
  });
});

describe("a row's look", () => {
  it("carries its tone, and none without one", () => {
    const toned = render(Host, { props: { tone: "warn" } });
    expect(toned.getByTestId("row-a").dataset["tone"]).toBe("warn");
    cleanup();
    const plain = render(Host);
    expect(plain.getByTestId("row-a").hasAttribute("data-tone")).toBe(false);
  });

  it("marks for the hover band what a press opens, or every row on request", () => {
    const marks = (props: object) => {
      const { getByTestId } = render(Host, { props });
      const row = getByTestId("row-a");
      const seen = [
        row.getAttribute("data-hover"),
        row.querySelector("th")!.hasAttribute("data-leads"),
      ];
      cleanup();
      return seen;
    };
    expect(marks({})).toEqual([null, false]);
    // A reading aid, told apart from a press: it makes no row a touch target.
    expect(marks({ rowHover: "always" })).toEqual(["always", false]);
    expect(marks({ onRowClick: () => {} })).toEqual(["", false]);
    expect(marks({ rowHover: "always", onRowClick: () => {} })).toEqual([
      "",
      false,
    ]);
    expect(marks({ href: "/staff/a" })).toEqual([null, true]);
    expect(marks({ onAction: () => {} })).toEqual([null, true]);
    expect(marks({ href: "/staff/a", disabled: true })).toEqual([null, false]);
  });
});

describe("what the rows are for", () => {
  const coarse = (matches: boolean) =>
    vi.stubGlobal("matchMedia", () => ({
      matches,
      addEventListener() {},
      removeEventListener() {},
    }));
  afterEach(() => vi.unstubAllGlobals());
  const reading = { innerControl: false };

  it("is looked at: one press anywhere counts for the whole table", async () => {
    coarse(true);
    for (const [props, use] of [
      [{ ...reading }, "read"],
      [{ ...reading, rowHover: "always" }, "read"],
      [{}, undefined],
      [{ ...reading, href: "/staff/a" }, undefined],
      [{ ...reading, onAction: () => {} }, undefined],
      [{ ...reading, onRowClick: () => {} }, undefined],
      [{ ...reading, onCellClick: () => {} }, undefined],
      [{ ...reading, moreRows: "ready" }, "read"],
      // One body still loads: its rows may bring a press.
      [{ ...reading, moreRows: "loading" }, undefined],
      [{ ...reading, rowUse: "press" }, undefined],
      // Said wrongly: a press that is there wins.
      [{ rowUse: "read" }, undefined],
    ] as const) {
      const { getByTestId } = render(Host, { props });
      await tick();
      expect(getByTestId("table").dataset["rowUse"], JSON.stringify(props)).toBe(use);
      cleanup();
    }
  });

  it("knows a control by its element or role, on the row itself too", () => {
    const use = (row: string) => {
      const table = document.createElement("table");
      table.innerHTML = `<tbody>${row}</tbody>`;
      return lookAtRows(table);
    };
    const cell = (inside: string) => use(`<tr><td>${inside}</td></tr>`);
    expect(cell("4.20")).toBe("read");
    expect(cell('<input type="hidden">')).toBe("read");
    expect(cell('<span contenteditable="false">a</span>')).toBe("read");
    expect(cell("<span contenteditable>a</span>")).toBe("press");
    expect(cell('<span role="menuitem">a</span>')).toBe("press");
    expect(use('<tr role="button"><td>a</td></tr>')).toBe("press");
    expect(use("")).toBeUndefined();
    // A second body still without rows.
    expect(use("<tr><td>a</td></tr></tbody><tbody>")).toBeUndefined();
    expect(use('<tr data-press aria-disabled="true"><td>a</td></tr>')).toBe(
      "read",
    );
  });

  it("finds a press when it is asked to look for itself again", async () => {
    coarse(true);
    const { getByTestId, rerender } = render(Host, {
      props: { ...reading, rowUse: "read" },
    });
    const use = () => getByTestId("table").dataset["rowUse"];
    await tick();
    expect(use()).toBe("read");
    await rerender({ rowUse: "auto", innerControl: true });
    await waitFor(() => expect(use()).toBeUndefined());
  });

  it("looks afresh when the pointer changes", async () => {
    let change = () => {};
    const query = {
      matches: false,
      addEventListener: (_: string, fn: () => void) => (change = fn),
      removeEventListener() {},
    };
    vi.stubGlobal("matchMedia", () => query);
    const { getByTestId } = render(Host, { props: reading });
    await tick();
    expect(getByTestId("table").dataset["rowUse"]).toBeUndefined();
    query.matches = true;
    change();
    await tick();
    expect(getByTestId("table").dataset["rowUse"]).toBe("read");
  });

  it("holds the touch height when the rows come later, so nothing moves", async () => {
    coarse(true);
    const { getByTestId, rerender } = render(Host, {
      props: { ...reading, state: "loading" },
    });
    await rerender({ state: "ready" });
    await new Promise((done) => setTimeout(done));
    expect(getByTestId("table").dataset["rowUse"]).toBeUndefined();
  });

  it("is said before the rows are known, and kept when they reload", async () => {
    coarse(true);
    const { getByTestId, rerender } = render(Host, {
      props: { ...reading, state: "loading" },
    });
    const use = () => getByTestId("table").dataset["rowUse"];
    await tick();
    expect(use()).toBeUndefined();
    await rerender({ rowUse: "read" });
    expect(use()).toBe("read");
    await rerender({ state: "ready" });
    await tick();
    expect(use()).toBe("read");
    await rerender({ state: "loading" });
    await tick();
    expect(use()).toBe("read");
  });

  it("keeps the touch height once a press was there", async () => {
    coarse(true);
    const { getByTestId, rerender } = render(Host, { props: reading });
    const use = () => getByTestId("table").dataset["rowUse"];
    await waitFor(() => expect(use()).toBe("read"));
    await rerender({ innerControl: true });
    await waitFor(() => expect(use()).toBeUndefined());
    await rerender({ innerControl: false });
    await tick();
    expect(use()).toBeUndefined();
  });

  it("is not looked at under a mouse", async () => {
    coarse(false);
    const { getByTestId } = render(Host, { props: reading });
    await tick();
    expect(getByTestId("table").hasAttribute("data-row-use")).toBe(false);
  });
});

describe("where a capped table stands", () => {
  it.each([
    [{}, "center"],
    [{ variant: "plain" }, undefined],
    [{ variant: "plain", justify: "center" }, "center"],
    [{ justify: "start" }, "start"],
  ] as const)("%o is %s", (props, at) => {
    const { getByTestId } = render(Host, { props });
    expect(getByTestId("table").dataset["justify"]).toBe(at);
  });
});

describe("a pinned name", () => {
  const name = (c: HTMLElement) => c.querySelector("tbody th")!;
  it("keeps its whole text in the markup, however it is cut", () => {
    for (const nameWrap of [
      undefined,
      "wrap",
      "nowrap",
      "truncate",
      "truncate-middle",
    ] as const) {
      const { container } = render(Host, { props: { nameWrap } });
      expect(name(container).textContent?.trim()).toBe("Ada Brook");
      expect(
        name(container).querySelector('[data-slot="table-pin-text"]') !== null,
      ).toBe(!nameWrap?.startsWith("truncate"));
      cleanup();
    }
  });
});
