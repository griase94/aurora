/**
 * Tabs `indicator`: every strip draws the brand underline, view tabs too;
 * `selection` draws it in the selection hue for an app that keeps that look.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import Tabs from "./Tabs.svelte";

afterEach(cleanup);

const tabs = [
  { id: "alle", label: "Alle", href: "?" },
  { id: "offen", label: "Zu prüfen", href: "?ansicht=offen" },
];

describe("Tabs — indicator", () => {
  it("defaults to the brand underline", () => {
    const { container } = render(Tabs, { props: { tabs, value: "alle", "aria-label": "Ansichten" } });
    expect(container.innerHTML).toContain("bg-primary");
    expect(container.innerHTML).not.toContain("bg-selection");
  });

  it("draws the selection underline with indicator=selection", () => {
    const { container } = render(Tabs, {
      props: { tabs, value: "alle", "aria-label": "Ansichten", indicator: "selection" as const },
    });
    expect(container.innerHTML).toContain("bg-selection");
    expect(container.innerHTML).not.toContain("bg-primary");
  });
});
