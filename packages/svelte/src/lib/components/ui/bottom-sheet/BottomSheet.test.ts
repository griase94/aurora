/**
 * BottomSheet — dismiss goes through history, and it goes exactly once.
 *
 * The primitive's doc block names four mechanisms; three of them had no test
 * at all. The one existing check is an e2e that presses the browser's Back
 * button (tests/e2e/aurora-shell.spec.ts), which covers the way IN to the
 * dismissal, not the dismissal itself: swap `history.back()` for a navigation
 * and every test in the repo stays green while the Back button starts taking
 * the page instead of the sheet.
 *
 * Router contract. The sheet asks the AuroraContext router whether
 * the entry on top is a shallow one it may go Back over
 * (`hasShallowEntry`), and clears the router's state with `replaceState`
 * when it may not. A memory router stands in, with that one answer set per
 * test; how the SvelteKit adapter answers it from `history.state` is pinned
 * in `packages/svelte/src/lib/sveltekit.test.ts`.
 *
 * Getter contract, per test rather than per file. `isOpen` is a getter on
 * purpose — the primitive re-reads it at dismiss time to stay idempotent — and
 * the tests exploit that: the getters below read a PLAIN variable, so flipping
 * it does not invalidate `$derived(isOpen())` and the content stays mounted
 * while the getter already reports "closed". That is the only way to reach the
 * idempotence guard, and it is a deliberately exploited artifact.
 *
 * The fourth mechanism, FOCUS RETURN, has no assertion here on purpose, and
 * the reason is a measurement rather than an omission: with
 * `setTimeout(() => t?.focus?.(), 0)` deleted from dismiss(), a focus-return
 * test still passed. bits-ui's focus scope captures the previously focused
 * element when the scope registers and restores it when the content unmounts,
 * so the primitive's own line is redundant in this environment. An assertion
 * that stays green while the line it names is gone is not a guard. Whether the
 * line can go on a real device — where `pushState` opens the sheet without
 * bits-ui ever seeing a trigger — is a behaviour question, and this is a proof
 * PR; it is carried out as a todo instead of decided here.
 */
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeEach, vi, type MockInstance, beforeAll, afterAll } from "vitest";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import {
  memoryRouter,
  type AuroraRouter,
} from "../_shared/aurora-router.js";

import Harness from "./BottomSheet.test.svelte";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

/** Whether the router reports the sheet's own shallow entry on top. */
let ownsEntry = true;
let replaceState: MockInstance<AuroraRouter["replaceState"]>;

beforeEach(() => {
  ownsEntry = true;
  const router = memoryRouter();
  router.hasShallowEntry = () => ownsEntry;
  replaceState = vi.spyOn(router, "replaceState");
  setAuroraFallback({ ...deFallback, router });
});

afterEach(() => {
  cleanup();
  setAuroraFallback(deFallback);
  vi.restoreAllMocks();
});

/** The sheet renders through a portal, so it is not under `container`. */
function sheet(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-testid="test-sheet"]');
}

function grabber(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-testid="sheet-grabber"]')!;
}

/** pointerdown → pointermove by `dy` → pointerup, on the grabber. */
async function drag(dy: number): Promise<void> {
  const handle = grabber();
  await fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
  await fireEvent.pointerMove(handle, { clientY: 100 + dy, pointerId: 1 });
  await fireEvent.pointerUp(handle, { clientY: 100 + dy, pointerId: 1 });
}

describe("ui/bottom-sheet — dismiss is a history pop", () => {
  it("pops history exactly once on Escape", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(Harness, { props: { isOpen: () => true } });
    expect(
      sheet(),
      "the sheet has to be open for a dismiss to mean anything",
    ).toBeTruthy();

    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("commits a drag past the 96px threshold", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(Harness, { props: { isOpen: () => true } });
    await drag(120);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("does not commit a drag below the threshold", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(Harness, { props: { isOpen: () => true } });
    await drag(40);
    expect(back).not.toHaveBeenCalled();
  });

  it("the named close control pops history exactly once (WCAG 2.5.7 alternative)", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(Harness, { props: { isOpen: () => true } });
    const close = document.querySelector<HTMLElement>('[data-testid="sheet-close"]');
    expect(close?.getAttribute("aria-label")).toBe("Schließen");
    await fireEvent.click(close!);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("does not pop twice when the sheet is already closed", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    // A plain variable, not $state: flipping it does NOT re-run
    // `$derived(isOpen())`, so the content stays mounted and reachable while
    // the getter already answers "closed" — exactly the situation the guard in
    // dismiss() exists for (Esc plus a drag would otherwise pop twice and take
    // the page with it).
    let openValue = true;
    render(Harness, { props: { isOpen: () => openValue } });

    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).toHaveBeenCalledTimes(1);

    openValue = false;
    expect(grabber(), "the grabber must still be reachable").toBeTruthy();
    await drag(120);
    expect(
      back,
      "the second dismiss must find the guard",
    ).toHaveBeenCalledTimes(1);
  });
});

// The scrim tap and Escape both arrive through bits-ui's onOpenChange(false),
// which is the one call into dismiss(); jsdom cannot fake bits-ui's outside-
// press sequence, so the scrim is proven in a real browser (check script).
describe("ui/bottom-sheet — no entry of its own on top: close directly, never history.back()", () => {
  beforeEach(() => {
    ownsEntry = false;
  });

  it("Escape closes through onclose", async () => {
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    const onclose = vi.fn();
    render(Harness, { props: { isOpen: () => true, onclose } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).not.toHaveBeenCalled();
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("a committed drag closes through onclose", async () => {
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    const onclose = vi.fn();
    render(Harness, { props: { isOpen: () => true, onclose } });
    await drag(120);
    expect(back).not.toHaveBeenCalled();
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("without onclose it clears the router's state with replaceState", async () => {
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    render(Harness, { props: { isOpen: () => true } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledWith("", {});
  });
});
