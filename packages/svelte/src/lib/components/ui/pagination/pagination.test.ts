import { render, screen, fireEvent, cleanup } from "@testing-library/svelte";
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

  it("shows the last page's range for a page past the end, and leads back to it", async () => {
    const onPageChange = vi.fn();
    const { container } = render(Pagination, {
      props: { page: 5, pageSize: 50, total: 118, onPageChange },
    });
    const range = container.querySelector('[data-slot="pagination-range"]')!;
    expect(range.textContent).toMatch(/101–118\s+von\s+118/);
    expect(screen.getByRole("button", { name: "Weiter" })).toHaveProperty(
      "disabled",
      true,
    );
    await fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("stays while the page is past the only one, so there is a way back", async () => {
    const onPageChange = vi.fn();
    render(Pagination, {
      props: { page: 3, pageSize: 50, total: 30, onPageChange },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    cleanup();
    // Nothing found: that is the empty state's to say.
    const { container } = render(Pagination, {
      props: { page: 3, pageSize: 50, total: 0, onPageChange },
    });
    expect(container.querySelector('[data-slot="pagination"]')).toBeNull();
  });

  it("hands focus to the other button when a press reaches an end", async () => {
    const props = { page: 2, pageSize: 50, total: 150, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    const prev = screen.getByRole("button", { name: "Zurück" });
    next.focus();
    await fireEvent.click(next);
    await rerender({ ...props, page: 3 });
    expect(document.activeElement).toBe(prev);
    await fireEvent.click(prev);
    await rerender({ ...props, page: 2 });
    // Not at an end: focus stays where it is.
    expect(document.activeElement).toBe(prev);
    await fireEvent.click(prev);
    await rerender({ ...props, page: 1 });
    expect(document.activeElement).toBe(next);
  });

  it("leaves focus alone when the person has moved on", async () => {
    const elsewhere = document.createElement("button");
    document.body.append(elsewhere);
    const props = { page: 2, pageSize: 50, total: 150, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    next.focus();
    await fireEvent.click(next);
    elsewhere.focus();
    await rerender({ ...props, page: 3 });
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });

  it("moves no focus for a page turn nobody pressed for", async () => {
    const props = { page: 2, pageSize: 50, total: 150, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    const prev = screen.getByRole("button", { name: "Zurück" });
    next.focus();
    await rerender({ ...props, page: 3 });
    expect(document.activeElement).not.toBe(prev);
    await rerender({ ...props });
    next.focus();
    next.blur();
    await rerender({ ...props, page: 3 });
    expect(document.activeElement).toBe(document.body);
  });

  it("drops its claim once the page has turned, at an end or not", async () => {
    const props = { page: 2, pageSize: 50, total: 250, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    next.focus();
    await fireEvent.click(next);
    await rerender({ ...props, page: 3 });
    next.blur();
    // The list shrinks later: page 3 is now the last one.
    await rerender({ ...props, page: 3, total: 150 });
    expect(document.activeElement).toBe(document.body);
  });

  it("drops its claim when the person leaves before the page arrives", async () => {
    const props = { page: 2, pageSize: 50, total: 150, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    next.focus();
    await fireEvent.click(next);
    next.blur();
    await rerender({ ...props, page: 3 });
    expect(document.activeElement).toBe(document.body);
  });

  it("swallows a held Enter on the button that was just handed focus", async () => {
    const props = { page: 2, pageSize: 50, total: 150, onPageChange: vi.fn() };
    const { rerender } = render(Pagination, { props });
    const next = screen.getByRole("button", { name: "Weiter" });
    const prev = screen.getByRole("button", { name: "Zurück" });
    const repeat = { key: "Enter", repeat: true };
    next.focus();
    // Held on the button that is paging, Enter keeps its default.
    expect(await fireEvent.keyDown(next, repeat)).toBe(true);
    await fireEvent.click(next);
    await rerender({ ...props, page: 3 });
    expect(await fireEvent.keyDown(prev, repeat)).toBe(false);
    await fireEvent.keyUp(prev, { key: "Enter" });
    expect(await fireEvent.keyDown(prev, repeat)).toBe(true);
  });

  it.each([0, -3])("asks for page 2 from Next on page %i", async (page) => {
    const onPageChange = vi.fn();
    render(Pagination, {
      props: { page, pageSize: 50, total: 150, onPageChange },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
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
});
