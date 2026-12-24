// @vitest-environment node
// The foundation roles in the tokens' Tailwind theme (@aurora/tokens/tailwind.css) and the tailwind-merge contract name
// the same scales, and cn() keeps a role next to a colour.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cn } from "../utils";
import {
  RADIUS_ROLES,
  SHADOW_ROLES,
  SPACING_ROLES,
  TEXT_ROLES,
} from "./foundations.merge";

const app = readFileSync(
  join(__dirname, "../../../../tokens/src/lib/tailwind.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");
const declared = (ns: string) =>
  [...app.matchAll(new RegExp(`--${ns}-([a-z0-9-]+?)(?:--[a-z-]+)?:`, "g"))]
    .map((m) => m[1]!)
    .filter((n, i, all) => all.indexOf(n) === i);

describe("foundations.merge", () => {
  it("lists every text role the Tailwind theme declares, and no other", () => {
    expect([...TEXT_ROLES].sort()).toEqual(declared("text").sort());
  });

  it("lists the radius, shadow and spacing roles the Tailwind theme declares", () => {
    const radius = declared("radius");
    for (const r of RADIUS_ROLES) expect(radius).toContain(r);
    const shadow = declared("shadow");
    for (const r of SHADOW_ROLES) expect(shadow).toContain(r);
    const spacing = declared("spacing");
    expect([...SPACING_ROLES].sort()).toEqual(spacing.sort());
  });

  it("cn() keeps a type role beside a text colour and merges two roles", () => {
    expect(cn("text-body", "text-ink-500")).toBe("text-body text-ink-500");
    expect(cn("text-body", "text-lead")).toBe("text-lead");
    expect(cn("text-sm", "text-meta")).toBe("text-meta");
  });

  it("cn() merges radius, shadow and spacing roles with Tailwind's scale", () => {
    expect(cn("rounded-xl", "rounded-surface")).toBe("rounded-surface");
    expect(cn("shadow-sm", "shadow-elev-2")).toBe("shadow-elev-2");
    expect(cn("gap-2", "gap-stack")).toBe("gap-stack");
    expect(cn("size-4", "icon-md")).toBe("icon-md");
  });

  it("cn() lets a later size or outline override an icon role or focus-ring", () => {
    expect(cn("icon-md", "size-5")).toBe("size-5");
    expect(cn("focus-ring", "outline-none")).toBe("outline-none");
    expect(cn("outline-none", "focus-ring")).toBe("focus-ring");
    expect(cn("outline-offset-4", "focus-ring")).toBe("focus-ring");
  });

  it("cn() lets a later [background-image:…] replace an image utility, and leaves the other order alone", () => {
    const own = "[background-image:linear-gradient(red,blue)]";
    expect(cn("bg-(image:--face)", own)).toBe(own);
    expect(cn("bg-linear-to-r", own)).toBe(own);
    expect(cn("bg-card", own)).toBe(`bg-card ${own}`);
    expect(cn(own, "bg-none")).toBe(`${own} bg-none`);
    expect(cn(own, "bg-linear-to-r")).toBe(`${own} bg-linear-to-r`);
  });

  it("cn() keeps the kpi-label role against a later colour", () => {
    expect(cn("text-kpi-label", "text-primary")).toBe(
      "text-kpi-label text-primary",
    );
  });
});
