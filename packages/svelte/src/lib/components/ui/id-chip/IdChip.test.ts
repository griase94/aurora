import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import IdChip from "./IdChip.svelte";

afterEach(() => cleanup());

describe("IdChip", () => {
  it("renders the identifier value", () => {
    render(IdChip, { props: { value: "B-2026-014" } });
    const chip = screen.getByTestId("id-chip");
    expect(chip.textContent).toContain("B-2026-014");
    expect(chip.className).toContain("id-chip");
    expect(chip.classList.contains("pending")).toBe(false);
  });

  it("is plain text-id: no fill, no border, never a status colour", () => {
    render(IdChip, { props: { value: "AUS-2026-0042" } });
    const chip = screen.getByTestId("id-chip");
    expect(chip.getAttribute("data-intent")).toBe("identifier");
    expect(chip.className).toContain("text-id");
    expect(chip.className).toContain("bg-transparent");
    expect(chip.className).toContain("text-ink-500");
    expect(chip.className).not.toMatch(/font-(semibold|bold)|tracking-\[/);
  });

  it("pending renders the placeholder with dashed/muted styling", () => {
    render(IdChip, { props: { value: "B-2026-…", pending: true } });
    const chip = screen.getByTestId("id-chip");
    expect(chip.textContent).toContain("B-2026-…");
    // pending is a dashed underline on the same ink — never a status colour,
    // never a paler grey that would fail 4.5:1
    expect(chip.classList.contains("pending")).toBe(true);
    expect(chip.className).toContain("decoration-dashed");
    // The decoration sits on the label (the truncating block), where it is
    // painted; on the root it never reached the text.
    expect(chip.className).toContain("[&_[data-slot=status-pill-label]]:underline");
    expect(chip.querySelector('[data-slot="status-pill-label"]')?.textContent).toBe("B-2026-…");
  });

  it("is 12/500 at every size: the identifier intent pins text-meta", () => {
    render(IdChip, { props: { value: "AUS-2026-0042" } });
    expect(screen.getByTestId("id-chip").className).toMatch(/\btext-meta\b/);
  });
});
