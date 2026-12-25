/**
 * SortButton's box and pill looks: the query row's sort shows its value and
 * names it, while the default glyph stays a named icon tile.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll, vi } from "vitest";
import { flushSync } from "svelte";
import SortButton from "./SortButton.svelte";
import { TOOLBAR_BUTTON } from "./toolbar-class.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { memoryRouter } from "../_shared/aurora-router.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  history.replaceState(null, "");
});

const options = [
  { value: "submittedAt", label: "Eingereicht" },
  { value: "betragCents", label: "Betrag" },
];

describe("SortButton", () => {
  it("pill: shows the current sort and names value and direction", () => {
    render(SortButton, {
      props: { options, value: "submittedAt", dir: "desc", placement: "row", look: "pill", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    const trigger = screen.getByTestId("s");
    // Prefixed, so it never reads as the „Eingereicht“ facet trigger.
    expect(trigger.textContent?.replace(/\s+/g, " ").trim()).toBe("Sortiert: Eingereicht");
    expect(trigger.getAttribute("aria-label")).toBe("Auslagen sortieren: Eingereicht, absteigend");
    expect(trigger.dataset.look).toBe("pill");
  });

  it("pill: an option's effect names the order instead („Neueste zuerst“)", () => {
    const withEffect = [{ ...options[0]!, effect: { desc: "Neueste zuerst", asc: "Älteste zuerst" } }, options[1]!];
    render(SortButton, {
      props: { options: withEffect, value: "submittedAt", dir: "desc", placement: "row", look: "pill", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    const trigger = screen.getByTestId("s");
    expect(trigger.textContent?.trim()).toBe("Neueste zuerst");
    expect(trigger.getAttribute("aria-label")).toBe("Auslagen sortieren: Neueste zuerst");
  });

  it("box: shows and names the sort as the pill does, in a box like the row's actions", () => {
    render(SortButton, {
      props: { options, value: "submittedAt", dir: "desc", placement: "row", look: "box", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    const trigger = screen.getByTestId("s");
    expect(trigger.textContent?.replace(/\s+/g, " ").trim()).toBe("Sortiert: Eingereicht");
    expect(trigger.getAttribute("aria-label")).toBe("Auslagen sortieren: Eingereicht, absteigend");
    expect(trigger.dataset.look).toBe("box");
    for (const c of TOOLBAR_BUTTON.split(" ")) expect(trigger.className.split(" ")).toContain(c);
    expect(trigger.innerHTML).not.toContain("rounded-full");
  });

  it("bar: the phone glyph carries the current sort in its name, as the pill does", () => {
    render(SortButton, {
      props: { options, value: "submittedAt", dir: "desc", placement: "bar", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    expect(screen.getByTestId("list-head-sort").getAttribute("aria-label")).toBe(
      "Auslagen sortieren: Eingereicht, absteigend",
    );
  });

  it("glyph by default: a named icon with no visible value", () => {
    render(SortButton, {
      props: { options, value: "betragCents", placement: "row", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    const trigger = screen.getByTestId("s");
    expect(trigger.textContent?.trim()).toBe("");
    expect(trigger.getAttribute("aria-label")).toBe("Auslagen sortieren");
  });

  it("glyph: it draws the edge the row's other buttons draw", () => {
    render(SortButton, {
      props: { options, value: "betragCents", placement: "row", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    const classes = [...screen.getByTestId("s").classList];
    expect(classes).toContain("border");
    expect(classes).toContain("border-button-edge");
    expect(classes).not.toContain("border-transparent");
  });
  it("pill: words that say the order wear the plain sort glyph, an arrow only stands without them", () => {
    const withEffect = [{ ...options[0]!, effect: { desc: "Neueste zuerst" } }, options[1]!];
    const { container, unmount } = render(SortButton, {
      props: { options: withEffect, value: "submittedAt", dir: "desc", placement: "row", look: "pill", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    expect(container.querySelector(".lucide-arrow-up-down")).not.toBeNull();
    expect(container.querySelector(".lucide-arrow-down")).toBeNull();
    unmount();
    const plain = render(SortButton, {
      props: { options, value: "submittedAt", dir: "desc", placement: "row", look: "pill", testId: "s2", "aria-label": "Auslagen sortieren" },
    });
    expect(plain.container.querySelector(".lucide-arrow-down")).not.toBeNull();
  });

  // No SvelteKit and no provider here, so the default History API
  // router is in effect. The phone sheet still opens through history, as it
  // does in the app (Back closes it instead of the list).
  it("bar: opens its sheet through the router in effect, with no SvelteKit around", async () => {
    render(SortButton, {
      props: { options, value: "submittedAt", placement: "bar", testId: "s", "aria-label": "Auslagen sortieren" },
    });
    expect(document.querySelector('[data-testid="sort-sheet"]')).toBeNull();
    const before = history.length;
    await fireEvent.click(screen.getByTestId("list-head-sort"));
    flushSync();
    expect(history.length, "the open is a history entry").toBe(before + 1);
    expect(document.querySelector('[data-testid="sort-sheet"]')).not.toBeNull();
  });

  it.each(["an option", "Escape"])("bar: without an entry %s clears its own flag only, and never goes Back", async (way) => {
    const router = memoryRouter();
    // A dialog around the list has its key in the same state.
    router.replaceState("", { edit: true });
    setAuroraFallback({ ...deFallback, router });
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    const onValueChange = vi.fn();
    render(SortButton, {
      props: { options, value: "submittedAt", placement: "bar", testId: "s", "aria-label": "Auslagen sortieren", onValueChange },
    });
    await fireEvent.click(screen.getByTestId("list-head-sort"));
    flushSync();
    expect(router.state).toEqual({ edit: true, listHeadSort: true });
    if (way === "Escape") await fireEvent.keyDown(document.body, { key: "Escape" });
    else await fireEvent.click(await screen.findByTestId("sort-option-betragCents-sheet"));
    await vi.waitFor(() => expect(router.state["listHeadSort"]).toBeUndefined());
    expect(router.state["edit"]).toBe(true);
    expect(back).not.toHaveBeenCalled();
    if (way === "an option") await vi.waitFor(() => expect(onValueChange).toHaveBeenCalledWith("betragCents"));
    back.mockRestore();
    setAuroraFallback(deFallback);
  });
});
