/** ProblemFlag: a flag that leads somewhere shows it at rest, and its text stays the caller's. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { ProblemFlag } from "./index.js";

afterEach(() => cleanup());

const children = createRawSnippet(() => ({ render: () => "<span>Keine IBAN</span>" }));
const chevron = () => screen.getByTestId("problem-flag").querySelector(".lucide-chevron-right");

describe("ProblemFlag", () => {
  it("ends in a chevron that points along the text, only with an href", () => {
    render(ProblemFlag, { props: { children, href: "#fix" } });
    expect(chevron()?.getAttribute("aria-hidden")).toBe("true");
    expect(chevron()?.getAttribute("class")).toContain("rtl:-scale-x-100");
    expect(screen.getByRole("link", { name: "Keine IBAN" }).textContent!.trim()).toBe("Keine IBAN");
    cleanup();
    render(ProblemFlag, { props: { children } });
    expect(chevron()).toBeNull();
  });

  it("keeps a card's corner when its text takes two lines", () => {
    for (const href of ["#fix", null]) {
      const { container } = render(ProblemFlag, { props: { children, href } });
      const pill = container.querySelector('[data-slot="status-pill"]')!;
      expect(pill.className).not.toContain("rounded-full");
      expect(pill.className).toContain("rounded-[0.875rem]");
      cleanup();
    }
  });
});
