/**
 * ConnectionStatus (feedback family, C10 offline indicator, pill): renders
 * nothing while online, a pill while offline, a brief all-clear on
 * reconnect, ignores flaps shorter than OFFLINE_SETTLE_MS, and speaks each
 * change once through the shared announcer.
 */
import { describe, it, expect, afterEach, vi, beforeAll, beforeEach, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => spoken.push(message),
}));

import ConnectionStatus, { RECONNECT_MS, OFFLINE_SETTLE_MS, LEAVE_MS } from "./ConnectionStatus.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  spoken.length = 0;
});

function setOnline(value: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
  window.dispatchEvent(new Event(value ? "online" : "offline"));
  flushSync();
}

/** A phone: a coarse pointer on a small screen, where a Popover opens as a sheet by itself. */
function phone() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(pointer: coarse)" || query === "(width < 40rem)",
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const root = () => document.querySelector("[data-slot=connection-status]")!;
const pill = () => root().querySelector("button");

describe("ConnectionStatus", () => {
  it("renders nothing while online and announces nothing", () => {
    render(ConnectionStatus, { props: { online: true } });
    expect(pill()).toBeNull();
    expect(root().getAttribute("data-state")).toBe("none");
    expect(root().querySelector("[role=status], [aria-live]")).toBeNull();
    expect(spoken).toEqual([]);
  });

  it("a page that loads offline shows the pill at once, decided after mount (no SSR mismatch)", () => {
    vi.useFakeTimers();
    render(ConnectionStatus, { props: { online: false } });
    // Shown by the first client effect, not after OFFLINE_SETTLE_MS.
    expect(pill()?.textContent).toMatch(/Offline/);
    expect(spoken).toEqual(["Offline. Du bist offline. Manches lädt gerade nicht – sobald du wieder Empfang hast, geht's weiter."]);
    // The server render is decided without the browser flag: no navigator read
    // in the initial state, only inside the effect.
    const src = readFileSync(resolve(__dirname, "ConnectionStatus.svelte"), "utf8");
    expect(src).toMatch(/let shown = \$state<[^>]+>\("none"\);/);
  });

  it("keeps its details at the pill on a phone: a sheet's code could not load offline", async () => {
    phone();
    render(ConnectionStatus, { props: { online: false } });
    await fireEvent.click(pill()!);
    const details = await screen.findByRole("dialog", { name: "Offline" });
    expect(details.getAttribute("data-slot")).toBe("popover-content");
    expect(document.querySelector("[data-overlay-scrim]")).toBeNull();
  });

  it("follows the browser: offline event shows the pill after the settle time", () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    render(ConnectionStatus);
    setOnline(false);
    expect(pill()).toBeNull();
    vi.advanceTimersByTime(OFFLINE_SETTLE_MS);
    flushSync();
    expect(pill()?.textContent).toMatch(/Offline/);
    expect(spoken).toHaveLength(1);
  });

  it("a flap shorter than the settle time never shows", () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    render(ConnectionStatus);
    setOnline(false);
    vi.advanceTimersByTime(OFFLINE_SETTLE_MS - 1);
    setOnline(true);
    vi.advanceTimersByTime(OFFLINE_SETTLE_MS);
    flushSync();
    expect(pill()).toBeNull();
    expect(root().getAttribute("data-state")).toBe("none");
    expect(spoken).toEqual([]);
  });

  it("online after offline shows the all-clear, then hides after RECONNECT_MS", async () => {
    vi.useFakeTimers();
    const { rerender } = render(ConnectionStatus, { props: { online: false } });
    await rerender({ online: true });
    flushSync();
    expect(root().getAttribute("data-state")).toBe("back");
    expect(root().textContent).toMatch(/Wieder online/);
    expect(spoken.at(-1)).toBe("Wieder online");
    vi.advanceTimersByTime(RECONNECT_MS - 1);
    flushSync();
    expect(root().getAttribute("data-state")).toBe("back");
    expect(root().querySelector("[data-leaving]")).toBeNull();
    // It fades away first (--dur-fast), then it is gone.
    vi.advanceTimersByTime(1);
    flushSync();
    expect(root().querySelector("[data-leaving]")?.textContent).toMatch(/Wieder online/);
    vi.advanceTimersByTime(LEAVE_MS);
    flushSync();
    expect(root().getAttribute("data-state")).toBe("none");
    expect(spoken).toHaveLength(2);
  });

  it("nothing but the exit's transition holds the opacity of the all-clear", async () => {
    const { rerender } = render(ConnectionStatus, { props: { online: false } });
    await rerender({ online: true });
    flushSync();
    const classes = root().firstElementChild!.className.split(/\s+/);
    // A finished `both` animation on the pill would pin opacity at 1.
    expect(classes.filter((c) => c.includes("animate-[") && !c.includes("[&_svg]"))).toEqual([]);
    expect(classes).toContain("transition-opacity");
    expect(classes).toContain("data-leaving:opacity-0");
  });

  it("a second all-clear starts unfaded", async () => {
    vi.useFakeTimers();
    const { rerender } = render(ConnectionStatus, { props: { online: false } });
    for (let cycle = 0; cycle < 2; cycle++) {
      await rerender({ online: true });
      flushSync();
      expect(root().getAttribute("data-state")).toBe("back");
      expect(root().querySelector("[data-leaving]")).toBeNull();
      vi.advanceTimersByTime(RECONNECT_MS + LEAVE_MS);
      flushSync();
      await rerender({ online: false });
      vi.advanceTimersByTime(OFFLINE_SETTLE_MS);
      flushSync();
    }
  });

  it("the fade away lasts as long as --dur-fast", () => {
    const motion = readFileSync(resolve(__dirname, "../../../styles/motion.css"), "utf8");
    expect(motion).toContain(`--dur-fast: ${LEAVE_MS}ms;`);
  });

  it("offline → back → offline inside RECONNECT_MS turns straight back, never passing 'none'", async () => {
    vi.useFakeTimers();
    const { rerender } = render(ConnectionStatus, { props: { online: false } });
    await rerender({ online: true });
    flushSync();
    vi.advanceTimersByTime(RECONNECT_MS / 2);
    const states: string[] = [];
    const mo = new MutationObserver(() => states.push(root().getAttribute("data-state")!));
    mo.observe(root(), { attributes: true, attributeFilter: ["data-state"] });
    await rerender({ online: false });
    flushSync();
    expect(root().getAttribute("data-state")).toBe("offline");
    // It turns in place: the pill was there, so it does not arrive again.
    expect(pill()!.className).not.toContain("conn-pill-in");
    // The old reconnect timer must not hide the pill afterwards.
    vi.advanceTimersByTime(RECONNECT_MS * 2);
    flushSync();
    await Promise.resolve();
    mo.disconnect();
    expect(root().getAttribute("data-state")).toBe("offline");
    expect(states).not.toContain("none");
    expect(spoken.filter((m) => m.startsWith("Offline"))).toHaveLength(2);
  });

  it("Enter on the pill opens the details; its name is 'Offline, Details'", async () => {
    render(ConnectionStatus, { props: { online: false } });
    const trigger = screen.getByRole("button", { name: "Offline, Details" });
    trigger.focus();
    // bits-ui toggles on Enter keydown and prevents the synthetic click.
    await fireEvent.keyDown(trigger, { key: "Enter" });
    flushSync();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(document.body.textContent).toMatch(/sobald du wieder Empfang hast/);
  });

  it("takes the word for the details from its messages", () => {
    render(ConnectionStatus, {
      props: { online: false, messages: { offlineDetails: (label: string) => `${label}, more` } },
    });
    expect(screen.getByRole("button", { name: "Offline, more" })).toBe(pill());
  });

  describe("focus when the connection returns", () => {
    let main: HTMLElement;
    beforeEach(() => {
      main = document.body.appendChild(document.createElement("main"));
    });
    afterEach(() => main.remove());

    it("goes from the pill to the page's fallback, never to the body", async () => {
      const { rerender } = render(ConnectionStatus, { props: { online: false } });
      pill()!.focus();
      await rerender({ online: true });
      flushSync();
      expect(root().getAttribute("data-state")).toBe("back");
      expect(document.activeElement).toBe(main);
    });

    it("goes there from the open details too", async () => {
      const { rerender } = render(ConnectionStatus, { props: { online: false } });
      await fireEvent.click(pill()!);
      const details = await screen.findByRole("dialog", { name: "Offline" });
      details.focus();
      expect(details.contains(document.activeElement)).toBe(true);
      await rerender({ online: true });
      flushSync();
      expect(document.activeElement).toBe(main);
    });

    it("stays where it is when it was not on the pill", async () => {
      const { rerender } = render(ConnectionStatus, { props: { online: false } });
      const other = main.appendChild(document.createElement("button"));
      other.focus();
      await rerender({ online: true });
      flushSync();
      expect(root().getAttribute("data-state")).toBe("back");
      expect(document.activeElement).toBe(other);
    });
  });

  // In Light the text clears 4.5:1 on the tint by a hair: a deeper fill fails.
  it("shows a pointer by its edge and keeps the fill the text was measured on", () => {
    render(ConnectionStatus, { props: { online: false } });
    const cls = pill()!.getAttribute("class")!;
    expect(cls).toContain("hover:border-(--conn-offline-mark,var(--sev-warn-accent))");
    expect(cls).toContain("hover:bg-(--conn-offline-hover,var(--conn-offline-bg,var(--sev-warn-tint)))");
    expect(cls).not.toMatch(/hover:\S*color-mix/);
  });

  it("uses tokens and the shared primitives: hit-area, the duration ladder, no raw size", () => {
    render(ConnectionStatus, { props: { online: false } });
    const cls = pill()!.getAttribute("class")!;
    expect(cls).toMatch(/\bhit-area\b/);
    expect(cls).not.toMatch(/pointer-coarse|text-\[13px\]/);
    expect(cls).toMatch(/motion-safe:animate-\[conn-pill-in_var\(--dur-base/);
    expect(cls).toMatch(/motion-reduce:animate-\[conn-pill-fade/);
    // The ladder itself, no raw fallback duration or curve, and the
    // kit's outline focus instead of the box-shadow ring.
    expect(cls).not.toMatch(/var\(--dur-[a-z]+,|cubic-bezier/);
    expect(cls).toContain("focus-visible:focus-ring");
    expect(cls).not.toMatch(/ring-offset|focus-visible:ring-2/);
  });
});
