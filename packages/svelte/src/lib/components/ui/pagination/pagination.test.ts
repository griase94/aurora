import { render, screen, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import Pagination from "./pagination.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

describe("ui/pagination", () => {
  it("computes range + paginates", async () => {
    const onPageChange = vi.fn();
    const { container } = render(Pagination, {
      props: { page: 2, pageSize: 50, total: 230, onPageChange },
    });
    const range = container.querySelector('[data-slot="pagination-range"]')!;
    expect(range.textContent).toMatch(/51–100\s+von\s+230/);
    expect(range.className).toContain("tabular-nums");
    await fireEvent.click(screen.getByRole("button", { name: /weiter|next/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("disables Prev on first page", () => {
    render(Pagination, {
      props: { page: 1, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    const prev = screen.getByRole("button", { name: /zurück|prev/i });
    expect(prev).toHaveProperty("disabled", true);
  });

  it("disables Next on last page", () => {
    render(Pagination, {
      props: { page: 5, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    const next = screen.getByRole("button", { name: /weiter|next/i });
    expect(next).toHaveProperty("disabled", true);
  });

  it("calls onPageChange(page - 1) on Prev click", async () => {
    const onPageChange = vi.fn();
    render(Pagination, {
      props: { page: 3, pageSize: 50, total: 230, onPageChange },
    });
    await fireEvent.click(screen.getByRole("button", { name: /zurück|prev/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders nothing when total <= pageSize", () => {
    const { container } = render(Pagination, {
      props: { page: 1, pageSize: 50, total: 30, onPageChange: vi.fn() },
    });
    expect(container.querySelector('[data-slot="pagination"]')).toBeNull();
  });

  it("names prev/next from their visible text", () => {
    render(Pagination, {
      props: { page: 2, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    expect(screen.getByRole("button", { name: /zurück|prev/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /weiter|next/i })).toBeTruthy();
  });

  it("passes class to root element", () => {
    const { container } = render(Pagination, {
      props: {
        page: 2,
        pageSize: 50,
        total: 230,
        onPageChange: vi.fn(),
        class: "test-class",
      },
    });
    expect(container.querySelector(".test-class")).toBeTruthy();
  });

  it("carries a focus-visible ring from buttonVariants", () => {
    render(Pagination, {
      props: { page: 2, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    const prev = screen.getByRole("button", { name: /zurück/i });
    expect(
      prev.className.split(/\s+/).some((c) => c.startsWith("focus-visible:")),
    ).toBe(true);
  });

  it("is reachable by focus when enabled", () => {
    render(Pagination, {
      // page 2, so neither control is disabled — a disabled button is not
      // focusable and the assertion would pass for the wrong reason.
      props: { page: 2, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    const prev = screen.getByRole("button", { name: /zurück/i });
    prev.focus();
    expect(document.activeElement).toBe(prev);
  });

  it("takes its accessible name from the text, with no aria-label left", () => {
    render(Pagination, {
      props: { page: 2, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    // Both halves belong together: the first pins the name, the second pins
    // where the name comes from. The first alone was green before this change
    // too — an `aria-label="Zurück"` sat on the raw button.
    const prev = screen.getByRole("button", { name: "Zurück" });
    expect(prev.getAttribute("aria-label")).toBeNull();
    const next = screen.getByRole("button", { name: "Weiter" });
    expect(next.getAttribute("aria-label")).toBeNull();
  });

  it("keeps the row-control canon: 44px on touch, 40px from md", () => {
    render(Pagination, {
      props: { page: 2, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    // The Button takes its height from `--au-control-h-md`; the row scope
    // re-points it to the row height (44px on touch, 40px from md).
    const prev = screen.getByRole("button", { name: "Zurück" });
    const tokens = prev.className.split(/\s+/);
    // A minimum, not a height: the label may wrap at 200 % text.
    expect(tokens).toContain("min-h-control-md");
    expect(prev.closest('[data-control-scope="row"]')).not.toBeNull();
  });
    // The trap: `min-h-11` has no md variant of its own, so without
    // `md:min-h-10` the control stays 44px at desktop.
    const tokens = screen
      .getByRole("button", { name: "Zurück" })
      .className.split(/\s+/);
    // A minimum, not a height: the label may wrap at 200 % text.
    expect(tokens).toContain("min-h-11");
    expect(tokens).toContain("md:min-h-10");
  });
});
