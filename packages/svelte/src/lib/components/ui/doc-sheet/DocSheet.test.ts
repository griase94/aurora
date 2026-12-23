import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import DocSheet from "./DocSheet.svelte";

afterEach(() => cleanup());

describe("DocSheet", () => {
  it("renders eyebrow, title and subtitle", () => {
    render(DocSheet, {
      props: {
        eyebrow: "Zuwendungsbestätigung",
        title: "Bestätigung über Geldzuwendungen",
        subtitle: "im Sinne des § 10b EStG",
      },
    });
    expect(screen.getByText("Zuwendungsbestätigung")).toBeTruthy();
    expect(screen.getByText("Bestätigung über Geldzuwendungen")).toBeTruthy();
    expect(screen.getByText("im Sinne des § 10b EStG")).toBeTruthy();
  });

  it("invariant: is a fixed-light physical sheet (does NOT invert in dark)", () => {
    render(DocSheet, { props: { title: "Beleg" } });
    const sheet = screen.getByTestId("doc-sheet");
    // marks itself as a non-inverting paper surface + carries color-scheme:light
    expect(sheet.getAttribute("data-paper")).toBe("fixed-light");
    expect(sheet.className).toContain("doc-sheet");
    // it must NOT use the inverting theme surface tokens for its paper
    expect(sheet.className).not.toContain("bg-card");
    expect(sheet.className).not.toContain("bg-background");
  });

  it("has its edge from the elevation step: without it a white sheet vanishes on a white page", () => {
    render(DocSheet, { props: { title: "Receipt" } });
    expect(screen.getByTestId("doc-sheet").classList).toContain("shadow-elev-1");
  });

  it("the title is a heading of the level the caller names, a paragraph without one", async () => {
    const { rerender } = render(DocSheet, { props: { title: "Annual report" } });
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("Annual report").tagName).toBe("P");
    await rerender({ title: "Annual report", headingLevel: 3 });
    expect(screen.getByRole("heading", { level: 3, name: "Annual report" })).toBeTruthy();
  });

  it("spreads attributes, binds the root and merges class", () => {
    render(DocSheet, {
      props: { title: "Receipt", "data-testid": "receipt", "aria-label": "Preview", role: "group", class: "mt-4" },
    });
    const sheet = screen.getByRole("group", { name: "Preview" });
    expect(sheet.getAttribute("data-testid")).toBe("receipt");
    expect(sheet.getAttribute("data-slot")).toBe("doc-sheet");
    expect(sheet.className).toContain("mt-4");
  });
});
