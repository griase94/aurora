/**
 * SearchField: the scope hint, query understanding and the Esc ladder.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import SearchField from "./SearchField.svelte";
import { KIT_INBOX_DEF, KIT_MEMBERS_DEF } from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const ctx = { scopeYear: 2026, today: "2026-10-28" };

describe("SearchField — the field", () => {
  it("is a search landmark whose placeholder names only the searched fields", () => {
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "", onValueChange: () => {} } });
    expect(screen.getByRole("search")).toBeTruthy();
    const input = screen.getByTestId<HTMLInputElement>("list-query-search");
    expect(input.placeholder).toBe("Name, E-Mail, Telefon"); // every field named: no „…“
    expect(input.getAttribute("role")).toBe("combobox");
  });

  it("keeps a list's own testid", () => {
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "", onValueChange: () => {}, inputTestId: "member-search" } });
    expect(screen.getByTestId("member-search")).toBeTruthy();
  });

  it("offers no suggestions for plain text (no dropdown noise)", async () => {
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "anna", onValueChange: () => {}, ctx } });
    const input = screen.getByTestId("list-query-search");
    await fireEvent.focus(input);
    expect(screen.getByTestId("list-query-suggestions").hidden).toBe(true);
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("SearchField — query understanding", () => {
  it("offers an amount as a filter and accepts it with ArrowDown, Enter", async () => {
    const onAccept = vi.fn();
    render(SearchField, { props: { def: KIT_INBOX_DEF, value: "12,50", onValueChange: () => {}, onAccept, ctx } });
    const input = screen.getByTestId("list-query-search");
    await fireEvent.focus(input);
    const list = screen.getByTestId("list-query-suggestions");
    expect(list.hidden).toBe(false);
    expect(list.textContent).toContain("12,50");
    await fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onAccept).toHaveBeenCalledOnce();
    expect(onAccept.mock.calls[0]![0].kind).toBe("facet");
  });

  it("submits plain Enter as the search", async () => {
    const onSubmit = vi.fn();
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "anna", onValueChange: () => {}, onSubmit } });
    await fireEvent.keyDown(screen.getByTestId("list-query-search"), { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});

describe("SearchField — namesakes and the plain path", () => {
  const def = KIT_INBOX_DEF;
  const options = {
    mitglied: [
      { value: "m1", label: "Anna Mueller", detail: "seit 2019 · anna.mueller@example.net" },
      { value: "m2", label: "Anna Mueller", detail: "seit 2004 · keine E-Mail" },
    ],
  };

  it("tells two people with one name apart by their detail line", async () => {
    render(SearchField, {
      props: { def, value: "Mueller", onValueChange: () => {}, suggestOptions: { options }, ctx },
    });
    await fireEvent.focus(screen.getByTestId("list-query-search"));
    const details = screen.getAllByTestId("list-query-suggestion-detail").map((d) => d.textContent);
    expect(details).toEqual(["seit 2019 · anna.mueller@example.net", "seit 2004 · keine E-Mail"]);
    // The detail is part of the option's name, so a screen reader hears it too.
    expect(screen.getByTestId("list-query-suggestion-0").textContent).toContain("anna.mueller@example.net");
    // One line whose end truncates: the year leads whole, a long e-mail trails.
    expect(screen.getAllByTestId("list-query-suggestion-detail")[0]!.className).toContain("truncate");
  });

  it("ends an open list in the plain-search row with the live count; the arrows reach it and Enter on it submits", async () => {
    const onSubmit = vi.fn();
    const onAccept = vi.fn();
    render(SearchField, {
      props: { def, value: "Mueller", onValueChange: () => {}, onSubmit, onAccept, suggestOptions: { options }, ctx, matches: 61 },
    });
    const input = screen.getByTestId("list-query-search");
    await fireEvent.focus(input);
    const all = screen.getByTestId("list-query-suggestion-all");
    expect(all.getAttribute("role")).toBe("option");
    expect(all.textContent).toContain("61 Treffer");
    expect(all.textContent).toContain("für „Mueller“");
    // Two suggestions, then the row: ArrowDown three times lands on it.
    for (let i = 0; i < 3; i++) await fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(all.id);
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onAccept).not.toHaveBeenCalled();
    expect(screen.getByTestId("list-query-suggestions").hidden).toBe(true);
  });

  it("says it is still searching while a server list answers", async () => {
    render(SearchField, {
      props: { def, value: "Mueller", onValueChange: () => {}, suggestOptions: { options }, ctx, matches: "pending" },
    });
    await fireEvent.focus(screen.getByTestId("list-query-search"));
    expect(screen.getByTestId("list-query-suggestion-all").textContent).toContain("Sucht nach „Mueller“");
  });

  it("without matches there is no plain-search row (a standalone field)", async () => {
    render(SearchField, { props: { def, value: "Mueller", onValueChange: () => {}, suggestOptions: { options }, ctx } });
    await fireEvent.focus(screen.getByTestId("list-query-search"));
    expect(screen.queryByTestId("list-query-suggestion-all")).toBeNull();
  });
});

describe("SearchField — the Esc ladder", () => {
  it("closes the suggestions first, then clears the text", async () => {
    const onValueChange = vi.fn();
    render(SearchField, { props: { def: KIT_INBOX_DEF, value: "12,50", onValueChange, ctx } });
    const input = screen.getByTestId("list-query-search");
    await fireEvent.focus(input);
    await fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByTestId("list-query-suggestions").hidden).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
    await fireEvent.keyDown(input, { key: "Escape" });
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("hands Esc on an empty field to a host mode", async () => {
    const onEscapeEmpty = vi.fn();
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "", onValueChange: () => {}, onEscapeEmpty } });
    await fireEvent.keyDown(screen.getByTestId("list-query-search"), { key: "Escape" });
    expect(onEscapeEmpty).toHaveBeenCalledOnce();
  });

  it("clears with its own 44px-hit button", async () => {
    const onValueChange = vi.fn();
    render(SearchField, { props: { def: KIT_MEMBERS_DEF, value: "anna", onValueChange } });
    const clear = screen.getByTestId("list-query-search-clear");
    expect(clear.getAttribute("aria-label")).toBe("Suche leeren");
    expect(clear.className).toContain("hit-area");
    await fireEvent.click(clear);
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("takes focus back without scrolling the page only in a pinned line", async () => {
    for (const stuck of [true, false]) {
      const { container, unmount } = render(SearchField, {
        props: { def: KIT_MEMBERS_DEF, value: "anna", onValueChange: () => {} },
      });
      container.style.cssText = "position: sticky; top: 0px";
      container.toggleAttribute("data-stuck", stuck);
      const focus = vi.spyOn(screen.getByTestId("list-query-search"), "focus");
      await fireEvent.click(screen.getByTestId("list-query-search-clear"));
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: stuck });
      unmount();
    }
  });
});
