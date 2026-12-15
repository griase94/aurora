/**
 * Text checks on the overlay foundation's stylesheet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "overlay.css"), "utf8");

describe("overlay.css", () => {
  it("reads RTL from a dir attribute, never from :dir() (the build lowers it to :lang())", () => {
    expect(css).not.toMatch(/:dir\(/);
    expect(css).toContain('[dir="rtl"] [data-overlay-surface]');
    expect(css).toContain('[data-overlay-surface][dir="rtl"]');
  });
});
