/**
 * Guards for the compact phone row (row-phone.css) that no measured layout
 * shows. What the row looks like is measured in
 * apps/docs/tests/kit/phone-row.spec.ts; this is the fast lane.
 *
 * - whether a list has a menu is asked once, by the list: a `:has()` on the
 *   list with the rows behind it restyles every row for every changed text,
 * - the rows read the answer.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "row-phone.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\( /g, "(")
  .replace(/ \)/g, ")");
const LISTS =
  ':is([data-slot="entity-list"], [data-row-fit-host], [data-ledger])';

describe("the action's column of a compact list", () => {
  it("is asked for once, with the list as the rule's subject", () => {
    const rules = css.split(LISTS).slice(1);
    expect(rules).toHaveLength(1);
    const selector = rules[0]!.slice(0, rules[0]!.indexOf("{")).trim();
    expect(selector).toBe(
      ':has([data-slot="entity-row-grid"]:not([data-row-head]) > [data-slot="entity-row-act"]:not([data-chevron-only]))',
    );
    expect(rules[0]).toMatch(/^[^{]*\{ --_row-act: 2\.5rem; \}/);
    // Inside the container query it would ask the list's own container.
    expect(css.indexOf(LISTS)).toBeLessThan(css.indexOf("@container"));
  });

  it("is read by the row's columns", () => {
    expect(css).toContain(
      "grid-template-columns: auto minmax(0, 1fr) minmax(var(--_row-act, auto), auto);",
    );
  });
});
