/**
 * DrillLink: the one "label plus chevron" primitive. Tones that differ at
 * rest, the element that follows the props (a / button / decorative span),
 * the back form built on ChevronSlide, the kit focus ring and an accessible
 * name that is the label alone.
 *
 * happy-dom computes no layout, so colours, the 44px hit area and the nudge
 * are asserted as the rendered class attribute, never as pixels. The nudge
 * itself is ChevronSlide's and is tested there.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, vi } from "vitest";
import Harness from "./DrillLink.test.svelte";

afterEach(() => cleanup());

function root(container: HTMLElement) {
  return container.querySelector<HTMLElement>('[data-slot="drill-link"]')!;
}
function chevronWrap(container: HTMLElement) {
  return container.querySelector<HTMLElement>(
    '[data-slot="drill-link-chevron"]',
  )!;
}

describe("ui/drill-link — tones differ at rest", () => {
  it("accent (default) rests in --link-accent; hover is the nudge alone", () => {
    const { container } = render(Harness, { props: {} });
    const a = root(container);
    expect(a.dataset["tone"]).toBe("accent");
    expect(a.className).toContain(
      "text-[var(--link-accent,var(--primary-text))]",
    );
    const label = container.querySelector('[data-slot="drill-link-label"]')!;
    expect(label.className).not.toMatch(/hover/);
  });

  it("ink rests in ink-700 with a muted chevron, and its own hover changes no colour", () => {
    const { container } = render(Harness, { props: { tone: "ink" as const } });
    const a = root(container);
    expect(a.className).toContain("text-[var(--link-ink,var(--ink-700))]");
    expect(a.className).not.toContain("hover:text-ink-900");
    expect(a.className).not.toContain("--link-accent");
    const glyph = chevronWrap(container).firstElementChild!;
    expect(glyph.getAttribute("class")).toContain("text-ink-500");
  });

  it("a host row marked either way (data-chevron-host or cs-host) darkens the label and chevron with the nudge", () => {
    const HOST = "[:is([data-chevron-host],.cs-host):is(:hover,[data-hovered],:focus-visible)_&]";
    for (const tone of ["ink", "quiet"] as const) {
      const { container } = render(Harness, { props: { form: "host-span" as const, tone } });
      const row = container.querySelector<HTMLElement>('[data-testid="row"]')!;
      expect(row.hasAttribute("data-chevron-host")).toBe(true);
      expect(row.classList.contains("cs-host"), "the row uses the new hook only").toBe(false);
      const el = root(container);
      expect(el.tagName).toBe("SPAN");
      expect(el.className, `${tone}: the label follows the row`).toContain(`${HOST}:text-ink-900`);
      expect(el.className, "the legacy-only hook is gone").not.toContain("[.cs-host:hover_&]");
      if (tone === "ink") {
        const glyph = chevronWrap(container).firstElementChild!;
        expect(glyph.getAttribute("class"), "ink's muted chevron joins the label").toContain(
          `${HOST}:text-current`,
        );
      }
      cleanup();
    }
  });

  it("quiet rests in ink-500, so no two tones look alike at rest", () => {
    const rests = (["accent", "ink", "quiet"] as const).map((tone) => {
      const { container } = render(Harness, { props: { tone } });
      const m = root(container).className.match(/(?:^|\s)(text-\[var\(--link-[a-z]+,[^\s]+\])/);
      cleanup();
      return m?.[1];
    });
    expect(rests[2]).toBe("text-[var(--link-quiet,var(--ink-500))]");
    expect(new Set(rests).size).toBe(3);
  });
});

describe("ui/drill-link — element, anatomy, access", () => {
  it("href renders a link named by its label alone; the chevron is ChevronSlide, after the label", () => {
    const { container } = render(Harness, { props: {} });
    const link = screen.getByRole("link", { name: "Alle Ausgaben" });
    expect(link.getAttribute("href")).toBe("/app/ausgaben");
    // One line of text: a label that wraps keeps the chevron at its last word.
    const kids = Array.from(link.firstElementChild!.childNodes, (k) => (k as Element).getAttribute?.("data-slot")).filter(Boolean);
    expect(kids).toEqual(["drill-link-label", "drill-link-chevron"]);
    const glyph = chevronWrap(container).querySelector(".chevron-slide")!;
    expect(glyph.getAttribute("aria-hidden")).toBe("true");
    expect(glyph.getAttribute("data-dir")).toBe("right");
  });

  it("is a chevron host, so ChevronSlide's nudge and reduced-motion path apply", () => {
    const a = root(render(Harness, { props: {} }).container);
    expect(a.hasAttribute("data-chevron-host")).toBe(true);
    expect(a.className).toContain("cs-host");
  });

  it("back leads with the chevron and turns its wrapper round", () => {
    const { container } = render(Harness, { props: { back: true } });
    const a = root(container);
    expect(a.hasAttribute("data-back")).toBe(true);
    expect(a.firstElementChild!.getAttribute("data-slot")).toBe("drill-link-chevron");
    expect(chevronWrap(container).className).toContain("rotate-180");
    expect(a.textContent!.trim()).toBe("Alle Ausgaben");
  });

  it("onclick renders a button that carries aria-expanded from open", async () => {
    const onclick = vi.fn();
    const { container } = render(Harness, {
      props: { form: "button" as const, onclick, open: true, label: "Details" },
    });
    const btn = screen.getByRole("button", { name: "Details" });
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector(".chevron-slide")!.getAttribute("data-state")).toBe("open");
    await fireEvent.click(btn);
    expect(onclick).toHaveBeenCalledTimes(1);
  });

  it("neither renders a decorative span inside a host link, with no hit area of its own", () => {
    const { container } = render(Harness, { props: { form: "span" as const, label: "Ansehen" } });
    const el = root(container);
    expect(el.tagName).toBe("SPAN");
    expect(el.className).not.toContain("hit-area");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("interactive forms get the 44px hit area and the kit focus-ring outline", () => {
    const a = root(render(Harness, { props: {} }).container);
    expect(a.className).toContain("hit-area");
    expect(a.className).toContain("focus-visible:focus-ring");
    expect(a.className).not.toMatch(/ring-offset/);
  });

  it("sets its size through the text-action role, not a pixel class", () => {
    const { container } = render(Harness, { props: {} });
    const label = container.querySelector('[data-slot="drill-link-label"]')!;
    expect(label.parentElement!.className).toContain("text-action");
    expect(root(container).className).not.toMatch(/text-\[\d+px\]/);
    const css = readFileSync(resolve(process.cwd(), "packages/svelte/src/lib/styles/surfaces-chrome.css"), "utf8");
    expect(css).toMatch(/@utility text-action\s*\{[^}]*font-size:\s*var\(--action-size, 0\.8125rem\)/);
  });

  it("colours fade under reduced motion too", () => {
    const { container } = render(Harness, { props: {} });
    expect(root(container).className).not.toContain("motion-reduce:transition-none");
    const glyph = chevronWrap(container).firstElementChild!;
    expect(glyph.getAttribute("class")).toContain("motion-reduce:transition-colors");
  });

  it("answers a press with one ink step, in every tone", () => {
    for (const [tone, step] of [
      ["accent", "var(--ink-900))]"],
      ["ink", "active:text-ink-900"],
      ["quiet", "active:text-[var(--link-ink,var(--ink-700))]"],
    ] as const) {
      const a = root(render(Harness, { props: { tone } }).container);
      const pressed = a.className.split(/\s+/).filter((c) => c.startsWith("active:"));
      expect(pressed.join(" "), tone).toContain(step);
      expect(a.className).not.toMatch(/active:scale|press-scale/);
      cleanup();
    }
  });

  it("takes the inner radius", () => {
    const a = root(render(Harness, { props: {} }).container);
    expect(a.className.split(/\s+/).filter((c) => /^rounded-/.test(c))).toEqual(["rounded-inner"]);
  });

  it("stays 24px wide and high when the label folds away", () => {
    const folded = root(render(Harness, { props: { fold: true } }).container);
    expect(folded.className).toContain("@max-[520px]:min-w-6");
    expect(folded.className).toContain("@max-[520px]:min-h-6");
    cleanup();
    expect(root(render(Harness, { props: {} }).container).className).not.toMatch(/min-[wh]-6/);
  });

  it("folded, the chevron stands in the middle of its 24px, forward and back", () => {
    for (const back of [false, true]) {
      const el = root(render(Harness, { props: { fold: true, back } }).container);
      expect(el.className).toContain("@max-[520px]:justify-center");
      expect(el.className).not.toContain("justify-end");
      // The hidden label keeps no room beside the arrow.
      expect(el.className).toContain("@max-[520px]:gap-0");
      if (!back)
        expect(el.querySelector('[data-slot="drill-link-chevron"]')!.className).toContain("@max-[520px]:mx-0");
      cleanup();
    }
  });
});
