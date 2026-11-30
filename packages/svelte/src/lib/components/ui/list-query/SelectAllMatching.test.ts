/**
 * SelectAllMatching: one button for both steps, its scope named, and the
 * German singular for one visible row.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import SelectAllMatching from "./SelectAllMatching.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const noun = { one: "Auslage", many: "Auslagen" };
const base = { selected: 50, shown: 50, total: 375, allMatching: false, onSelectAll: () => {}, onClear: () => {}, noun };

describe("SelectAllMatching", () => {
  it("keeps the focused button when the step switches to „Auswahl aufheben“", async () => {
    const onSelectAll = vi.fn();
    const { rerender } = render(SelectAllMatching, { props: { ...base, onSelectAll } });
    const button = screen.getByTestId("list-query-select-all-matching");
    button.focus();
    button.click();
    expect(onSelectAll).toHaveBeenCalledOnce();
    await rerender({ ...base, allMatching: true, scope: "Beitrag 2026: Offen" });
    const clear = screen.getByTestId("list-query-select-clear");
    expect(clear).toBe(button);
    expect(document.activeElement).toBe(button);
    expect(clear.closest("p")?.textContent).toContain("Alle Treffer (Beitrag 2026: Offen) sind ausgewählt.");
  });

  it("moves focus to its own box when the offer goes away under it", async () => {
    const { rerender, container } = render(SelectAllMatching, { props: base });
    screen.getByTestId("list-query-select-all-matching").focus();
    await rerender({ ...base, selected: 0 });
    const box = container.querySelector<HTMLElement>('[data-slot="select-all-matching"]')!;
    expect(document.activeElement).toBe(box);
    // A visible, named stop, never an empty 0×0 box.
    expect(box.textContent?.trim()).toBe("Auswahl aufgehoben.");
    box.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    await Promise.resolve();
    await rerender({ ...base, selected: 0 });
    expect(box.textContent?.trim()).toBe("");
  });

  it("status (a query list's bar owns the box): no control, the scope announced once all match", async () => {
    const { container, rerender } = render(SelectAllMatching, { props: { ...base, form: "status" } });
    expect(screen.queryByRole("button")).toBeNull();
    const box = container.querySelector<HTMLElement>('[data-slot="select-all-matching"]')!;
    expect(box.textContent?.trim()).toBe("");
    await rerender({ ...base, form: "status", allMatching: true, scope: "Beitrag 2026: Offen" });
    expect(box.textContent?.trim()).toBe("Alle Treffer (Beitrag 2026: Offen) sind ausgewählt.");
    expect(box.getAttribute("role")).toBe("status");
  });

  it("inline (in a SelectionBar): the offer stands alone, the sentence is for the status region", () => {
    render(SelectAllMatching, { props: { ...base, form: "inline" } });
    const button = screen.getByTestId("list-query-select-all-matching");
    expect(button.textContent?.trim()).toBe("Alle 375 Treffer auswählen");
    const sentence = button.closest("p")!.querySelector(".sr-only");
    expect(sentence?.textContent).toBe("Alle 50 sichtbaren Auslagen sind ausgewählt.");
  });

  it("an empty box takes no room but stays focusable", () => {
    const { container } = render(SelectAllMatching, { props: { ...base, selected: 0 } });
    const box = container.querySelector<HTMLElement>('[data-slot="select-all-matching"]')!;
    expect(box.children.length).toBe(0);
    expect(box.className).toContain("empty:absolute");
    expect(box.tabIndex).toBe(-1);
  });

  it("says one visible row in the singular", () => {
    render(SelectAllMatching, { props: { ...base, selected: 1, shown: 1, total: 4 } });
    expect(screen.getByTestId("list-query-select-all-matching").closest("p")?.textContent).toContain(
      "Die 1 sichtbare Auslage ist ausgewählt.",
    );
  });
});
