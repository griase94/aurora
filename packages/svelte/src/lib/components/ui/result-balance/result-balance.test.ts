/**
 * ResultBalance: the identity it reports on is never cut, a count reads in the
 * context's locale, two rows may carry one label, and the head icon stands on
 * the success tile.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import FileText from "@lucide/svelte/icons/file-text";
import { AURORA_CONTEXT_KEY, createAuroraContext } from "../_shared/aurora-context.js";
import { ResultBalance } from "./index.js";

afterEach(() => cleanup());

const counts = (container: HTMLElement) =>
  [...container.querySelectorAll("dd")].map((d) => d.textContent!.trim());
const ROW = { label: "Buchungen anonymisiert", icon: FileText };

describe("ResultBalance", () => {
  it("wraps the subtitle instead of cutting it", () => {
    render(ResultBalance, { props: { title: "Fertig", subtitle: "Julia Brenner", rows: [] } });
    const subtitle = screen.getByTestId("result-balance-subtitle");
    expect(subtitle.className).not.toMatch(/truncate|line-clamp/);
    expect(subtitle.parentElement!.className).toContain("[overflow-wrap:anywhere]");
  });

  it("writes a count in the context's locale", () => {
    const context = new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ locale: "de-DE" })]]);
    const { container } = render(ResultBalance, {
      props: { title: "Fertig", rows: [{ ...ROW, value: 1234567 }] },
      context,
    });
    expect(counts(container)).toEqual(["1.234.567"]);
  });

  it("takes two rows with one label", () => {
    const rows = [
      { ...ROW, value: 11 },
      { ...ROW, value: 3, tone: "skip" as const },
    ];
    const { container } = render(ResultBalance, { props: { title: "Fertig", rows } });
    expect(counts(container)).toEqual(["11", "3"]);
  });

  it("stands the head icon on the success tile, not on the card", () => {
    const { container } = render(ResultBalance, { props: { title: "Fertig", rows: [] } });
    const tile = container.querySelector("header > span")!;
    expect(tile.className).toContain("bg-(--sev-success-tile)");
    expect(tile.className).not.toContain("bg-card");
  });
});
