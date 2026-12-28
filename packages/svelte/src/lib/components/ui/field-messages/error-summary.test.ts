/**
 * ErrorSummary and ErrorSummaryEcho (neither had a test).
 * The jump (an id and a selector target, the onJump override), the one
 * announcement per refusal, the row shape and the echo's precedence.
 */
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tick } from "svelte";
import ErrorSummary from "./ErrorSummary.svelte";
import ErrorSummaryEcho from "./ErrorSummaryEcho.svelte";

const ITEMS = [
  {
    key: "a",
    label: "Betrag",
    message: "Gib einen Betrag über 0,00 € ein.",
    target: "es-t-betrag",
  },
  {
    key: "b",
    label: "Beleg",
    message: "Häng einen Beleg an.",
    target: '[data-testid="es-t-beleg"]',
  },
];

function mountTargets(): () => void {
  const a = document.createElement("input");
  a.id = "es-t-betrag";
  const b = document.createElement("button");
  b.setAttribute("data-testid", "es-t-beleg");
  document.body.append(a, b);
  return () => {
    a.remove();
    b.remove();
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ErrorSummary", () => {
  it("renders one block link per gap: the name, then the sentence", () => {
    render(ErrorSummary, { props: { items: ITEMS } });
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    // A block link with inline spans, not an inline-flex wrap.
    expect(links[0]!.className).toMatch(/(^| )block( |$)/);
    expect(links[0]!.className).not.toContain("inline-flex");
    // 44px rows under a coarse pointer.
    expect(links[0]!.className).toContain("pointer-coarse:min-h-11");
    expect(links[0]!.textContent).toBe(
      "Betrag: Gib einen Betrag über 0,00 € ein.",
    );
    // An id target is also the href, so the list works before hydration.
    expect(links[0]!.getAttribute("href")).toBe("#es-t-betrag");
    expect(links[1]!.getAttribute("href")).toBe("#");
  });

  // While an edit forgives a smart field's problem, its row says the
  // field's neutral word in the field's neutral ink, in the same place.
  it("is a list for every screen reader, indented from the reading side", () => {
    render(ErrorSummary, { props: { items: ITEMS } });
    const list = screen.getByRole("list");
    expect(list.getAttribute("role")).toBe("list");
    expect(list.className).toMatch(/(^| )ps-6( |$)/);
    expect(list.className).not.toMatch(/(^| )pl-/);
  });

  it("shows the octagon, the field names in the critical ink and the sentences in the body ink", () => {
    const { container } = render(ErrorSummary, { props: { items: ITEMS } });
    expect(container.querySelector("h2 .lucide-octagon-alert")).not.toBeNull();
    const [row] = screen.getAllByRole("link");
    expect(row!.className).toContain("text-ink-700");
    expect(row!.querySelector("span")!.className).toContain("text-severity-critical-on-tint");
    // A hairline between two rows under a finger, where each is 44px high.
    for (const item of screen.getAllByRole("listitem"))
      expect(item.className).toContain("pointer-coarse:not-first:border-t");
  });

  it("says a quiet row in the neutral ink, its name included", () => {
    render(ErrorSummary, {
      props: {
        items: [
          { ...ITEMS[0]!, message: "Deutschland: noch 14 Stellen.", quiet: true },
          ITEMS[1]!,
        ],
      },
    });
    const [quiet, loud] = screen.getAllByRole("link");
    const sentence = quiet!.querySelector("[data-quiet]");
    expect(sentence?.textContent).toBe("Deutschland: noch 14 Stellen.");
    expect(quiet!.className).toContain("text-ink-700");
    expect(quiet!.querySelector("span")!.className).not.toContain("severity-critical");
    expect(loud!.querySelector("[data-quiet]")).toBeNull();
  });

  it("a row focuses its field, by id and by selector", async () => {
    const unmount = mountTargets();
    render(ErrorSummary, { props: { items: ITEMS } });
    await fireEvent.click(screen.getByRole("link", { name: /Betrag/ }));
    await tick();
    expect(document.activeElement?.id).toBe("es-t-betrag");
    await fireEvent.click(screen.getByRole("link", { name: /Beleg/ }));
    await tick();
    expect(document.activeElement?.getAttribute("data-testid")).toBe(
      "es-t-beleg",
    );
    unmount();
  });

  const jump = vi.fn();
  it.each([
    ["onJump", { onJump: jump }],
    ["its old name onjump", { onjump: jump }],
  ])("%s replaces the default jump", async (_, props) => {
    jump.mockClear();
    render(ErrorSummary, { props: { items: ITEMS, ...props } });
    await fireEvent.click(screen.getByRole("link", { name: /Beleg/ }));
    expect(jump).toHaveBeenCalledWith(ITEMS[1]);
  });

  it("takes no room while empty, stays a live region, and takes its class once shown", async () => {
    const view = render(ErrorSummary, {
      props: { items: [], class: "mb-4" },
    });
    const box = view.container.querySelector(
      '[data-slot="error-summary-live"]',
    )!;
    // Out of the flow, so a `gap` form gives it no row; never hidden.
    expect(box.className).toBe("pointer-events-none absolute");
    expect(box.querySelector('[role="status"]')).not.toBeNull();

    await view.rerender({ items: ITEMS, class: "mb-4" });
    expect(box.className).toBe("mb-4");

    await view.rerender({ items: [], class: "mb-4" });
    expect(box.className).toBe("pointer-events-none absolute");
  });

  it("announces once when the list appears and once per new refusal, not while a gap closes", async () => {
    vi.useFakeTimers();
    const view = render(ErrorSummary, { props: { items: [], announceKey: 0 } });
    const status = () =>
      view.container.querySelector('[data-slot="error-summary-status"]')!
        .textContent ?? "";
    // No live region around the list itself.
    expect(view.container.querySelector("[aria-live]")).toBeNull();
    expect(status()).toBe("");

    await view.rerender({ items: ITEMS, announceKey: 1 });
    await vi.advanceTimersByTimeAsync(100);
    expect(status()).toBe("2 things still need you");

    // A gap closes while someone types: nothing new is said, and the spoken
    // line empties, because its count is stale now.
    await view.rerender({ items: ITEMS.slice(0, 1), announceKey: 1 });
    await vi.advanceTimersByTimeAsync(100);
    expect(status()).toBe("");

    // The next refused submit speaks again, with the new count.
    await view.rerender({ items: ITEMS.slice(0, 1), announceKey: 2 });
    await vi.advanceTimersByTimeAsync(100);
    expect(status()).toBe("One thing still needs you");

    await view.rerender({ items: [], announceKey: 2 });
    await vi.advanceTimersByTimeAsync(100);
    expect(status()).toBe("");
  });
});

describe("ErrorSummary status line hold", () => {
  afterEach(() => vi.useRealTimers());

  it("empties 6 s after it spoke, when nothing changed", async () => {
    vi.useFakeTimers();
    const view = render(ErrorSummary, { props: { items: ITEMS, announceKey: 1 } });
    const status = () =>
      view.container.querySelector('[data-slot="error-summary-status"]')!
        .textContent ?? "";
    await vi.advanceTimersByTimeAsync(100);
    expect(status()).toBe("2 things still need you");
    await vi.advanceTimersByTimeAsync(5800);
    expect(status()).toBe("2 things still need you");
    await vi.advanceTimersByTimeAsync(200);
    expect(status()).toBe("");
  });

  it("stays empty after a gap closes within the hold", async () => {
    vi.useFakeTimers();
    const view = render(ErrorSummary, { props: { items: ITEMS, announceKey: 1 } });
    const status = () =>
      view.container.querySelector('[data-slot="error-summary-status"]')!
        .textContent ?? "";
    await vi.advanceTimersByTimeAsync(1000);
    expect(status()).toBe("2 things still need you");
    await view.rerender({ items: ITEMS.slice(0, 1), announceKey: 1 });
    await vi.advanceTimersByTimeAsync(6000);
    expect(status()).toBe("");
  });
});

describe("ErrorSummaryEcho", () => {
  it("counts what the summary lists", () => {
    render(ErrorSummaryEcho, { props: { count: 3 } });
    expect(
      screen.getByText("3 things still open, the list is at the top."),
    ).toBeTruthy();
  });

  it("a sentence of the caller's own wins over the count", () => {
    render(ErrorSummaryEcho, {
      props: { count: 3, text: "Sending failed, try again." },
    });
    expect(screen.getByText("Sending failed, try again.")).toBeTruthy();
    expect(screen.queryByText(/3 things/)).toBeNull();
  });
});
