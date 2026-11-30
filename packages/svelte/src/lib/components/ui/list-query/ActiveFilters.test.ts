/**
 * ActiveFilters: a flag's chip reads as its statement („Beleg fehlt“),
 * never „Beleg fehlt ja“.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import ActiveFilters from "./ActiveFilters.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

describe("ActiveFilters", () => {
  it("a flag's chip is its label alone, and its remove button says so", () => {
    render(ActiveFilters, {
      props: {
        items: [
          { key: "belegFehlt", label: "Beleg fehlt", value: "", full: "Beleg fehlt", flag: true },
          { key: "status", label: "Status", value: "Offen", full: "Status: Offen" },
          // An enum whose option reads „ja“ is no flag: it keeps its value.
          { key: "bescheinigt", label: "Bescheinigt", value: "ja", full: "Bescheinigt: ja" },
        ],
        onRemove: () => {},
        onReset: () => {},
      },
    });
    const flag = screen.getByTestId("list-query-chip-belegFehlt");
    expect(flag.textContent?.replace(/\s+/g, " ").trim()).toBe("Beleg fehlt");
    expect(flag.querySelector("button")?.getAttribute("aria-label")).toBe("Beleg fehlt entfernen");
    const status = screen.getByTestId("list-query-chip-status");
    expect(status.textContent?.replace(/\s+/g, " ").trim()).toBe("Status Offen");
    const enumJa = screen.getByTestId("list-query-chip-bescheinigt");
    expect(enumJa.textContent?.replace(/\s+/g, " ").trim()).toBe("Bescheinigt ja");
  });

  it("„Alle zurücksetzen“ spends its padding outside the chip column", () => {
    render(ActiveFilters, {
      props: {
        items: [
          { key: "a", label: "A", value: "1", full: "A: 1" },
          { key: "b", label: "B", value: "2", full: "B: 2" },
        ],
        onRemove: () => {},
        onReset: () => {},
      },
    });
    expect(screen.getByText("Alle zurücksetzen").className).toContain("-ms-2");
  });
});
