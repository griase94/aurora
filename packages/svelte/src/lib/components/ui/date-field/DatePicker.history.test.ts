/**
 * The calendar sheet on a phone: picking a day must close the sheet,
 * never navigate the window. The sheet's open state is a history entry only
 * when the router really pushed one; with a stand-in that only writes its
 * shallow state (the decision lab), `history.back()` left the page and the
 * form was gone. The picker reaches the router through the AuroraContext; a
 * memory router stands in, and pushes a real entry on request.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { createRawSnippet, flushSync, tick } from "svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { memoryRouter, type MemoryRouter } from "../_shared/aurora-router.js";

import DatePicker from "./DatePicker.svelte";

let router: MemoryRouter;
/** `true`: the router behaves like SvelteKit's and pushes a real entry. */
let realEntry = false;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function openAndPick(onselect: (iso: string) => void) {
  render(DatePicker, { props: { pickerId: "p1", label: "Belegdatum", onselect } });
  flushSync();
  screen.getByTestId("date-field-trigger").click();
  flushSync();
  expect(router.state["datePicker"]).toBe("p1");
  // The calendar loads on first open.
  let day: HTMLElement | null = null;
  for (let i = 0; i < 50 && !day; i++) {
    await wait(20);
    flushSync();
    day = document.querySelector<HTMLElement>(
      '[data-testid^="date-calendar-day-"]:not([data-outside-month])',
    );
  }
  expect(day, "a day in the sheet").not.toBeNull();
  const iso = day!.getAttribute("data-testid")!.replace("date-calendar-day-", "");
  day!.click();
  flushSync();
  await tick();
  return iso;
}

describe("DatePicker sheet and history", () => {
  let back: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    realEntry = false;
    router = memoryRouter("http://lab.test/form");
    const write = router.pushState;
    router.pushState = (href, state) => {
      if (realEntry) history.pushState({ app: "router" }, "");
      write(href, state);
    };
    setAuroraFallback({ router });
    history.replaceState(null, "");
    vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) =>
        ({
          matches: q.includes("coarse"),
          media: q,
          addEventListener() {},
          removeEventListener() {},
          addListener() {},
          removeListener() {},
          onchange: null,
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    );
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
    back = vi.spyOn(history, "back").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    setAuroraFallback();
    vi.restoreAllMocks();
  });

  it("picking a day closes the sheet without history.back() when no entry of its own is on top", async () => {
    const onselect = vi.fn();
    const iso = await openAndPick(onselect);
    expect(onselect).toHaveBeenCalledWith(iso);
    expect(back).not.toHaveBeenCalled();
    expect(router.state["datePicker"]).toBeUndefined();
  });

  it("with the entry its own open pushed still on top, Back is the close (the BottomSheet contract)", async () => {
    const onselect = vi.fn();
    realEntry = true;
    await openAndPick(onselect);
    expect(back).toHaveBeenCalledTimes(1);
  });

  // A browser turns both keys into a click; what must not happen is a second way in before it.
  it.each(["Enter", " "])("the key %j opens the sheet on a phone, never the small calendar", async (key) => {
    render(DatePicker, { props: { pickerId: "p1", label: "Belegdatum", onselect: vi.fn() } });
    flushSync();
    const button = screen.getByTestId("date-field-trigger");
    button.focus();
    await fireEvent.keyDown(button, { key });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("date-field-popover")).toBeNull();
    button.click();
    flushSync();
    expect(router.state["datePicker"]).toBe("p1");
    expect(screen.queryByTestId("date-field-popover")).toBeNull();
  });

  it("a trigger of the caller's keeps the ink its class names, under a finger too", () => {
    const trigger = createRawSnippet(() => ({ render: () => "<span>Datum ändern</span>" }));
    render(DatePicker, { props: { pickerId: "p1", label: "Belegdatum", variant: "bare", trigger, class: "text-primary", onselect: vi.fn() } });
    flushSync();
    const classes = screen.getByTestId("date-field-trigger").className;
    expect(classes).toContain("text-primary");
    expect(classes).not.toMatch(/text-ink-(500|700)(\s|$)/);
  });

  it("never reads SvelteKit's private history key: a stray one without an own entry is no reason for Back", async () => {
    const onselect = vi.fn();
    history.replaceState({ "sveltekit:states": { datePicker: "p1" } }, "");
    await openAndPick(onselect);
    expect(back).not.toHaveBeenCalled();
  });
});
