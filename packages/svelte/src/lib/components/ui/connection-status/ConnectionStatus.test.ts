/**
 * ConnectionStatus (feedback family, C10 offline indicator, pill): renders
 * nothing while online, a pill while offline, a brief all-clear on
 * reconnect, ignores flaps shorter than OFFLINE_SETTLE_MS, and speaks each
 * change once through the shared announcer.
 */
import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => spoken.push(message),
}));

import ConnectionStatus, { RECONNECT_MS, OFFLINE_SETTLE_MS } from "./ConnectionStatus.svelte";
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
    vi.advanceTimersByTime(1);
    flushSync();
    expect(root().getAttribute("data-state")).toBe("none");
    expect(spoken).toHaveLength(2);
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
