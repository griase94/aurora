/**
 * The status kit — StatusPill, CountBadge, Callout.
 *
 * These assert the CONTRACTS the drift broke, not the class strings:
 *  - a tone is legible to the DOM (`data-tone`), so a surface can be checked
 *    for "is festgeschrieben drawn as neutral?" without reading CSS;
 *  - the chip scale has exactly two steps and neither of them is 10px;
 *  - tones resolve to severity tokens, never to a raw palette or to an
 *    identity (`--type-*`) hue.
 *
 * The rendered-colour half of the proof (contrast in both themes) can't happen
 * in jsdom — no cascade, no color-mix. That is measured against the real app in
 * the PR body.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import { CountBadge } from "./count-badge/index.js";
import { Callout } from "./callout/index.js";
import { ProblemFlag } from "./problem-flag/index.js";
import StatusKitHarness from "./status-kit.test.svelte";
import { statusLeading } from "./status-pill/StatusPill.svelte";
import { TONES, toneIcon, type Tone } from "./_shared/tone";

afterEach(() => cleanup());

describe("StatusPill", () => {
  it("exposes its tone and size on the element", () => {
    render(StatusKitHarness, { props: { tone: "success", size: "md" } });
    const pill = screen.getByTestId("pill");
    expect(pill.getAttribute("data-tone")).toBe("success");
    expect(pill.getAttribute("data-size")).toBe("md");
    expect(pill.textContent?.trim()).toBe("bezahlt");
  });

  it("defaults to the neutral tone at the small step", () => {
    render(StatusKitHarness, {});
    const pill = screen.getByTestId("pill");
    expect(pill.getAttribute("data-tone")).toBe("neutral");
    expect(pill.getAttribute("data-size")).toBe("sm");
  });

  it("INVARIANT: every tone draws from severity tokens — no raw palette, no identity hue", () => {
    for (const tone of [
      "neutral",
      "success",
      "warn",
      "info",
      "critical",
    ] as const) {
      const { unmount } = render(StatusKitHarness, { props: { tone } });
      const cls = screen.getByTestId("pill").className;
      // The two ways a status chip has gone wrong in this codebase:
      expect(cls, `${tone} reaches for a raw Tailwind palette`).not.toMatch(
        /-(emerald|green|amber|red|rose|orange|blue|yellow|sky|teal)-\d/,
      );
      expect(cls, `${tone} borrows an identity hue`).not.toMatch(/type-/);
      unmount();
    }
  });

  it("INVARIANT: the scale has exactly two steps, on the type roles, never a pixel size", () => {
    const seen = new Set<string>();
    for (const size of ["sm", "md"] as const) {
      const { unmount } = render(StatusKitHarness, { props: { size } });
      const cls = screen.getByTestId("pill").className;
      expect(cls, `${size} spells a pixel size`).not.toMatch(/text-\[\d/);
      const m = /(?:^|\s)text-(micro|meta|body)(?:\s|$)/.exec(cls);
      expect(m?.[1], `${size} has no type role`).toBeDefined();
      seen.add(m![1]!);
      unmount();
    }
    expect([...seen].sort()).toEqual(["body", "meta"]);
  });

  it("INVARIANT: the label is weight 500, tracking 0, never uppercase", () => {
    render(StatusKitHarness, { props: { size: "md" } });
    const cls = screen.getByTestId("pill").className;
    expect(cls).toContain("font-medium");
    expect(cls).toContain("tracking-normal");
    expect(cls).not.toMatch(/uppercase|font-(semibold|bold)/);
  });
});

describe("StatusPill: open and neutral differ in shape, not only in hue", () => {
  it("an open status wears the dashed ring by default; a neutral one no mark", () => {
    render(StatusKitHarness, { props: { tone: "open" } });
    const ring = screen.getByTestId("pill").querySelector('[data-slot="status-pill-dot"]');
    expect(ring?.getAttribute("data-shape")).toBe("ring");
    // The ring is OpenRing, the one open glyph (also the Callout's icon).
    expect(ring?.querySelector('svg[data-glyph="open-ring"]')).not.toBeNull();
    cleanup();
    render(StatusKitHarness, { props: { tone: "neutral" } });
    expect(screen.getByTestId("pill").querySelector('[data-slot="status-pill-dot"]')).toBeNull();
  });

  it("with a dot leading, neutral is a filled disc and open still a ring", () => {
    render(StatusKitHarness, { props: { tone: "neutral", leading: "dot" } });
    const disc = screen.getByTestId("pill").querySelector('[data-slot="status-pill-dot"]');
    expect(disc?.tagName.toLowerCase()).toBe("span");
    expect(disc?.getAttribute("data-shape")).toBeNull();
  });

  it("an open status keeps its ring even under leading='none' (never bare, never neutral-looking)", () => {
    render(StatusKitHarness, { props: { tone: "open", leading: "none" } });
    expect(
      screen.getByTestId("pill").querySelector('[data-shape="ring"]'),
    ).not.toBeNull();
  });

  it("the open mark is the composed one, never the bare --neutral-open", () => {
    render(StatusKitHarness, { props: { tone: "open" } });
    const style = screen.getByTestId("pill").getAttribute("style") ?? "";
    expect(style).toContain("--tone-dot: color-mix(in oklab, var(--neutral-open) 75%, var(--ink-700))");
  });
});

describe("CountBadge", () => {
  it("renders the count and hides it from the accessible name by default", () => {
    render(CountBadge, { props: { count: 7 } });
    const badge = screen.getByText("7").closest('[data-slot="count-badge"]')!;
    expect(badge.getAttribute("aria-hidden")).toBe("true");
    expect(badge.getAttribute("data-variant")).toBe("tint");
  });

  it("can be announced when it is the only carrier of the number", () => {
    render(CountBadge, { props: { count: 3, decorative: false } });
    expect(
      screen.getByText("3").closest('[data-slot="count-badge"]')!.getAttribute("aria-hidden"),
    ).toBeNull();
  });

  it("grows instead of clipping: width is a minimum, not a fixed size", () => {
    render(CountBadge, { props: { count: 128 } });
    const cls = screen.getByText("128").closest('[data-slot="count-badge"]')!.className;
    expect(cls).toContain("min-w-4");
    // A bare `w-4` (not the `min-w-4`) would pin the width and clip 3 digits.
    expect(cls).not.toMatch(/(^|\s)w-4(\s|$)/);
  });
});

describe("Callout", () => {
  it("carries the tone + role=status by default", () => {
    render(Callout, { props: { tone: "brand", title: "Julia prüft" } });
    const el = screen.getByTestId("callout");
    expect(el.getAttribute("data-tone")).toBe("brand");
    expect(el.getAttribute("role")).toBe("status");
    expect(screen.getByText("Julia prüft")).toBeTruthy();
  });

  it("INVARIANT: warn + crit tones announce as role=alert", () => {
    render(Callout, { props: { tone: "warn", title: "Offline" } });
    expect(screen.getByTestId("callout").getAttribute("role")).toBe("alert");
    cleanup();
    render(Callout, { props: { tone: "crit", title: "Fehler" } });
    expect(screen.getByTestId("callout").getAttribute("role")).toBe("alert");
  });

  it("INVARIANT: the festschreibung tone is neutral, never amber", () => {
    // LockBanner is the surface this rule exists for and it renders through
    // Callout's neutral tone — so pinning the tone here pins the banner.
    render(Callout, { props: { tone: "neutral", title: "Festgeschrieben" } });
    const el = screen.getByTestId("callout");
    expect(el.getAttribute("data-tone")).toBe("neutral");
    expect(el.className).not.toMatch(/severity-warn/);
  });
});

/** What a chip's leading slot holds: the mark's kind and the tone it names. */
function leadingOf(chip: Element): string {
  const icon = chip.querySelector('[data-slot="status-pill-icon"]');
  if (icon) return `icon:${icon.getAttribute("data-mark")}`;
  const dot = chip.querySelector('[data-slot="status-pill-dot"]');
  if (dot) return dot.getAttribute("data-shape") === "ring" ? "ring" : "dot";
  return "none";
}

describe("one tone, one mark, in every wrapper", () => {
  it("statusLeading: the tone's icon, the ring for open, nothing for neutral and brand", () => {
    expect(statusLeading("success")).toBe("icon");
    expect(statusLeading("info")).toBe("icon");
    expect(statusLeading("warn")).toBe("icon");
    expect(statusLeading("critical")).toBe("icon");
    expect(statusLeading("open")).toBe("dot");
    expect(statusLeading("neutral")).toBe("none");
    expect(statusLeading("brand")).toBe("none");
    expect(statusLeading("success", "needs-someone")).toBe("none");
    expect(statusLeading("warn", "needs-someone")).toBe("icon");
  });

  it("a bare StatusPill draws the tone's own mark", () => {
    for (const tone of TONES.filter((t) => t !== "brand") as Tone[]) {
      render(StatusKitHarness, { props: { tone: tone as never } });
      const want = tone === "open" ? "ring" : tone === "neutral" ? "none" : `icon:${tone}`;
      expect(leadingOf(screen.getByTestId("pill")), tone).toBe(want);
      cleanup();
    }
    expect(toneIcon.open).toBeDefined();
  });

  it("the mark is a StatusSign of the pill's tone; only the check and the cross have a bare form", () => {
    const parts = (tone: Tone) => {
      render(StatusKitHarness, { props: { tone: tone as never } });
      const signs = [...screen.getByTestId("pill").querySelectorAll('svg[data-glyph="status-sign"]')];
      const read = signs.map((svg) => [
        svg.getAttribute("data-tone"),
        ...[...svg.querySelectorAll("[data-part]")].map((p) => p.getAttribute("data-part")),
      ]);
      cleanup();
      return read;
    };
    expect(parts("success")).toEqual([["success", "frame", "sign", "bare"]]);
    expect(parts("critical")).toEqual([["critical", "frame", "sign", "bare"]]);
    expect(parts("warn")).toEqual([["warn", "frame", "sign"]]);
    expect(parts("info")).toEqual([["info", "frame", "sign"]]);
    expect(parts("open")).toEqual([]);
    expect(parts("neutral")).toEqual([]);
  });

  it("a ProblemFlag says that something is missing: it blocks with the octagon, never with the cross of a refusal", () => {
    const parts = (tone?: "critical" | "warn" | "crit", href?: string) => {
      render(ProblemFlag, { props: { tone, href } });
      const svg = document.querySelector('[data-slot="status-pill-icon"] svg[data-glyph="status-sign"]')!;
      const read = [
        svg.getAttribute("data-tone"),
        ...[...svg.querySelectorAll("[data-part]")].map((p) => p.getAttribute("data-part")),
      ];
      cleanup();
      return read;
    };
    for (const tone of [undefined, "critical", "crit"] as const) {
      expect(parts(tone), String(tone)).toEqual(["critical", "frame", "sign"]);
      expect(parts(tone, "/fix"), String(tone)).toEqual(["critical", "frame", "sign"]);
    }
    expect(parts("warn")).toEqual(["warn", "frame", "sign"]);
  });
});
