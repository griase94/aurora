/**
 * FilterSheet: the batch. Changes collect in a draft; one press on the
 * live-counted primary applies them; zero hits still applies. One element,
 * docked under 40rem and centred from there.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import FilterSheet from "./FilterSheet.svelte";
import { parse } from "../../../engines/query/codec.js";
import { KIT_INBOX_DEF } from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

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
});

/** A window that is under 40rem or not, and can be turned. */
function stubWindow(compact: boolean) {
  const turned = new EventTarget();
  let now = compact;
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query === "(width < 40rem)" ? now : false;
    },
    media: query,
    addEventListener: turned.addEventListener.bind(turned),
    removeEventListener: turned.removeEventListener.bind(turned),
  })) as unknown as typeof window.matchMedia;
  resetPresentationQueries();
  return (next: boolean) => {
    now = next;
    turned.dispatchEvent(new Event("change"));
  };
}

describe("FilterSheet by the window's width", () => {
  const real = window.matchMedia;
  afterEach(() => {
    cleanup();
    window.matchMedia = real;
    resetPresentationQueries();
  });

  it.each([
    [true, "docked"],
    [false, "centered"],
  ] as const)("under 40rem: %s, it is %s: a modal with a name, a close button and one batch", async (compact, place) => {
    stubWindow(compact);
    const onApply = sheet("betragMin=5000", () => 12);
    const dialog = await screen.findByRole("dialog", { name: "Filter" });
    expect(dialog.dataset["testid"]).toBe("list-query-sheet");
    expect(dialog.dataset["presentation"]).toBe(place);
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.querySelectorAll("[data-overlay-close]")).toHaveLength(1);
    expect(dialog.querySelector('[data-slot="dialog-grabber"]') !== null).toBe(compact);
    await fireEvent.click(screen.getByTestId("list-query-sheet-reset"));
    await fireEvent.click(screen.getByTestId("list-query-sheet-apply"));
    expect(onApply).toHaveBeenCalledWith({});
  });

  it("turned while open it stays the same element, with the draft, the drilled facet and the focus", async () => {
    const turn = stubWindow(true);
    const count = vi.fn((d: ReturnType<typeof stateOf>) => (d.filters.betrag ? 12 : 90));
    sheet("betragMin=5000", count);
    const dialog = await screen.findByTestId("list-query-sheet");
    await fireEvent.click(screen.getByTestId("list-query-sheet-reset"));
    await fireEvent.click(dialog.querySelector('[data-drill="mitglied"]')!);
    const back = screen.getByTestId("list-query-sheet-back");
    await vi.waitFor(() => expect(document.activeElement).toBe(back));
    turn(false);
    await vi.waitFor(() => expect(dialog.dataset["presentation"]).toBe("centered"));
    expect(screen.getByTestId("list-query-sheet")).toBe(dialog);
    expect(document.activeElement).toBe(back);
    expect(screen.getByTestId("list-query-sheet-apply").textContent).toContain("90");
  });

  it("keeps room for its longest line, outside the text a reader or a test gets", async () => {
    sheet("", () => 1500);
    const apply = await screen.findByTestId("list-query-sheet-apply");
    await vi.waitFor(() => expect(apply.textContent).toContain("1.500"));
    const lines = apply.querySelector<HTMLElement>("[data-reserve]")!.dataset["reserve"]!.split("\n");
    expect(lines).toEqual(["1.500 Treffer anzeigen", "Keine Treffer"]);
    expect(apply.textContent).not.toContain("Keine Treffer");
  });

  it("goes where `portalProps` says, takes `contentProps` and their class, and closes once", async () => {
    const host = document.createElement("div");
    host.id = "filter-host";
    document.body.append(host);
    const onclose = vi.fn();
    render(FilterSheet, {
      props: {
        def: KIT_INBOX_DEF,
        committed: stateOf(""),
        isOpen: () => true,
        onclose,
        onApply: vi.fn(),
        count: () => 1,
        ctx,
        portalProps: { to: "#filter-host" },
        contentProps: {
          "data-testid": "own",
          class: "max-w-96 max-h-96",
          icon: () => {},
          tone: "brand",
          leading: () => {},
          closeButton: "focus",
          description: "Old",
        },
      },
    });
    const dialog = await screen.findByTestId("own");
    expect(host.contains(dialog)).toBe(true);
    // The caller's size replaces the sheet's own.
    expect(dialog.className.split(" ").filter((c) => /^max-[wh]-/.test(c))).toEqual(["max-w-96", "max-h-96"]);
    for (const name of ["icon", "tone", "leading", "closebutton", "description"])
      expect(dialog.hasAttribute(name), name).toBe(false);
    await fireEvent.click(dialog.querySelector("[data-overlay-close]")!);
    expect(onclose).toHaveBeenCalledOnce();
    host.remove();
  });
});
