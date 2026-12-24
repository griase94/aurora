/**
 * FilterSheet: the phone's batch. Changes collect in a draft; one press on
 * the live-counted primary applies them; zero hits still applies.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import FilterSheet from "./FilterSheet.svelte";
import { parse } from "../../../engines/query/codec.js";
import { KIT_INBOX_DEF } from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const stateOf = (q: string) => parse(KIT_INBOX_DEF, new URLSearchParams(q));
const ctx = { scopeYear: 2026, today: "2026-10-28" };

function sheet(
  q: string,
  count: (d: ReturnType<typeof stateOf>) => number | Promise<number> | null,
  onApply = vi.fn(),
) {
  render(FilterSheet, {
    props: {
      def: KIT_INBOX_DEF,
      committed: stateOf(q),
      isOpen: () => true,
      onApply,
      count,
      ctx,
      exclude: ["status"],
    },
  });
  return onApply;
}

describe("FilterSheet", () => {
  it("names the live count on the one primary", async () => {
    sheet("", () => 37);
    const apply = await screen.findByTestId("list-query-sheet-apply");
    expect(apply.textContent?.replace(/\s+/g, " ").trim()).toBe("37 Treffer anzeigen");
  });

  it("says „Keine Treffer“ at zero and still applies", async () => {
    const onApply = sheet("betragMin=9000000", () => 0);
    const apply = await screen.findByTestId("list-query-sheet-apply");
    expect(apply.textContent?.trim()).toBe("Keine Treffer");
    expect(apply.hasAttribute("disabled")).toBe(false);
    await fireEvent.click(apply);
    expect(onApply).toHaveBeenCalledOnce();
  });

  it("says it is counting while a server count is on its way", async () => {
    sheet("", () => new Promise<number>(() => {}));
    const apply = await screen.findByTestId("list-query-sheet-apply");
    expect(apply.textContent?.trim()).toBe("Treffer werden gezählt …");
  });

  it("collects changes in a draft and applies them as one batch", async () => {
    const onApply = sheet("betragMin=5000", () => 12);
    await fireEvent.click(await screen.findByTestId("list-query-sheet-reset"));
    expect(onApply).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByTestId("list-query-sheet-apply"));
    expect(onApply).toHaveBeenCalledWith({});
  });

  it("puts every facet but the excluded quick one into a section", async () => {
    sheet("", () => 1);
    await screen.findByTestId("list-query-sheet");
    const keys = screen
      .getAllByTestId(/^list-query-sheet-section-/)
      .map((n) => n.dataset.testid!.replace("list-query-sheet-section-", ""));
    expect(keys).not.toContain("status");
    expect(keys.length).toBe(KIT_INBOX_DEF.facets.length - 1);
  });

  it("leaves the quick row's facets out of the draft, the reset and the badge, but counts them", async () => {
    const count = vi.fn((d: ReturnType<typeof stateOf>) => (d.filters.status ? 37 : 120));
    const onApply = sheet("status=offen", count);
    const reset = await screen.findByTestId("list-query-sheet-reset");
    // Nothing of the sheet's own is set: there is nothing to reset.
    expect(reset.hasAttribute("disabled")).toBe(true);
    // The count applies the committed quick value, as the list will.
    expect(screen.getByTestId("list-query-sheet-apply").textContent?.replace(/\s+/g, " ").trim()).toBe("37 Treffer anzeigen");
    await fireEvent.click(screen.getByTestId("list-query-sheet-apply"));
    expect(onApply).toHaveBeenCalledWith({});
  });

  it("reads „Anzeigen“ when the count is unknown or its request fails", async () => {
    sheet("", () => null);
    const apply = await screen.findByTestId("list-query-sheet-apply");
    expect(apply.textContent?.trim()).toBe("Anzeigen");
    cleanup();
    sheet("", () => Promise.reject(new Error("offline")));
    const again = await screen.findByTestId("list-query-sheet-apply");
    await vi.waitFor(() => expect(again.textContent?.trim()).toBe("Anzeigen"));
  });

  const amount = (end: "min" | "max") =>
    vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>(`[data-testid$="-betrag-${end}"]`);
      expect(el).not.toBeNull();
      return el!;
    });
  const type = async (el: HTMLInputElement, value: string) => {
    el.focus();
    await fireEvent.input(el, { target: { value } });
  };

  it("stays open on an amount it refuses, and focuses that field", async () => {
    const onApply = sheet("", () => 12);
    const min = await amount("min");
    await type(min, "zwölf");
    await fireEvent.blur(min);
    const apply = screen.getByTestId("list-query-sheet-apply");
    apply.focus();
    await fireEvent.click(apply);
    expect(onApply).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(min);
    expect(document.getElementById(min.getAttribute("aria-describedby")!)?.textContent).toBeTruthy();
    // Corrected, the same press applies it.
    await type(min, "12");
    await fireEvent.click(apply);
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ betrag: { kind: "money-range", min: 1200, max: undefined } });
  });

  it("stays open on a range that ends below its start", async () => {
    const onApply = sheet("betragMin=5000", () => 12);
    const max = await amount("max");
    await type(max, "20");
    await fireEvent.click(screen.getByTestId("list-query-sheet-apply"));
    expect(onApply).not.toHaveBeenCalled();
    expect(max.getAttribute("aria-invalid")).toBe("true");
  });

  it("takes an amount whose field still has the focus, as on a phone", async () => {
    const onApply = sheet("", () => 12);
    await type(await amount("max"), "20");
    await fireEvent.click(screen.getByTestId("list-query-sheet-apply"));
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ betrag: { kind: "money-range", min: undefined, max: 2000 } });
  });
});
