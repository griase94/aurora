/**
 * ListHead contract (PR B).
 *
 * What is worth pinning here is the SHAPE the component promises, not its
 * classes: the order of the bands, which slot exists at which width, and the
 * two places a slot is rendered twice. The pixel claims are the render
 * driver's and the e2e's job — jsdom has no viewport and would only be able
 * to assert that a class string is present, which is a restatement of the
 * source rather than a check on it.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import { tick } from "svelte";
import Wallet from "@lucide/svelte/icons/wallet";
import Harness from "./ListHead.test.svelte";
import {
  selection,
  threeViews,
  twoViews,
} from "./ListHead.test.fixtures.js";
import type { ToolbarAction } from "./tiers.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const action = (
  id: string,
  inlineFrom: ToolbarAction["inlineFrom"],
  count?: number,
): ToolbarAction => ({ id, label: id, icon: Wallet, inlineFrom, count });

describe("ListHead — the bands and their order", () => {
  it("renders hero, KPI, row 1, state and the list, in that order", () => {
    const { container } = render(Harness, {
      props: {
        withKpi: true,
        withLens: true,
        state: { resultCount: 3, totalCount: 7, onReset: () => {} },
      },
    });
    const order = [
      '[data-testid="list-head"]',
      '[data-testid="kpi-content"]',
      '[data-testid="toolbar-row"]',
      '[data-testid="toolbar-state"]',
      '[data-testid="list-content"]',
    ].map((sel) => container.querySelector(sel));
    expect(order.every(Boolean), "every band rendered").toBe(true);

    // The order the Kit owns — hero → KPI → toolbar → list — read off the
    // document rather than off the source. Three of the ten pages used to put
    // their toolbar between the hero and the KPI strip.
    for (let i = 1; i < order.length; i++) {
      const pos = order[i - 1]!.compareDocumentPosition(order[i]!);
      expect(
        pos & Node.DOCUMENT_POSITION_FOLLOWING,
        `band ${i} follows band ${i - 1}`,
      ).toBeTruthy();
    }
  });

  it("puts the title in the page h1 and the primary beside the bar, on a row of its own under 34rem", () => {
    const { container } = render(Harness, { props: { title: "Rechnungen" } });
    const h1 = screen.getByRole("heading", { level: 1, name: "Rechnungen" });
    const primary = screen.getByTestId("primary-content");
    // HEADER_ACTION "row": the primary is the bar's sibling in the
    // hero, so a stuck bar stays one title line; from 34rem the hero's grid
    // puts it in the bar's right column.
    const slot = primary.closest('[data-slot="list-head-primary"]')!;
    expect(slot.getAttribute("data-primary-placement")).toBe("row");
    const bar = container.querySelector('[data-slot="list-head-bar"]')!;
    expect(bar.contains(primary)).toBe(false);
    expect(slot.parentElement).toBe(bar.parentElement);
    expect(slot.className).toContain("@min-[34rem]/list:col-start-2");
    // ONE text node for the name: two spans behind a media query would put it
    // in the accessible tree twice („Rechnungen Rechnungen").
    expect(h1.textContent!.trim()).toBe("Rechnungen");
    expect(container.querySelectorAll("h1").length).toBe(1);
  });

  it("keeps a square primary on the bar's title line", () => {
    const { container } = render(Harness, {
      props: { title: "Rechnungen", primaryPlacement: "square" },
    });
    const h1 = screen.getByRole("heading", { level: 1, name: "Rechnungen" });
    const primary = screen.getByTestId("primary-content");
    const grid = h1.closest("div")!.parentElement!;
    expect(grid.contains(primary)).toBe(true);
    const bar = container.querySelector('[data-slot="list-head-bar"]')!;
    expect(bar.contains(primary)).toBe(true);
    expect(
      primary
        .closest('[data-slot="list-head-primary"]')!
        .getAttribute("data-primary-placement"),
    ).toBe("square");
  });

  it("renders no state band when nothing is filtered", () => {
    render(Harness, { props: { state: null } });
    expect(screen.queryByTestId("toolbar-state")).toBeNull();
    expect(screen.queryByTestId("toolbar-state-reset")).toBeNull();
  });

  it("renders no row 1 at all when the head has no controls", () => {
    render(Harness, { props: {} });
    expect(screen.queryByTestId("toolbar-row")).toBeNull();
  });
});

describe("ListHead — the two-carrier slots", () => {
  it("asks the filter snippet for BOTH placements, exactly once each", () => {
    render(Harness, { props: { withFilter: true } });
    const carriers = screen.getAllByTestId("filter-carrier");
    expect(carriers.map((c) => c.dataset["placement"]).sort()).toEqual([
      "bar",
      "row",
    ]);
  });

  it("asks the sort snippet for BOTH placements, exactly once each", () => {
    render(Harness, { props: { withSort: true } });
    const carriers = screen.getAllByTestId("sort-carrier");
    expect(carriers.map((c) => c.dataset["placement"]).sort()).toEqual([
      "bar",
      "row",
    ]);
  });

  it("renders no carrier at all when the page passes no filter", () => {
    render(Harness, { props: { withFilter: false } });
    expect(screen.queryAllByTestId("filter-carrier")).toHaveLength(0);
  });
});

describe("ListHead — search as a mode", () => {
  const search = {
    value: "",
    placeholder: "Suchen…",
    ariaLabel: "Ausgaben durchsuchen",
    testId: "feed-search",
    onInput: () => {},
  };

  it("offers a search TRIGGER at rest and no field of its own", () => {
    render(Harness, { props: { search } });
    expect(screen.getByTestId("list-head-search")).toBeTruthy();
    // The row-1 field is always in the DOM (it is the desktop one); the phone's
    // mode field is not, until the mode is on.
    expect(screen.getByTestId("feed-search")).toBeTruthy();
    expect(screen.queryByTestId("list-head-search-bar")).toBeNull();
  });

  it("opens the mode when the trigger is pressed", async () => {
    render(Harness, { props: { search } });
    await fireEvent.click(screen.getByTestId("list-head-search"));
    expect(screen.getByTestId("list-head-search-bar")).toBeTruthy();
    expect(screen.getByTestId("list-head-search-input")).toBeTruthy();
    expect(screen.getByTestId("list-head-search-cancel")).toBeTruthy();
  });

  it("focuses the field synchronously, inside the click (iOS keyboard)", async () => {
    render(Harness, { props: { search } });
    await fireEvent.click(screen.getByTestId("list-head-search"));
    // A focus deferred to a microtask or an $effect is one task too late for
    // Safari to attribute it to the gesture, and the field opens dead.
    expect(document.activeElement).toBe(
      screen.getByTestId("list-head-search-input"),
    );
  });

  it("is already open when the page arrives on a live term", () => {
    render(Harness, { props: { search: { ...search, value: "hub" } } });
    expect(screen.getByTestId("list-head-search-bar")).toBeTruthy();
    expect(
      (screen.getByTestId("list-head-search-input") as HTMLInputElement).value,
    ).toBe("hub");
  });

  it("clears the term when the mode is cancelled", async () => {
    const onInput = vi.fn();
    render(Harness, {
      props: { search: { ...search, value: "hub", onInput } },
    });
    await fireEvent.click(screen.getByTestId("list-head-search-cancel"));
    expect(onInput).toHaveBeenCalledWith("");
  });

  it("clears the term on Escape too", async () => {
    const onInput = vi.fn();
    render(Harness, {
      props: { search: { ...search, value: "hub", onInput } },
    });
    await fireEvent.keyDown(screen.getByTestId("list-head-search-input"), {
      key: "Escape",
    });
    expect(onInput).toHaveBeenCalledWith("");
  });

  it("suppresses the browser's own clear cross and carries its own", () => {
    render(Harness, { props: { search: { ...search, value: "hub" } } });
    const input = screen.getByTestId("list-head-search-input");
    // WebKit's cross is 13px, under the touch floor, and does not fire `input`
    // on every engine — so it goes and a 44px button of ours takes its place.
    expect(input.className).toContain("search-bare");
    expect(screen.getByTestId("list-head-search-clear")).toBeTruthy();
  });
});

describe("ListHead — the action budget", () => {
  it("renders every action inline AND in the menu, each once", () => {
    render(Harness, {
      props: {
        actions: [action("werkstatt-entry", "lg"), action("csv", "xl")],
      },
    });
    // Inline lives in row 1, the twin in the ⋯ surface; which of the two is
    // visible is a class, and `tiers.test.ts` pins the class.
    expect(screen.getByTestId("werkstatt-entry")).toBeTruthy();
    expect(screen.getByTestId("csv")).toBeTruthy();
    expect(screen.getByTestId("toolbar-overflow")).toBeTruthy();
    expect(screen.getByTestId("list-head-overflow")).toBeTruthy();
  });

  it("renders no ⋯ trigger when the page has no secondary actions", () => {
    render(Harness, { props: { actions: [] } });
    expect(screen.queryByTestId("toolbar-overflow")).toBeNull();
    expect(screen.queryByTestId("list-head-overflow")).toBeNull();
  });

  it("puts the pool size on BOTH triggers as data-count", () => {
    render(Harness, {
      props: { actions: [action("werkstatt-entry", "lg", 2)] },
    });
    expect(screen.getByTestId("toolbar-overflow").dataset["count"]).toBe("2");
    expect(screen.getByTestId("list-head-overflow").dataset["count"]).toBe("2");
  });

  it("raises the desktop dot only for a counted action, never for a bare one", () => {
    render(Harness, { props: { actions: [action("csv", "xl")] } });
    expect(screen.queryByTestId("toolbar-overflow-dot")).toBeNull();
    cleanup();
    render(Harness, { props: { actions: [action("csv", "xl", 3)] } });
    expect(screen.getByTestId("toolbar-overflow-dot")).toBeTruthy();
  });
});

describe("ListHead — the view switch", () => {
  it("renders the desktop segment and ONE phone toggle, pointing at the other view", () => {
    render(Harness, { props: { view: twoViews("list") } });
    // The desktop segment names both destinations…
    expect(screen.getAllByTestId("toolbar-view-list").length).toBe(1);
    // …and the phone toggle is a SECOND node under the target's name. Two
    // anatomies, one name, never both visible — the pair every locator for
    // this control has to say `:visible` about.
    expect(screen.getAllByTestId("toolbar-view-matrix").length).toBe(2);
    expect(
      screen.getByRole("button", { name: "Zur Beitrags-Matrix wechseln" }),
    ).toBeTruthy();
  });

  it("points the toggle the other way once the matrix is the current view", () => {
    render(Harness, { props: { view: twoViews("matrix") } });
    expect(screen.getAllByTestId("toolbar-view-list").length).toBe(2);
    expect(screen.getAllByTestId("toolbar-view-matrix").length).toBe(1);
    expect(
      screen.getByRole("button", { name: "Zur Liste wechseln" }),
    ).toBeTruthy();
  });

  it("drops the phone toggle when there is no single other view to point at", () => {
    // Three options and one square: the square would have to pick a winner
    // among the two it is not showing. The segment renders at every width
    // instead, so nothing carries a name twice.
    render(Harness, { props: { view: threeViews() } });
    for (const id of ["list", "matrix", "karte"])
      expect(screen.getAllByTestId(`toolbar-view-${id}`).length).toBe(1);
  });

  it("asks the caller, not the URL, to change the view", async () => {
    const onChange = vi.fn();
    render(Harness, { props: { view: { ...twoViews("list"), onChange } } });
    await fireEvent.click(
      screen.getByRole("button", { name: "Zur Beitrags-Matrix wechseln" }),
    );
    expect(onChange).toHaveBeenCalledWith("matrix");
  });

  it("draws the view's glyph in every segment, and names the segment by its label", () => {
    const { container } = render(Harness, {
      props: { view: twoViews("list") },
    });
    for (const [id, name] of [
      ["toolbar-view-list", "Liste"],
      ["toolbar-view-matrix", "Matrix"],
    ]) {
      const segment = container.querySelector(
        `[role="radio"][data-testid="${id}"]`,
      )!;
      expect(segment.querySelectorAll("svg"), id).toHaveLength(1);
      expect(segment.getAttribute("aria-label")).toBe(name);
    }
  });

  it("opens row 1 with the view switch, ahead of the search", () => {
    const { container } = render(Harness, {
      props: {
        view: twoViews("list"),
        search: {
          value: "",
          placeholder: "Suchen…",
          ariaLabel: "Suchen",
          testId: "member-search",
          onInput: () => {},
        },
      },
    });
    const row = container.querySelector('[data-testid="toolbar-row"]')!;
    const seg = row.querySelector('[data-testid="toolbar-view-list"]')!;
    const field = row.querySelector('[data-testid="member-search"]')!;
    expect(
      seg.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING,
      "the view switch comes before the search",
    ).toBeTruthy();
  });
});

describe("ListHead — what is pinned over it", () => {
  const scope = () => screen.getByTestId("list-head-scope").className;

  it("keeps the app shell's bar free when it scrolls with the page", () => {
    render(Harness, { props: {} });
    expect(scope()).toContain("--au-app-shell-inset-top");
  });

  it.each(["auto", "scroll", "hidden"])(
    "keeps nothing free in a box of its own (overflow: %s)",
    async (overflow) => {
      const box = document.createElement("div");
      box.style.overflowY = overflow;
      document.body.append(box);
      render(Harness, { target: box, props: {} });
      await tick();
      expect(scope()).toContain("[--list-head-top:0px]");
      expect(scope()).not.toContain("--au-app-shell-inset-top");
      box.remove();
    },
  );

  it("asks again on resize: a pane that scrolls from a wider window on only", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    render(Harness, { target: box, props: {} });
    await tick();
    expect(scope()).toContain("--au-app-shell-inset-top");
    box.style.overflowY = "auto";
    window.dispatchEvent(new Event("resize"));
    await tick();
    expect(scope()).toContain("[--list-head-top:0px]");
    box.style.overflowY = "";
    window.dispatchEvent(new Event("resize"));
    await tick();
    expect(scope()).toContain("--au-app-shell-inset-top");
    box.remove();
  });
});

describe("ListHead — the selection mode", () => {
  it("renders no bar at all while the mode is off", () => {
    render(Harness, { props: { selection: null } });
    expect(screen.queryByTestId("selection-bar")).toBeNull();
    expect(screen.queryByTestId("bar-commit")).toBeNull();
    expect(screen.queryByTestId("selection-exit")).toBeNull();
  });

  it("docks the bar it is given, once, with the whole selection", () => {
    render(Harness, { props: { selection: selection() } });
    expect(screen.getAllByTestId("selection-bar").length).toBe(1);
    expect(screen.getAllByTestId("bar-commit").length).toBe(1);
    expect(screen.getByTestId("bar-count").textContent).toMatch(/3 ausgewählt/);
  });

  it("names the phone head and the desktop head differently", () => {
    render(Harness, { props: { selection: selection() } });
    for (const id of ["selection-exit", "selection-count", "selection-all-open"])
      expect(screen.getAllByTestId(id).length, id).toBe(1);
    for (const id of ["bar-cancel", "bar-count", "bar-all-open"])
      expect(screen.getAllByTestId(id).length, id).toBe(1);
  });

  it("hands the phone exit's focus to the head's first tool", async () => {
    const search = {
      value: "",
      placeholder: "Mitglieder suchen",
      testId: "member-search",
      onInput: () => {},
    };
    const { rerender } = render(Harness, {
      props: { search, selection: selection() },
    });
    screen.getByTestId("selection-exit").focus();
    await rerender({ selection: null });
    await tick();
    await tick();
    expect(document.activeElement).toBe(screen.getByTestId("list-head-search"));
  });

  it("keeps the lens row while the mode runs — it is the scope of `Alle offenen`", () => {
    const { container } = render(Harness, {
      props: { withLens: true, selection: selection() },
    });
    expect(container.querySelector('[data-testid="toolbar-row"]')).toBeTruthy();
    expect(screen.getByTestId("lens-content")).toBeTruthy();
  });
});

describe("ListHead: a control beside the search takes the row's height", () => {
  it("puts a lens that shares the row in a row scope, one on its own line not", () => {
    const row = render(Harness, { props: { withLens: true } });
    expect(
      screen.getByTestId("lens-content").closest("[data-control-scope=row]"),
    ).toBeTruthy();
    row.unmount();
    render(Harness, { props: { withLens: true, lensFrom: "own" } });
    expect(
      screen.getByTestId("lens-content").closest("[data-control-scope=row]"),
    ).toBeNull();
  });
});

describe("ListHead — the title is optional", () => {
  it("renders the page's h1 when it has a title", () => {
    const { container } = render(Harness, { props: { title: "Ausgaben" } });
    const h1s = container.querySelectorAll("h1");
    expect(h1s.length).toBe(1);
    expect(h1s[0]?.textContent?.trim()).toBe("Ausgaben");
  });

  it("renders no h1 at all without a title, in every mode", () => {
    const { container, unmount } = render(Harness, {
      props: { withTitle: false },
    });
    expect(container.querySelectorAll("h1").length).toBe(0);
    expect(screen.getByTestId("meta-content")).toBeTruthy();
    expect(screen.getByTestId("primary-content")).toBeTruthy();
    unmount();
    const sel = render(Harness, {
      props: { withTitle: false, selection: selection() },
    });
    expect(sel.container.querySelectorAll("h1").length).toBe(0);
    sel.unmount();
    const searching = render(Harness, {
      props: {
        withTitle: false,
        search: { value: "hub", placeholder: "Suchen", ariaLabel: "Suchen", testId: "s", onInput: () => {} },
      },
    });
    expect(screen.getByTestId("list-head-search-bar")).toBeTruthy();
    expect(searching.container.querySelectorAll("h1").length).toBe(0);
  });

  it("names the ⋯ menu with the short untitled message, not the sentence", () => {
    render(Harness, {
      props: { withTitle: false, actions: [action("csv", "never")] },
    });
    expect(
      screen.getByTestId("list-head-overflow").getAttribute("aria-label"),
    ).toBe("Weitere Aktionen");
  });

  it("gives the phone no 44px title line when nothing else sits on it", () => {
    const PHONE_LINE = "@max-[34rem]/list:min-h-11";
    const line = (c: HTMLElement) =>
      c.querySelector('[data-slot="list-head-title-line"]');
    const bare = render(Harness, {
      props: { withTitle: false, withPrimary: false },
    });
    expect(line(bare.container)?.className).not.toContain(PHONE_LINE);
    expect(
      bare.container.querySelector('[data-slot="list-head-tools"]')?.className,
    ).not.toContain(PHONE_LINE);
    bare.unmount();
    const titled = render(Harness, { props: { withPrimary: false } });
    expect(line(titled.container)?.className).toContain(PHONE_LINE);
    expect(
      titled.container.querySelector('[data-slot="list-head-tools"]')?.className,
    ).toContain(PHONE_LINE);
    titled.unmount();
    const withPrimary = render(Harness, {
      props: { withTitle: false, primaryPlacement: "square" },
    });
    expect(
      withPrimary.container.querySelector('[data-slot="list-head-tools"]')
        ?.className,
    ).toContain(PHONE_LINE);
  });
});
