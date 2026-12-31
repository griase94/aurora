/**
 * Callout: one container in a core Tone, the tone's own icon, one
 * radius at every density, never a glow, and the deprecated tone words still
 * resolving onto the core vocabulary.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { Callout, CALLOUT_ACTION, CALLOUT_CONTAINER } from "./index.js";
import { CALLOUT_TILE_PLACE } from "./tile-place.js";
import CalloutWithAction from "./CalloutWithAction.test.svelte";

afterEach(() => cleanup());
const el = () => screen.getByTestId("callout");

describe("Callout", () => {
  // Each container's own ground: `tint` and `tile` paint the tone's tint,
  // `edge` the bare card behind the tone's edge. No tone may fall back to
  // another container's ground.
  const GROUND = {
    tint: "bg-(--tone-tint)",
    tile: "bg-(--tone-tint)",
    edge: "bg-card",
  } as const;
  const ALL_TONES = ["neutral", "open", "info", "success", "warn", "critical", "brand"] as const;
  it.each(
    (["tint", "tile", "edge"] as const).flatMap((container) =>
      ALL_TONES.map((tone) => [container, tone] as const),
    ),
  )("%s, %s: one rounded-surface container, flat, painted from the tone's tokens", (container, tone) => {
    render(Callout, { props: { tone, title: "x", subtitle: "y", container } });
    const cls = el().className.split(/\s+/);
    expect(cls).toContain("rounded-surface");
    expect(cls).toContain(GROUND[container]);
    for (const other of new Set(Object.values(GROUND)))
      if (other !== GROUND[container]) expect(cls).not.toContain(other);
    if (container === "edge") expect(cls).toContain("border-(--tone-edge)");
    expect(el().className).not.toMatch(/shadow|glow|gradient|border-l-[2-9]/);
    expect(el().getAttribute("data-tone")).toBe(tone);
    expect(el().getAttribute("data-container")).toBe(container);
  });

  it("each tone brings its icon (open its dashed ring); only neutral stays quiet", () => {
    for (const tone of ["open", "info", "success", "warn", "critical", "brand"] as const) {
      render(Callout, { props: { tone, title: "x" } });
      expect(el().querySelector('[data-slot="callout-icon"] svg'), tone).not.toBeNull();
      cleanup();
    }
    render(Callout, { props: { tone: "open", title: "x" } });
    expect(el().querySelector('[data-slot="callout-icon"] svg')?.getAttribute("class")).toContain(
      "lucide-open-ring",
    );
    cleanup();
    render(Callout, { props: { tone: "neutral", title: "x" } });
    expect(el().querySelector('[data-slot="callout-icon"]')).toBeNull();
    cleanup();
  });

  it("the tint container keeps an edge only on the loud tones (and open)", () => {
    render(Callout, { props: { tone: "info", title: "x", container: "tint" } });
    expect(el().className).toContain("border-transparent");
    cleanup();
    render(Callout, { props: { tone: "critical", title: "x", container: "tint" } });
    expect(el().className).toContain("border-(--tone-edge)");
  });

  it("with a bare glyph, a title alone centres on it; a sentence aligns to the top", () => {
    const head = () => el().querySelector('[data-slot="callout-head"]')!;
    render(Callout, { props: { tone: "info", title: "x", container: "tint" } });
    expect(head().className).toContain("items-center");
    cleanup();
    render(Callout, { props: { tone: "info", title: "x", subtitle: "y", container: "tint" } });
    expect(head().className).toContain("items-start");
  });

  it("every density shares the one radius", () => {
    for (const extra of [{ compact: true }, { slim: true }, { stage: true }]) {
      render(Callout, { props: { tone: "info", title: "x", ...extra } });
      expect(el().className).toContain("rounded-surface");
      cleanup();
    }
  });

  it("the deprecated words resolve: crit is critical (an alert), ok is success", () => {
    render(Callout, { props: { tone: "crit", title: "x" } });
    expect(el().getAttribute("data-tone")).toBe("critical");
    expect(el().getAttribute("role")).toBe("alert");
    cleanup();
    render(Callout, { props: { tone: "ok", title: "x" } });
    expect(el().getAttribute("data-tone")).toBe("success");
    expect(el().getAttribute("role")).toBe("status");
  });
});

describe("Callout: the owner's picks", () => {
  const TONES = ["neutral", "open", "info", "success", "warn", "critical", "brand"] as const;
  const head = () => el().querySelector('[data-slot="callout-head"]')!;
  const tile = () => el().querySelector('[data-slot="callout-icon"]')!;

  it("holds the tile to the text's first two lines; `middle` centres it on all of them", () => {
    expect(CALLOUT_TILE_PLACE).toBe("lead");
    render(Callout, { props: { title: "x", subtitle: "y", tilePlace: "middle" } });
    const place = () => el().querySelector('[data-slot="callout-tile-place"]');
    expect(place()).toBeNull();
    cleanup();
    render(Callout, { props: { title: "x", subtitle: "y" } });
    expect(place()!.className.split(/\s+/)).toEqual(
      expect.arrayContaining(["self-stretch", "max-h-[calc(2lh+0.125rem)]", "place-items-center"]),
    );
    expect(place()!.querySelector('[data-slot="callout-icon"]')).not.toBeNull();
    cleanup();
    // Only a tile has a place: a bare glyph sits on the first line anyway.
    render(Callout, { props: { title: "x", container: "tint" } });
    expect(place()).toBeNull();
    cleanup();
    // A compact sentence wraps too, with either icon.
    for (const container of ["tile", "tint"] as const) {
      render(Callout, { props: { title: "x", subtitle: "y", compact: true, container } });
      expect(place()!.className.split(/\s+/), container).toEqual(
        expect.arrayContaining(["self-stretch", "max-h-[2lh]", "place-items-center"]),
      );
      expect(place()!.querySelector('[data-slot="callout-icon"]'), container).not.toBeNull();
      cleanup();
      render(Callout, { props: { title: "x", compact: true, container, tilePlace: "middle" } });
      expect(place(), container).toBeNull();
      cleanup();
    }
  });

  it("ships the tile container: the tint without any edge, the icon on its tile", () => {
    expect(CALLOUT_CONTAINER).toBe("tile");
    for (const tone of TONES) {
      render(Callout, { props: { tone, title: "x", subtitle: "y" } });
      expect(el().getAttribute("data-container"), tone).toBe("tile");
      // The neutral one is a quiet surface: its edge is the look axis's, transparent by default.
      expect(el().className, tone).toContain(tone === "neutral" ? "border-(--au-quiet-edge)" : "border-transparent");
      expect(el().className, tone).not.toContain("border-(--tone-edge)");
      if (tone !== "neutral") expect(tile().className, tone).toContain("bg-(--callout-tile)");
      cleanup();
    }
  });

  it("every tone's tile is the tone at alpha over its tint, brand included", () => {
    const tileOf = (tone: (typeof TONES)[number]) => {
      render(Callout, { props: { tone, title: "x" } });
      const value = el().style.getPropertyValue("--callout-tile").trim();
      cleanup();
      return value;
    };
    expect(tileOf("info")).toBe("var(--sev-info-tile)");
    expect(tileOf("critical")).toBe("var(--sev-critical-tile)");
    // --brand-tint-hover is opaque and only 2 points deeper than the Light
    // tint: on it the tile and the tinted action vanished.
    const brand = tileOf("brand");
    expect(brand).not.toContain("--brand-tint-hover");
    expect(brand).toMatch(/color-mix\(in oklab,\s*var\(--brand-tint-source\) 15%,\s*transparent\)/);
  });

  it.each([
    ["a title alone", { title: "x" }],
    ["title and subtitle", { title: "x", subtitle: "y" }],
  ] as const)("the tile centres on the text's first two lines in every tone: %s", (_name, text) => {
    for (const tone of TONES.filter((t) => t !== "neutral")) {
      render(Callout, { props: { tone, ...text } });
      expect(head().className.split(/\s+/), tone).toContain("items-center");
      expect(head().contains(tile()), tone).toBe(true);
      cleanup();
    }
  });

  it("with actions, the tile still centres on the text's first two lines, and the actions take their own row under it", () => {
    for (const tone of TONES.filter((t) => t !== "neutral")) {
      render(CalloutWithAction, { props: { tone, title: "x", subtitle: "y" } });
      const actions = el().querySelector('[data-slot="callout-actions"]')!;
      expect(head().className.split(/\s+/), tone).toContain("items-center");
      // Not inside the head: the tile centres on title and subtitle only.
      expect(head().contains(actions), tone).toBe(false);
      expect(actions.querySelector('[data-slot="button"]'), tone).not.toBeNull();
      // The actions start under the text: a spacer as wide as the tile leads them.
      const spacer = actions.querySelector('[data-slot="callout-actions-indent"]');
      expect(spacer?.className, tone).toContain("w-8");
      cleanup();
    }
  });

  it("ships the action knob: a secondary act inside a callout wears the tone's tile", () => {
    expect(CALLOUT_ACTION).toBe("tinted");
    render(CalloutWithAction, { props: { tone: "warn", title: "x" } });
    expect(el().querySelector('[data-slot="callout-actions"]')?.getAttribute("data-action-style")).toBe("tinted");
  });

  it.each(["tinted", "ghost", "link", "outline"] as const)("actionStyle=%s reaches the actions row", (style) => {
    render(CalloutWithAction, { props: { tone: "info", title: "x", actionStyle: style } });
    expect(el().querySelector('[data-slot="callout-actions"]')?.getAttribute("data-action-style")).toBe(style);
  });
});

