/**
 * ListHead with the `query` prop: the query row takes row 1 and the
 * state band, the phone's SearchMode becomes the query's field, and the
 * deprecated `search` and `state` props give way. Pixel claims (the row at
 * 1440, the sheet at 390) belong to the Handbuch captures and the e2e.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeEach, beforeAll, afterAll } from "vitest";
import Harness from "./ListHead.query.test.svelte";
import {
  KIT_MEMBERS_DEF,
  memberGet,
  kitVerein,
} from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import { createDemoQuery } from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/demo.js";
import type { ListQueryController } from "../list-query/controller.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

function demo(search = "") {
  const d = createDemoQuery(KIT_MEMBERS_DEF, kitVerein().verein.members, {
    get: memberGet,
    ctx: { scopeYear: 2026, today: "2026-10-28" },
    search,
  });
  return {
    ...d,
    controller: d.query as unknown as ListQueryController<unknown>,
  };
}

const legacySearch = {
  value: "",
  placeholder: "Suchen",
  "aria-label": "Suchen",
  testId: "legacy-search",
  onValueChange: () => {},
};

describe("ListHead query — row 1 and the state band", () => {
  it("renders the query row in row 1 and the ResultLine, not the old field or band", () => {
    const d = demo("?beitrag=offen");
    render(Harness, {
      props: {
        controller: d.controller,
        search: legacySearch,
        state: { resultCount: 3, totalCount: 7, onReset: () => {} },
      },
    });
    const row = screen.getByTestId("toolbar-row");
    expect(row.querySelector('[data-testid="list-query-row"]')).not.toBeNull();
    expect(screen.queryByTestId("legacy-search")).toBeNull();
    expect(screen.queryByTestId("toolbar-state")).toBeNull();
    expect(screen.getByTestId("list-query-result")).toBeTruthy();
    d.destroy();
  });

  it("asks the sort snippet for each placement once: the row from md, the bar on a phone", () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller, withSort: true } });
    const placements = screen
      .getAllByTestId("sort-carrier")
      .map((n) => n.dataset.placement)
      .sort();
    expect(placements).toEqual(["bar", "row"]);
    d.destroy();
  });
});

describe("ListHead query — the phone's search mode", () => {
  // The SearchMode mounts on a phone only (`(width < 48rem)`); happy-dom's
  // window is a desk, so this block answers the query as a phone would.
  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (media: string) =>
        ({
          matches: media.includes("48rem"),
          media,
          onchange: null,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it("names the trigger after the list and opens the query's own field", async () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller } });
    const trigger = screen.getByTestId("list-head-search");
    expect(trigger.getAttribute("aria-label")).toBe("Mitglieder durchsuchen");
    await fireEvent.click(trigger);
    const bar = screen.getByTestId("list-head-search-bar");
    const input = bar.querySelector<HTMLInputElement>(
      '[data-testid="list-head-search-input"]',
    );
    expect(input?.getAttribute("role")).toBe("combobox");
    expect(document.activeElement).toBe(input);
    d.destroy();
  });

  it("is already open when the page arrives on a live term", () => {
    const d = demo("?q=anna");
    render(Harness, { props: { controller: d.controller } });
    const input = screen.getByTestId<HTMLInputElement>(
      "list-head-search-input",
    );
    expect(input.value).toBe("anna");
    d.destroy();
  });

  it("clears the term when the mode is cancelled", async () => {
    const d = demo("?q=anna");
    render(Harness, { props: { controller: d.controller } });
    await fireEvent.click(screen.getByTestId("list-head-search-cancel"));
    expect(d.query.get().draft).toBe("");
    expect(screen.queryByTestId("list-head-search-bar")).toBeNull();
    d.destroy();
  });

  it("hands focus back to the title bar's search button when the mode closes", async () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller } });
    await fireEvent.click(screen.getByTestId("list-head-search"));
    await fireEvent.click(screen.getByTestId("list-head-search-cancel"));
    expect(document.activeElement).toBe(screen.getByTestId("list-head-search"));
    d.destroy();
  });

  it("leaves the mode on Escape in an empty field", async () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller } });
    await fireEvent.click(screen.getByTestId("list-head-search"));
    await fireEvent.keyDown(screen.getByTestId("list-head-search-input"), {
      key: "Escape",
    });
    expect(screen.queryByTestId("list-head-search-bar")).toBeNull();
    d.destroy();
  });
});

describe("ListHead query — selection and the rail", () => {
  const selection = {
    count: 100,
    allOpenLabel: "Alle offenen (2026)",
    allOpenChecked: false,
    onToggleAllOpen: () => {},
    commitLabel: "100 als bezahlt markieren",
    onCommit: () => {},
    onExit: () => {},
    gateText: "Wähle Mitglieder aus.",
  };

  it("a quiet list opened filtered shows its filter in the quick row and its count", () => {
    const d = createDemoQuery(
      { ...KIT_MEMBERS_DEF, views: undefined },
      kitVerein().verein.members.slice(0, 7),
      { get: memberGet, ctx: { scopeYear: 2026, today: "2026-10-28" }, search: "?beitrag=bezahlt" },
    );
    render(Harness, { props: { controller: d.query as unknown as ListQueryController<unknown> } });
    expect(d.query.get().tier).toBe("search");
    // The quick row is the filter's own control (its „Alle“ undoes it), so
    // the line names the count with no second reset, counted
    // against the collection like every narrowing („3 von 7“).
    const quick = screen.getByTestId("list-query-quick-beitrag");
    expect(quick.querySelector('[aria-checked="true"]')?.textContent).toMatch(/Bezahlt/);
    expect(screen.queryByTestId("list-query-reset")).toBeNull();
    const line = screen.getByTestId("list-query-result").textContent ?? "";
    expect(line).toMatch(/\d+ von 7/);
    d.destroy();
  });

  it("a quiet list still gets its SelectionBar (count, commit, the way out)", () => {
    const d = createDemoQuery(
      { ...KIT_MEMBERS_DEF, views: undefined },
      kitVerein().verein.members.slice(0, 5),
      { get: memberGet, ctx: { scopeYear: 2026, today: "2026-10-28" } },
    );
    render(Harness, {
      props: { controller: d.query as unknown as ListQueryController<unknown>, selection },
    });
    expect(d.query.get().tier).toBe("quiet");
    expect(screen.queryByTestId("list-query-row")).toBeNull();
    expect(screen.getAllByTestId("selection-bar")).toHaveLength(1);
    d.destroy();
  });

  it("keeps the SelectionBar usable while the row waits for a load", () => {
    const d = demo("?beitrag=offen");
    render(Harness, { props: { controller: d.controller, selection, disabled: true } });
    const bar = screen.getByTestId("selection-bar");
    expect(bar.closest("[inert]")).toBeNull();
    expect(screen.getByTestId("list-query-row").closest("[inert]")).not.toBeNull();
    d.destroy();
  });

  it("below md a selection hides the quick rows, so the foot is not reached before them", () => {
    const d = demo("?beitrag=offen");
    render(Harness, { props: { controller: d.controller, selection } });
    const quick = screen.getByTestId("list-query-quick-beitrag");
    expect(quick.closest(".max-md\\:hidden")).not.toBeNull();
    // Nothing focusable that a phone shows stands after the foot in the head.
    const bar = screen.getByTestId("selection-bar");
    const row = bar.closest('[data-slot="query-row"]')!;
    const after = [...row.querySelectorAll<HTMLElement>("button, a[href], input")].filter(
      (el) =>
        bar.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING &&
        !bar.contains(el) &&
        !el.closest(".max-md\\:hidden, .md\\:hidden, [role=dialog]"),
    );
    expect(after.map((el) => el.dataset.testid ?? el.textContent)).toEqual([]);
    d.destroy();
  });

  it("the header box is mixed while only some are selected", () => {
    const d = demo("?beitrag=offen");
    render(Harness, { props: { controller: d.controller, selection } });
    const box = screen.getByTestId<HTMLInputElement>("selection-all-open");
    expect(box.indeterminate).toBe(true);
    d.destroy();
  });

  it("on a query list one box owns „all“: „Alle 1.482 Treffer“, mixed for some, a press takes every match", () => {
    const d = demo();
    const onSelectAll = vi.fn();
    render(Harness, {
      props: {
        controller: d.controller,
        selection,
        selectAll: {
          selected: 100,
          shown: 100,
          total: 1482,
          allMatching: false,
          onSelectAll,
          onClear: () => {},
          noun: { one: "Mitglied", many: "Mitglieder" },
        },
      },
    });
    // No second control with the same result.
    expect(screen.queryByTestId("list-query-select-all-matching")).toBeNull();
    for (const id of ["selection-all-open", "bar-all-open"]) {
      const box = screen.getByTestId<HTMLInputElement>(id);
      expect(box.closest("label")?.textContent).toContain("Alle 1.482 Treffer");
      expect(box.indeterminate).toBe(true);
    }
    screen.getByTestId<HTMLInputElement>("bar-all-open").click();
    expect(onSelectAll).toHaveBeenCalledOnce();
    d.destroy();
  });

  it("with every match selected the box is checked, a press clears, and the scope is announced", () => {
    const d = demo("?beitrag=offen");
    const onClear = vi.fn();
    render(Harness, {
      props: {
        controller: d.controller,
        selection: { ...selection, count: 1482 },
        selectAll: {
          selected: 1482,
          shown: 100,
          total: 1482,
          allMatching: true,
          onSelectAll: () => {},
          onClear,
          noun: { one: "Mitglied", many: "Mitglieder" },
        },
      },
    });
    const box = screen.getByTestId<HTMLInputElement>("bar-all-open");
    expect(box.checked).toBe(true);
    expect(box.indeterminate).toBe(false);
    const status = document.querySelector('[data-slot="select-all-matching"]')!;
    expect(status.textContent).toContain("Alle Treffer (Beitrag 2026: Offen) sind ausgewählt.");
    box.click();
    expect(onClear).toHaveBeenCalledOnce();
    d.destroy();
  });

  it("five of five on screen and ticked is „all“: the box is checked, not mixed", () => {
    const d = demo("?beitrag=offen");
    const onClear = vi.fn();
    render(Harness, {
      props: {
        controller: d.controller,
        selection: { ...selection, count: 5 },
        selectAll: {
          selected: 5,
          shown: 5,
          total: 5,
          allMatching: false,
          onSelectAll: () => {},
          onClear,
          noun: { one: "Mitglied", many: "Mitglieder" },
        },
      },
    });
    for (const id of ["selection-all-open", "bar-all-open"]) {
      const box = screen.getByTestId<HTMLInputElement>(id);
      expect(box.checked).toBe(true);
      expect(box.indeterminate).toBe(false);
    }
    screen.getByTestId<HTMLInputElement>("bar-all-open").click();
    expect(onClear).toHaveBeenCalledOnce();
    d.destroy();
  });

  it("at zero matches the box offers nothing: „Alle 0 Treffer“ is disabled", () => {
    const d = demo("?beitrag=offen");
    render(Harness, {
      props: {
        controller: d.controller,
        selection: { ...selection, count: 0 },
        selectAll: {
          selected: 0,
          shown: 0,
          total: 0,
          allMatching: false,
          onSelectAll: () => {},
          onClear: () => {},
          noun: { one: "Mitglied", many: "Mitglieder" },
        },
      },
    });
    for (const id of ["selection-all-open", "bar-all-open"])
      expect(screen.getByTestId<HTMLInputElement>(id).disabled).toBe(true);
    d.destroy();
  });

  it("shows the selected rows' sum beside the count", () => {
    const d = demo("?beitrag=offen");
    render(Harness, { props: { controller: d.controller, selection: { ...selection, count: 8, sumCents: 55_200 } } });
    expect(screen.getByTestId("bar-count").textContent).toMatch(/8 ausgewählt.*552,00\s€/s);
    expect(screen.getByTestId("selection-count").textContent).toMatch(/8 ausgewählt.*552,00\s€/s);
    d.destroy();
  });

  it("writes that sum in the app's own currency, not a fixed euro", () => {
    setAuroraFallback({ ...deFallback, locale: "en-US", currency: "USD" });
    const d = demo("?beitrag=offen");
    render(Harness, { props: { controller: d.controller, selection: { ...selection, count: 8, sumCents: 55_200 } } });
    // The head's own count: the stand-in bar formats for itself.
    const text = screen.getByTestId("selection-count").textContent;
    setAuroraFallback(deFallback);
    expect(text).toContain("$552.00");
    expect(text).not.toContain("€");
    d.destroy();
  });

  it("docks the FacetRail when the query asks for the rail", () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller, rail: true } });
    expect(screen.getByTestId("list-query-rail")).toBeTruthy();
    d.destroy();
  });

  it("renders no FacetRail without it", () => {
    const d = demo();
    render(Harness, { props: { controller: d.controller } });
    expect(screen.queryByTestId("list-query-rail")).toBeNull();
    d.destroy();
  });
});

describe("ListHead query — a desk", () => {
  it("never builds the phone's search field, even on a live term", () => {
    // happy-dom's window is 1024 wide: `(width < 48rem)` does not match.
    const d = demo("?q=anna");
    render(Harness, { props: { controller: d.controller } });
    expect(screen.queryByTestId("list-head-search-bar")).toBeNull();
    expect(screen.queryByTestId("list-head-search-input")).toBeNull();
    d.destroy();
  });
});
