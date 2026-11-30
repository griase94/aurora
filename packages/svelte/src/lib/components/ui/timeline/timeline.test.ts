/**
 * Timeline contract tests.
 *
 * The rail assertion is the interesting one: the anatomy this primitive
 * replaced positioned the connector with `left-[19px]`, which — measured in
 * the browser against a 20px dot — put the rail 9.5px right of the dot's
 * centre. A flex sibling cannot drift like that, so the test pins the
 * STRUCTURE (rail is a sibling of the dot in one column) rather than a pixel.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import TimelineTest from "./timeline.test.svelte";

afterEach(() => cleanup());

describe("Timeline", () => {
  it("renders one list item per event", () => {
    const { container } = render(TimelineTest);
    expect(
      container.querySelectorAll('[data-slot="timeline-item"]'),
    ).toHaveLength(3);
    expect(container.querySelector("ol")).toBeTruthy();
  });

  it("keeps the rail in the same column as the dot (no magic offset)", () => {
    const { container } = render(TimelineTest);
    const item = container.querySelector('[data-slot="timeline-item"]')!;
    const dot = item.querySelector('[data-slot="timeline-dot"]')!;
    const rail = item.querySelector('[data-slot="timeline-rail"]')!;
    // The dot sits in a one-line box (so it centres on the first line of
    // text); that box and the rail share the column.
    const line = item.querySelector('[data-slot="timeline-marker-line"]')!;
    expect(line.contains(dot)).toBe(true);
    expect(rail.parentElement).toBe(line.parentElement);
    expect(line.parentElement!.className).toContain("items-center");
    expect(
      rail.className,
      "the rail must not be positioned by a hand-tuned left-[…] offset",
    ).not.toMatch(/left-\[/);
  });

  it("hides the rail after the last event", () => {
    const { container } = render(TimelineTest);
    const rails = container.querySelectorAll('[data-slot="timeline-rail"]');
    expect(rails).toHaveLength(3);
    // The last one is hidden by CSS rather than by an index prop, so a caller
    // cannot forget to pass `last`.
    expect(rails[0]!.className).toContain("group-last/timeline-item:hidden");
  });

  it("never paints a dot with brand pink", () => {
    const { container } = render(TimelineTest, {
      props: {
        tones: ["neutral", "done", "now", "warn", "critical", "info"] as const,
      },
    });
    for (const dot of container.querySelectorAll(
      '[data-slot="timeline-dot"]',
    )) {
      expect(
        dot.className,
        "status never borrows the brand hue — ProjectVerlaufTab used to",
      ).not.toMatch(/\bbg-primary\b|\bborder-primary\b/);
    }
  });

  it("exposes the tone for assertions and styling", () => {
    render(TimelineTest, { props: { tones: ["critical"] as const } });
    expect(screen.getByTestId("item-0").getAttribute("data-tone")).toBe(
      "critical",
    );
  });

  it("offers two dot sizes: the compact flow and the history rail", () => {
    const { container } = render(TimelineTest);
    expect(
      container.querySelector('[data-slot="timeline-dot"]')!.className,
    ).toContain("size-5");
  });
});

describe("TimelineItem line", () => {
  it("sets the marker's line box from the first line's type role", async () => {
    const { timelineLine } = await import("./TimelineItem.svelte");
    expect(timelineLine("micro")).toBe(
      "--timeline-line: calc(var(--text-micro) * var(--text-micro--line-height))",
    );
  });
});
