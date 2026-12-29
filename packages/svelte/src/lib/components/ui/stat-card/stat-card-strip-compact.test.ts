/**
 * The compact density of StatCardStrip.
 *
 * The invariant with teeth is ONE DOM: the first cut of this feature rendered
 * a compact strip and a card strip behind media queries, which put every
 * figure in the document twice. `stat-card-strip-grammar` caught it by
 * counting cards, and this file states it directly so the next hand meets the
 * rule rather than the symptom.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach } from "vitest";
import Harness from "./StatCardStripCompact.test.svelte";

afterEach(cleanup);

describe("StatCardStrip density=compact", () => {
  it("renders each card exactly ONCE — not one copy per density", () => {
    const { container } = render(Harness, { props: {} });
    expect(container.querySelectorAll('[data-slot="stat-card"]')).toHaveLength(
      3,
    );
    expect(
      screen.getAllByText(
        (_c, el) =>
          el?.classList.contains("text-figure-fit") === true &&
          el.textContent === "12,00 €",
      ),
    ).toHaveLength(1);
  });

  it("marks the container so a card can read the density off it", () => {
    render(Harness, { props: {} });
    const strip = screen.getByTestId("kpi-strip-compact");
    expect(strip.dataset["density"]).toBe("compact");
    expect(screen.getByTestId("kpi-strip-cells")).toBeTruthy();
  });

  it("applies every compact override only UNDER 34rem of the strip", () => {
    // From there the same node is a framed card again, which is why these are
    // overrides rather than a variant. A missing container variant would compact
    // the desktop strip too, and nothing else in the suite would notice.
    const { container } = render(Harness, { props: {} });
    const card = container.querySelector('[data-slot="stat-card"]')!;
    const compact = card.className
      .split(/\s+/)
      .filter((c) => c.includes("density=compact"));
    expect(compact.length).toBeGreaterThan(0);
    for (const c of compact) expect(c).toContain(":@max-[34rem]/kpis:");
  });

  it("renders no fold and no summary without `collapsible`", () => {
    render(Harness, { props: { withSummary: true } });
    expect(screen.queryByTestId("kpi-strip-summary")).toBeNull();
  });

  it("folds behind a summary row that names what it controls", async () => {
    render(Harness, { props: { collapsible: true, withSummary: true } });
    const summary = screen.getByTestId("kpi-strip-summary");
    expect(summary.getAttribute("aria-expanded")).toBe("false");
    const panelId = summary.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    expect(document.getElementById(panelId!)).toBeTruthy();
    expect(screen.getByTestId("summary-content")).toBeTruthy();

    await fireEvent.click(summary);
    expect(summary.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps a strip that is folded in the phone's form OPEN from 34rem", () => {
    // The button that would reopen it is drawn under 34rem only, so a fold at
    // every width would be a desktop strip nobody can unfold.
    render(Harness, { props: { collapsible: true, withSummary: true } });
    const panelId = screen
      .getByTestId("kpi-strip-summary")
      .getAttribute("aria-controls")!;
    const words = document.getElementById(panelId)!.className.split(/\s+/);
    expect(words).toContain("grid-rows-[1fr]");
    expect(words).toContain("@max-[34rem]/kpis:grid-rows-[0fr]");
    expect(words).toContain("@max-[34rem]/kpis:invisible");
    expect(screen.getByTestId("kpi-strip-summary").className).toMatch(/^hidden .*@max-\[34rem\]\/kpis:flex/);
  });

  it("renders the meter above the cells, and only when asked", () => {
    render(Harness, { props: { withMeter: true } });
    const meter = screen.getByTestId("meter-content");
    const cells = screen.getByTestId("kpi-strip-cells");
    expect(
      meter.compareDocumentPosition(cells) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    cleanup();
    render(Harness, { props: {} });
    expect(screen.queryByTestId("meter-content")).toBeNull();
  });

  it("the compact cells fill an odd last row too", () => {
    // The harness renders THREE cells, which is the shape the Spenden strip and
    // the Projekt-Portfolio ship: without the rule the third cell sits beside a
    // hairline-ruled empty half.
    render(Harness, { props: {} });
    const cells = screen.getByTestId("kpi-strip-cells");
    expect(cells.children).toHaveLength(3);
    expect(cells.className).toContain(
      "@max-[34rem]/kpis:[&>*:nth-child(odd):last-child]:col-span-2",
    );
  });

  it("leaves density=card exactly as it was", () => {
    render(Harness, { props: { density: "card" } });
    expect(screen.queryByTestId("kpi-strip-compact")).toBeNull();
    expect(screen.queryByTestId("kpi-strip-cells")).toBeNull();
  });
});
