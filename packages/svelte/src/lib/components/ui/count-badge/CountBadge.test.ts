import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/svelte";
import CountBadge from "./CountBadge.svelte";
import StatusPill from "../status-pill/StatusPill.svelte";
import { createRawSnippet } from "svelte";

/**
 * The count is the badge's whole text. An earlier version shipped a StatusPill
 * whose markup left a one-space text node between the leading mark and the
 * label, so the tab bar's badge read „ 3" (MobileTabBar.test.ts and the
 * aurora-shell e2e, both outside the fast lane, caught it in CI).
 */
describe("CountBadge text", () => {
  it.each([3, "9+", 12])("renders exactly %s, with no stray whitespace", (count) => {
    render(CountBadge, { props: { count, "data-testid": "cb" } });
    expect(screen.getByTestId("cb").textContent).toBe(String(count));
  });

  it("a StatusPill with every leading mark adds nothing to its label's text", () => {
    const label = createRawSnippet(() => ({ render: () => "<span>Offen</span>" }));
    for (const leading of ["dot", "none"] as const) {
      for (const tone of ["open", "neutral"] as const) {
        const { container, unmount } = render(StatusPill, {
          props: { tone, leading, children: label },
        });
        expect(container.querySelector('[data-slot="status-pill"]')?.textContent, `${tone}/${leading}`).toBe("Offen");
        unmount();
      }
    }
  });
});
