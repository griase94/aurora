import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ChevronSlide from "./ChevronSlide.svelte";

afterEach(() => cleanup());

const chevron = () => document.querySelector<HTMLElement>('[data-slot="chevron-slide"]')!;
const classes = () => chevron().className.split(/\s+/);

describe("ChevronSlide", () => {
  it("is decorative: aria-hidden, with no focusable part", () => {
    render(ChevronSlide);
    expect(chevron().getAttribute("aria-hidden")).toBe("true");
    expect(chevron().querySelector("[tabindex], a, button")).toBeNull();
  });

  it.each([
    { dir: "right", open: false, has: [], lacks: ["rotate-90", "rotate-180"] },
    { dir: "right", open: true, has: ["rotate-90", "rtl:-rotate-90"], lacks: ["rotate-180"] },
    { dir: "down", open: false, has: [], lacks: ["rotate-90", "rotate-180"] },
    { dir: "down", open: true, has: ["rotate-180"], lacks: ["rotate-90"] },
  ] as const)("dir=$dir open=$open rotates as a disclosure", ({ dir, open, has, lacks }) => {
    render(ChevronSlide, { props: { dir, open } });
    expect(chevron().dataset["dir"]).toBe(dir);
    expect(chevron().dataset["state"]).toBe(open ? "open" : "rest");
    for (const c of has) expect(classes()).toContain(c);
    for (const c of lacks) expect(classes()).not.toContain(c);
  });

  it("mirrors a right chevron under RTL, never a down one", async () => {
    const { rerender } = render(ChevronSlide, { props: { dir: "right" } });
    expect(classes()).toContain("rtl:-scale-x-100");
    await rerender({ dir: "down" });
    expect(classes()).not.toContain("rtl:-scale-x-100");
  });

  it("reduced motion: no transition and the nudge is pinned to 0 on the chevron itself", () => {
    render(ChevronSlide);
    expect(classes()).toContain("motion-reduce:transition-none");
    expect(classes()).toContain("motion-reduce:[--chevron-nudge:0px]");
  });

  it("sizes through the tv variant, and a size class still wins", async () => {
    const { rerender } = render(ChevronSlide, { props: { size: "lg" } });
    expect(classes()).toContain("size-5");
    await rerender({ size: "lg", class: "size-3" });
    expect(classes()).toContain("size-3");
    expect(classes()).not.toContain("size-5");
  });

  it("reads its host through --chevron-nudge and a data hook, never a utility class name", () => {
    const src = readFileSync(join(__dirname, "ChevronSlide.svelte"), "utf8");
    const style = src.slice(src.indexOf("<style>"));
    expect(style).toMatch(/\[data-chevron-host\]/);
    expect(style).toMatch(/var\(--chevron-nudge, 0px\)/);
    expect(style).not.toMatch(/\.lift\b/);
  });
});

describe("ChevronSlide under a press", () => {
  it("nudges while its host is pressed, outside the hover query, and not on an off host", () => {
    const src = readFileSync(join(__dirname, "ChevronSlide.svelte"), "utf8");
    const rule = src.match(/:global\(:is\(\[data-chevron-host\], \.cs-host\):is\(:active, \[data-pressed\]\):not\(.*\{\s*--chevron-nudge: 2px;/);
    expect(rule?.[0]).toContain('[aria-disabled="true"]');
    const hover = src.slice(src.indexOf("@media (hover: hover)"), src.indexOf(":focus-visible, :has"));
    expect(hover).not.toContain(":active");
  });
});
