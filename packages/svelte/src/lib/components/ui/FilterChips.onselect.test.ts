/**
 * FilterChips single mode with `onSelect`: the row hands the value to
 * its owner (a list-query controller) instead of navigating itself, and its
 * counts are grouped the German way.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import {
  AURORA_CONTEXT_KEY,
  resolveAuroraContext,
} from "./_shared/aurora-context.js";
import { memoryRouter } from "./_shared/aurora-router.js";

import FilterChips from "./FilterChips.svelte";
import { setAuroraFallback } from "./_shared/aurora-context.js";
import { deFallback } from "../../locales/de/index.js";

afterEach(cleanup);

const options = [
  { value: "", label: "Alle" },
  { value: "offen", label: "Offen", count: 1284 },
  { value: "bezahlt", label: "Bezahlt", count: 3 },
];

describe("FilterChips — onSelect", () => {
  it("calls onSelect with the value and does not navigate", async () => {
    const onSelect = vi.fn();
    const router = memoryRouter("https://x.invalid/app/mitglieder");
    render(FilterChips, {
      props: { options, active: "", onSelect, ariaLabel: "Beitrag", testIdPrefix: "filter-chip" },
      context: new Map([[AURORA_CONTEXT_KEY, resolveAuroraContext({ router })]]),
    });
    await fireEvent.click(screen.getByTestId("filter-chip-offen"));
    expect(onSelect).toHaveBeenCalledWith("offen");
    expect(router.calls).toEqual([]);
  });

  it("groups a count in thousands in the context's locale („1,284“, de-DE „1.284“)", () => {
    render(FilterChips, { props: { options, active: "", onSelect: () => {}, ariaLabel: "Beitrag", testIdPrefix: "filter-chip" } });
    expect(screen.getByTestId("filter-chip-offen").textContent).toContain("1,284");
    cleanup();
    setAuroraFallback(deFallback);
    try {
      render(FilterChips, { props: { options, active: "", onSelect: () => {}, ariaLabel: "Beitrag", testIdPrefix: "filter-chip" } });
      expect(screen.getByTestId("filter-chip-offen").textContent).toContain("1.284");
    } finally {
      setAuroraFallback();
    }
  });
});
