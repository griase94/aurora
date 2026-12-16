import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { flushSync } from "svelte";
import EmptyStateTest from "./empty-state.test.svelte";
import EmptyStateLive from "./empty-state-live.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { createRawSnippet } from "svelte";
import type { EmptyIllustrationState } from "./empty-state.svelte";

// What an application sets once at its root: a snippet that draws the state.
const contextPicture = createRawSnippet((state: () => EmptyIllustrationState) => ({
  render: () => `<svg data-testid="context-picture" data-pose="${state().pose}"></svg>`,
}));

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => spoken.push(message),
}));

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  spoken.length = 0;
  vi.restoreAllMocks();
});

describe("EmptyState", () => {
  it("renders the title text", () => {
    render(EmptyStateTest, { props: { title: "No bookings yet" } });
    expect(screen.getByText("No bookings yet")).toBeTruthy();
  });

  it("renders the description text when provided", () => {
    render(EmptyStateTest, {
      props: { title: "x", description: "Add your first booking" },
    });
    expect(screen.getByText("Add your first booking")).toBeTruthy();
  });

  it("renders CTA slot when provided", () => {
    render(EmptyStateTest, { props: { title: "x", withCta: true } });
    expect(screen.getByTestId("empty-state-cta")).toBeTruthy();
    expect(screen.getByText("Create one")).toBeTruthy();
  });

  it("renders the picture slot when an illustration is given", () => {
    render(EmptyStateTest, { props: { title: "x", withIllustration: true } });
    expect(screen.getByTestId("empty-state-icon")).toBeTruthy();
  });

  it("has data-slot=empty-state on the root", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x" },
    });
    expect(container.querySelector('[data-slot="empty-state"]')).toBeTruthy();
  });

  it("title is rendered in a heading element", () => {
    render(EmptyStateTest, { props: { title: "Heading text" } });
    // EmptyState uses an h3 or h2 — test that some heading carries the text
    const headings = screen.getAllByRole("heading");
    const match = headings.find((h) => h.textContent?.includes("Heading text"));
    expect(match).toBeTruthy();
  });
});

describe("EmptyState — the ground it sits on (owner decision, 02.11.2026)", () => {
  // The empty grey well read as almost invisible against the card around it.
  // The state has no well of its own: it sits on the card it is in, or
  // straight on the page when it is the page's content.
  it("draws no well: no fill, no dashed box, on every size and variant", () => {
    for (const props of [
      { title: "x" },
      { title: "x", size: "inline" as const },
      { variant: "no-results" as const },
      { title: "x", tone: "neutral" as const },
    ]) {
      const { container } = render(EmptyStateTest, { props });
      const root = container.querySelector('[data-slot="empty-state"]')!;
      expect(root.getAttribute("data-surface")).toBe("plain");
      expect(root.className, JSON.stringify(props)).not.toMatch(/\bbg-/);
      expect(
        root.className,
        "border-dashed is drop-zone semantics; an empty state says 'nothing here yet'",
      ).not.toContain("border-dashed");
      cleanup();
    }
  });

  it("the deprecated `well` surface draws the plain ground too", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", surface: "well" },
    });
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("data-surface")).toBe("plain");
    expect(root.className).not.toMatch(/\bbg-/);
  });

  it("takes the card surface on the page ground", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", surface: "card" },
    });
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("data-surface")).toBe("card");
    expect(root.className).toContain("bg-card");
    expect(root.className).toContain("shadow-elev-1");
    expect(root.className).toContain("rounded-surface");
    expect(root.className).not.toContain("bg-muted");
    expect(root.className).toContain("forced-colors:outline");
  });

  it("carries the two dignity levels as data-size", () => {
    const { container } = render(EmptyStateTest, { props: { title: "x" } });
    expect(
      container.querySelector('[data-slot="empty-state"]')!.getAttribute("data-size"),
    ).toBe("page");

    cleanup();
    const { container: c2 } = render(EmptyStateTest, {
      props: { title: "x", size: "inline" as const },
    });
    const inline = c2.querySelector('[data-slot="empty-state"]')!;
    expect(inline.getAttribute("data-size")).toBe("inline");
    expect(inline.className).toContain("py-6");
  });

  it("balances the title and lets German compounds hyphenate in the description", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", description: "Zuwendungsbestätigung" },
    });
    expect(
      container.querySelector('[data-slot="empty-state-title"]')!.className,
    ).toContain("text-balance");
    const desc = container.querySelector(
      '[data-slot="empty-state-description"]',
    )!;
    expect(desc.className).toContain("text-pretty");
    // Hyphens-auto split short words in centred copy („wer-den");
    // a compound that does not fit still wraps (break-words), never overflows.
    expect(desc.className).not.toContain("hyphens-auto");
    expect(desc.className).toContain("break-words");
  });

});

describe("EmptyState — the heading level is the caller's choice", () => {
  it("renders the level it is given, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(EmptyStateTest, { props: { title: "x", headingLevel: 2 } });
    flushSync();
    expect(screen.getByRole("heading", { level: 2 }).textContent?.trim()).toBe("x");
    expect(warn).not.toHaveBeenCalled();
  });

  it("left out, it still renders an h3 and warns in development (until a cleanup release)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(EmptyStateTest, { props: { title: "x", headingLevel: null } });
    flushSync();
    expect(screen.getByRole("heading", { level: 3 }).textContent?.trim()).toBe("x");
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain("headingLevel");
  });
});

describe("EmptyState — announced only when it answers the user", () => {
  it("static content is no live region and says nothing", () => {
    const { container } = render(EmptyStateTest, { props: { title: "x" } });
    flushSync();
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("role")).toBeNull();
    expect(root.getAttribute("aria-live")).toBeNull();
    expect(container.querySelector('[role="status"], [aria-live]')).toBeNull();
    expect(spoken).toEqual([]);
  });

  it("a first-use list says nothing on its first render", () => {
    render(EmptyStateLive, { props: { names: [] } });
    flushSync();
    expect(screen.getByRole("heading", { level: 2 }).textContent?.trim()).toBe("No names yet");
    expect(spoken).toEqual([]);
  });

  it("a page that loads already filtered says nothing on its first render", () => {
    render(EmptyStateLive, { props: { names: ["Ada", "Grace"], query: "zz" } });
    flushSync();
    expect(screen.getByRole("heading", { level: 2 }).textContent?.trim()).toBe("Nichts gefunden");
    expect(spoken).toEqual([]);
  });

  it("a search that leaves nothing is spoken once, through the shared region", async () => {
    render(EmptyStateLive, { props: { names: ["Ada", "Grace"] } });
    flushSync();
    expect(spoken).toEqual([]);
    await fireEvent.input(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "zz" },
    });
    flushSync();
    expect(spoken).toEqual(["Nichts gefunden"]);
    // The state itself stays plain content: the words go to the shared region.
    const root = document.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("role")).toBeNull();
    // Typing on while nothing is found does not repeat the same words.
    await fireEvent.input(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "zzz" },
    });
    flushSync();
    expect(spoken).toEqual(["Nichts gefunden"]);
  });
});

describe("EmptyState — the picture follows the question", () => {
  it("a first-use page draws its own illustration with the state it illustrates", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", withIllustration: true, pose: "beleg" as const },
    });
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("data-character")).toBe("illustration");
    const own = screen.getByTestId("own-picture");
    expect(own.closest('[data-slot="empty-state-icon"]')!.hasAttribute("data-illustration")).toBe(true);
    expect([own.dataset.pose, own.dataset.variant, own.dataset.size]).toEqual(["beleg", "empty", "page"]);
  });

  it("without its own, it draws the context's default illustration", () => {
    setAuroraFallback({ ...deFallback, emptyIllustration: contextPicture });
    try {
      const { container } = render(EmptyStateTest, { props: { title: "x" } });
      const root = container.querySelector('[data-slot="empty-state"]')!;
      expect(root.getAttribute("data-character")).toBe("illustration");
      expect(screen.getByTestId("context-picture").dataset.pose).toBe("start");
    } finally {
      setAuroraFallback(deFallback);
    }
  });

  it("its own illustration wins over the context's", () => {
    setAuroraFallback({ ...deFallback, emptyIllustration: contextPicture });
    try {
      render(EmptyStateTest, { props: { title: "x", withIllustration: true } });
      expect(screen.queryByTestId("context-picture")).toBeNull();
      expect(screen.getByTestId("own-picture")).toBeTruthy();
    } finally {
      setAuroraFallback(deFallback);
    }
  });

  it("with neither, a first-use page draws no picture and keeps no gap", () => {
    const { container } = render(EmptyStateTest, { props: { title: "x", withIcon: true } });
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("data-character")).toBeNull();
    expect(container.querySelector('[data-slot="empty-state-icon"]')).toBeNull();
    expect(root.firstElementChild!.getAttribute("data-slot")).toBe("empty-state-title");
  });

  it("each character is one value: words draws nothing, tile draws the caller's icon", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", withIcon: true, character: "words" as const },
    });
    expect(container.querySelector('[data-slot="empty-state-icon"]')).toBeNull();
    cleanup();
    const { container: c2 } = render(EmptyStateTest, {
      props: { title: "x", withIcon: true, character: "tile" as const },
    });
    const tile = c2.querySelector('[data-slot="empty-state-icon"]')!;
    expect(tile.className).toContain("empty-tile");
    expect(tile.querySelector("svg circle")).not.toBeNull();
  });

  it("no-results stays quiet: the plain glyph, „Nichts gefunden“ and the reset", () => {
    const onReset = vi.fn();
    const { container } = render(EmptyStateTest, {
      props: { variant: "no-results" as const, onReset },
    });
    const root = container.querySelector('[data-slot="empty-state"]')!;
    expect(root.getAttribute("data-variant")).toBe("no-results");
    expect(root.getAttribute("data-character")).toBeNull();
    expect(screen.getByRole("heading").textContent?.trim()).toBe("Nichts gefunden");
    const reset = screen.getByRole("button", { name: "Filter zurücksetzen" });
    reset.click();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("inline is words only, and the deprecated neutral tone draws no disc", () => {
    const { container } = render(EmptyStateTest, {
      props: { title: "x", withIcon: true, size: "inline" as const },
    });
    expect(container.querySelector('[data-slot="empty-state-icon"]')).toBeNull();
    cleanup();
    const { container: c2 } = render(EmptyStateTest, {
      props: { title: "x", withIcon: true, tone: "neutral" as const },
    });
    const neutral = c2.querySelector('[data-slot="empty-state-icon"]')!;
    expect(neutral.className).not.toMatch(/bg-|rounded/);
  });
});
