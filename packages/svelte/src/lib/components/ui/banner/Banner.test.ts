import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import { deFallback } from "../../../locales/de/index.js";
import { TONES } from "../../../styles/tone.js";
import { MODES, px } from "../../../test-support/aurora-tokens.test.helpers";
import { wcag } from "../../../test-support/color.test.helpers";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import Banner from "./Banner.svelte";
import Host from "./Banner.test.svelte";

const words = (text: string) =>
  createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));
const children = words("Changes are kept.");

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const close = () => slot("close-button");
const region = (politeness = "polite") =>
  document.querySelector(`[data-aurora-live-region="${politeness}"]`)
    ?.textContent ?? "";
/** Reads what is said by now; it is cleared again a moment later. */
function heard(politeness?: string): string {
  vi.advanceTimersByTime(FRESH_DELAY_MS);
  return region(politeness);
}

/** The page is still loading, or has loaded. */
function page(state: DocumentReadyState) {
  vi.spyOn(document, "readyState", "get").mockReturnValue(state);
}

beforeEach(() => {
  vi.useFakeTimers();
  page("complete");
});
afterEach(() => {
  cleanup();
  resetAnnouncer();
  setAuroraFallback();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Banner: what it shows", () => {
  it("is a landmark named by its kind, and by its title when it has one", async () => {
    const { rerender } = render(Banner, { children });
    expect(screen.getByRole("region", { name: "Notice" })).toBe(slot("banner"));
    await rerender({ tone: "warn", title: "You are offline." });
    expect(
      screen.getByRole("region", { name: "Warning: You are offline." }),
    ).toBeTruthy();
    await rerender({ tone: "critical", title: undefined });
    expect(screen.getByRole("region", { name: "Important" })).toBeTruthy();
    await rerender({ "aria-label": "Connection" });
    expect(screen.getByRole("region", { name: "Connection" })).toBeTruthy();
  });

  it("speaks German from the pack", () => {
    setAuroraFallback(deFallback);
    render(Banner, { tone: "warn", children, onDismiss: () => {} });
    expect(screen.getByRole("region", { name: "Warnung" })).toBeTruthy();
    expect(close()?.getAttribute("aria-label")).toBe("Hinweis schließen");
  });

  it.each(TONES)("%s brings its glyph; neutral has none", (tone) => {
    render(Banner, { tone, children });
    expect(slot("banner-icon") !== null).toBe(tone !== "neutral");
  });

  it("showIcon takes the glyph away", () => {
    render(Banner, { tone: "warn", showIcon: false, children });
    expect(slot("banner-icon")).toBeNull();
  });

  it("keeps title, words and act apart", () => {
    render(Host, { title: "You are offline.", act: true });
    expect(slot("banner-text")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "You are offline. Changes are kept. See what waits",
    );
  });

  it("keeps the caller's class, style and attributes", () => {
    render(Banner, {
      class: "sticky top-0",
      style: "--au-banner-pad-block: 1rem",
      "data-testid": "offline",
      children,
    });
    const root = screen.getByTestId("offline");
    expect(root).toBe(slot("banner"));
    expect(root.className).toContain("sticky top-0");
    expect(root.getAttribute("style")).toContain("--tone-tint");
    expect(root.getAttribute("style")).toContain("--au-banner-pad-block: 1rem");
  });
});

describe("Banner: the filled look", () => {
  // The act, the words and the cross all wear this ink.
  for (const [name, mode] of MODES)
    it.each(TONES)(`%s holds 4.5:1 in ${name}`, (tone) => {
      render(Banner, { tone, look: "solid", children });
      const style = slot("banner")!.getAttribute("style")!;
      const token = (part: string) =>
        new RegExp(`--_${part}: var\\((--[\\w-]+)\\)`).exec(style)![1]!;
      expect(
        wcag(px(token("on-solid"), mode), px(token("solid"), mode)),
      ).toBeGreaterThanOrEqual(4.5);
    });
});

describe("Banner: what it says", () => {
  it("says a banner that appears later, once, with its kind", async () => {
    const { rerender } = render(Host, { shown: false, tone: "warn" });
    expect(heard()).toBe("");
    await rerender({ shown: true, title: "You are offline.", act: true });
    expect(heard()).toBe("Warning: You are offline. Changes are kept.");
    vi.advanceTimersByTime(5000);
    await rerender({ tone: "info" });
    expect(heard()).toBe("");
  });

  it("does not say one that came with the page", () => {
    page("interactive");
    render(Banner, { children });
    expect(heard()).toBe("");
    expect(slot("banner")?.hasAttribute("data-arrived")).toBe(false);
  });

  it("says one that opens again, also when it came with the page", async () => {
    page("interactive");
    const { rerender } = render(Banner, { children, open: true });
    await rerender({ open: false });
    expect(slot("banner")).toBeNull();
    await rerender({ open: true });
    expect(heard()).toBe("Notice: Changes are kept.");
    expect(slot("banner")?.hasAttribute("data-arrived")).toBe(true);
  });

  it("interrupts only for critical", () => {
    render(Banner, { tone: "critical", children });
    expect(heard("assertive")).toBe("Important: Changes are kept.");
    expect(region("polite")).toBe("");
  });

  it("live decides against the default, both ways", () => {
    render(Banner, { children, live: false });
    expect(heard()).toBe("");
    cleanup();
    page("interactive");
    render(Banner, { children, live: true });
    expect(heard()).toBe("Notice: Changes are kept.");
  });
});

describe("Banner: closing it", () => {
  it("has a close button only when somebody listens", async () => {
    const { rerender } = render(Banner, { children });
    expect(close()).toBeNull();
    await rerender({ onOpenChange: () => {} });
    expect(close()).not.toBeNull();
  });

  it("closes itself and tells both callbacks once", async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    render(Banner, { children, onDismiss, onOpenChange });
    await fireEvent.click(close()!);
    expect(slot("banner")).toBeNull();
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it("stays, and says nothing, when the caller refuses", async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    render(Host, { refuse: true, onDismiss, onOpenChange });
    await fireEvent.click(close()!);
    expect(slot("banner")).not.toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  async function press() {
    await fireEvent.click(close()!);
    await tick();
    await tick();
  }

  it("gives the focus back to where it was before", async () => {
    render(Host, { onDismiss: () => {} });
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();
    // Not every DOM of a test names what lost the focus, so the event does.
    close()!.focus();
    await fireEvent.focusIn(close()!, { relatedTarget: before });
    await press();
    expect(document.activeElement).toBe(before);
  });

  it("without a place to go back to, the focus goes to main", async () => {
    render(Host, { onDismiss: () => {} });
    close()!.focus();
    await fireEvent.focusIn(close()!, { relatedTarget: null });
    await press();
    expect(document.activeElement).toBe(document.querySelector("main"));
  });

  it("leaves the focus where the caller put it", async () => {
    render(Host, {
      onDismiss: () => screen.getByRole("button", { name: "Before" }).focus(),
    });
    close()!.focus();
    await fireEvent.focusIn(close()!, { relatedTarget: null });
    await press();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Before" }),
    );
  });
});
