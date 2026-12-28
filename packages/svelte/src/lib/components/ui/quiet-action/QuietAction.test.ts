/**
 * QuietAction: verb + chevron. Element choice follows the props (a / button /
 * decorative span), the verb stays in the accessible name when folded, and
 * the chevron is decorative.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { QuietAction } from "./index.js";

afterEach(() => cleanup());

describe("QuietAction", () => {
  it("renders a link when given href, named by its verb", () => {
    render(QuietAction, { props: { label: "Ansehen", href: "/app/inbox" } });
    const link = screen.getByRole("link", { name: "Ansehen" });
    expect(link.getAttribute("href")).toBe("/app/inbox");
    expect(link.className).toContain("cs-host");
    expect(link.dataset.slot).toBe("quiet-action");
  });

  it("renders a button when given onclick, and calls it", async () => {
    const onclick = vi.fn();
    render(QuietAction, { props: { label: "Mehr zeigen", onclick } });
    const btn = screen.getByRole("button", { name: "Mehr zeigen" });
    expect(btn.getAttribute("type")).toBe("button");
    await fireEvent.click(btn);
    expect(onclick).toHaveBeenCalledTimes(1);
  });

  it("is a decorative span inside a host link (no nested interactive)", () => {
    const { container } = render(QuietAction, { props: { label: "Prüfen" } });
    expect(container.querySelector("a, button")).toBeNull();
    expect(container.querySelector('[data-slot="quiet-action"]')?.tagName).toBe("SPAN");
  });

  it("is a DrillLink preset: DrillLink's hit area on the interactive forms only, no private copy", () => {
    const { container, unmount } = render(QuietAction, { props: { label: "x", href: "#" } });
    const a = container.querySelector("a")!;
    expect(a.dataset.slot).toBe("quiet-action");
    expect(a.hasAttribute("data-chevron-host")).toBe(true);
    expect(a.className).toContain("hit-area");
    // Round 2 carried its own always-on ::after hit area.
    expect(a.className).not.toMatch(/after:h-11|after:inset-x/);
    unmount();
    const r2 = render(QuietAction, { props: { label: "x" } });
    expect(r2.container.querySelector("span[data-slot=quiet-action]")!.className).not.toContain(
      "before:min-h-11",
    );
  });

  it("type comes from the text-action role, not an arbitrary 13px", () => {
    const { container } = render(QuietAction, { props: { label: "x", href: "#" } });
    const label = container.querySelector('[data-slot="drill-link-label"]')!;
    expect(label.parentElement!.className).toContain("text-action");
    expect(container.innerHTML).not.toContain("text-[13px]");
  });

  it("tone ink is the default; primary is an alias of accent", () => {
    const { container, unmount } = render(QuietAction, { props: { label: "x", href: "#" } });
    expect(container.querySelector("a")!.dataset.tone).toBe("ink");
    unmount();
    const r2 = render(QuietAction, { props: { label: "x", href: "#", tone: "primary" } });
    expect(r2.container.querySelector("a")!.dataset.tone).toBe("accent");
  });

  it("fold hides the verb visually below 520px but keeps it in the name", () => {
    render(QuietAction, { props: { label: "Zur Werkstatt", href: "#", fold: true } });
    const label = document.querySelector('[data-slot="drill-link-label"]')!;
    expect(label.className).toContain("@max-[520px]:sr-only");
    expect(screen.getByRole("link", { name: "Zur Werkstatt" })).toBeTruthy();
  });

  it("the chevron is aria-hidden and turns when open", () => {
    const { container } = render(QuietAction, { props: { label: "x", open: true } });
    const chev = container.querySelector('[data-slot="chevron-slide"]')!;
    expect(chev.getAttribute("aria-hidden")).toBe("true");
    expect(chev.getAttribute("data-state")).toBe("open");
    expect(chev.className).toContain("rotate-90");
  });

  it("the button form exposes open as aria-expanded", async () => {
    const onclick = vi.fn();
    const { rerender } = render(QuietAction, { props: { label: "Mehr", onclick, open: false } });
    const btn = screen.getByRole("button", { name: "Mehr" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    await rerender({ label: "Mehr", onclick, open: true });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("no aria-expanded when open is unset, nor on a link or a decorative span", () => {
    render(QuietAction, { props: { label: "Btn", onclick: vi.fn() } });
    render(QuietAction, { props: { label: "Link", href: "/x", open: true } });
    const { container } = render(QuietAction, { props: { label: "Deko", open: true } });
    expect(screen.getByRole("button", { name: "Btn" }).hasAttribute("aria-expanded")).toBe(false);
    expect(screen.getByRole("link", { name: "Link" }).hasAttribute("aria-expanded")).toBe(false);
    expect(container.querySelector("span[data-slot=quiet-action]")!.hasAttribute("aria-expanded")).toBe(false);
  });
});
