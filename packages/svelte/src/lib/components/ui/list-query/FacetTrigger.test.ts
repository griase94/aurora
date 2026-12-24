/**
 * FacetTrigger: a facet's pill, which names its state in its accessible name.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import FacetTrigger from "./FacetTrigger.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

describe("FacetTrigger", () => {
  it("at rest: „Status. Filter setzen“, a popover trigger, no remove button", () => {
    render(FacetTrigger, { props: { facetKey: "status", label: "Status" } });
    const t = screen.getByTestId("list-query-trigger-status");
    expect(t.getAttribute("aria-label")).toBe("Status. Filter setzen");
    expect(t.getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.queryByTestId("list-query-trigger-status-clear")).toBeNull();
  });

  it("active: names the value and offers its own remove button", () => {
    const onClear = vi.fn();
    render(FacetTrigger, {
      props: { facetKey: "status", label: "Status", value: "Offen", active: true, onClear },
    });
    expect(screen.getByTestId("list-query-trigger-status").getAttribute("aria-label")).toBe(
      "Status: Offen. Filter ändern",
    );
    const clear = screen.getByTestId("list-query-trigger-status-clear");
    expect(clear.getAttribute("aria-label")).toBe("Status-Filter entfernen");
    clear.click();
    expect(onClear).toHaveBeenCalledOnce();
  });

  it("paints the active tone only while active", () => {
    const { container, unmount } = render(FacetTrigger, {
      props: { facetKey: "s", label: "Status", value: "Offen", active: true, tone: "b" as const },
    });
    expect(container.innerHTML).toContain("var(--au-primary-tint)");
    unmount();
    const off = render(FacetTrigger, { props: { facetKey: "s", label: "Status", tone: "b" as const } });
    expect(off.container.innerHTML).not.toContain("var(--au-primary-tint)");
  });

  it("tone b takes a chosen pill's ground, ink and ring where the chosen pills are a tint", () => {
    const { container } = render(FacetTrigger, {
      props: { facetKey: "s", label: "Status", value: "Offen", tone: "b" as const },
    });
    const capsule = container.querySelector('[data-tone="b"] > span')!.className;
    for (const part of [
      "_var(--au-chosen-fill),var(--au-selected-tint))]",
      "text-(--au-selected-text)",
      "hover:shadow-(--au-pill-on-ring-hover)",
      "shadow-(--au-pill-on-ring)",
    ])
      expect(capsule).toContain(part);
  });
});
