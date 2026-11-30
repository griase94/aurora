/**
 * The component page template is FIXED: header · stage · usage ·
 * variants × states · demos · rules · accessibility · known gaps · props
 * reference (last, never first) · provenance in the internal build; the
 * public build ends on one "API & usage" section that links to the Handbook
 * instead of the last three (13.11.2026: no props or history
 * chapter on both sites). Exactly one h1. Every section is present, and a
 * section with nothing to show says so explicitly (data-na) instead of
 * disappearing. An empty section is a NaRow: one quiet line that keeps its
 * place and its data-section, with no number and no heading block.
 *
 * Static half of the proof: the template source. The rendered half runs in
 * the Atlas evidence sweep, which reads data-section order off every
 * built component page.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SC = resolve(__dirname, "..", "..", "apps/docs/src/lib/kit/showcase");
const page = readFileSync(join(SC, "pages/ComponentPage.svelte"), "utf8");
const stage = readFileSync(join(SC, "stage/Stage.svelte"), "utf8");

export const ORDER = [
  "header",
  "stage",
  "usage",
  "matrix",
  "demos",
  "rules",
  "a11y",
  "gaps",
  "props",
  "provenance",
  "api",
];

describe("component page template", () => {
  it("renders its sections in the template's order", () => {
    const seen = [
      ...page.matchAll(
        /data-section="([a-z0-9]+)"|<NaRow[^>]*\bsection="([a-z0-9]+)"|<Stage\b/g,
      ),
    ].map((m) => m[1] ?? m[2] ?? "stage");
    // A section with a fallback appears twice in the source (the filled form, then its NaRow).
    const dedup = seen.filter((s, i) => s !== seen[i - 1]);
    expect(dedup).toEqual(ORDER);
  });
  it("the collapsed form keeps data-section and data-na", () => {
    const na = readFileSync(join(SC, "pages/NaRow.svelte"), "utf8");
    expect(na).toContain("data-section={section}");
    expect(na).toContain("data-na");
  });
  it("the stage section is the Stage component's own", () => {
    expect(stage).toContain('data-section="stage"');
  });
  it("has exactly one h1", () => {
    expect([...page.matchAll(/<h1\b/g)].length).toBe(1);
    expect(stage).not.toMatch(/<h1\b/);
  });
  it("optional sections fall back to a collapsed NaRow, never to nothing", () => {
    for (const s of ["matrix", "demos", "rules", "props"]) {
      expect(page, `section ${s}`).toMatch(
        new RegExp(`<NaRow[^>]*section="${s}"`),
      );
    }
  });
  it("props, known gaps and provenance are internal only; public pages link to the Handbook", () => {
    // Whitespace-insensitive: an indentation edit must not break the guard.
    // The built public page has no such chapter: design-pass.spec.ts' "public
    // build" block asserts the rendered DOM against a KIT_PUBLIC=1 build.
    const flat = page.replace(/\s+/g, " ");
    const internal = flat.search(/\{#if INTERNAL\} <!-- \d+ · Known gaps/);
    expect(internal).toBeGreaterThan(-1);
    const publicBranch = flat.indexOf('data-section="api"');
    expect(publicBranch).toBeGreaterThan(
      flat.indexOf('data-section="provenance"'),
    );
    expect(flat.slice(internal, publicBranch)).toContain("{:else if hb}");
  });
  it("the props table is last among the reference sections, never first", () => {
    expect(page.indexOf('data-section="props"')).toBeGreaterThan(
      page.indexOf('data-section="a11y"'),
    );
    expect(page.indexOf('data-section="props"')).toBeGreaterThan(
      page.indexOf("<Stage"),
    );
  });
});
