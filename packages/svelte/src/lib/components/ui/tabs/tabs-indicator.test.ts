/**
 * Tabs `indicator`: view tabs draw the underline in the selection
 * hue, so pink stays on the four places the pink budget allows; every other strip keeps
 * the brand underline.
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
