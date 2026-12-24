// @vitest-environment node
/** DateRangeField on the server: both days are in the page before it wakes up. */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Harness from "./date-range-field.test.svelte";

const html = (pair: Record<string, unknown> = {}) =>
  render(Harness, {
    props: { start: { from: "2026-10-05", to: "2026-10-09" }, pair },
  }).body.replace(/<!--.*?-->/g, "");
const input = (body: string, id: string) =>
  [...body.matchAll(/<input[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => tag.includes(`id="${id}"`));

describe("DateRangeField on the server", () => {
  it("draws both fields with their days, under their names", () => {
    const body = html({ fromName: "arrival", toName: "departure" });
    for (const [half, name, day] of [
      ["from", "arrival", "05/10/2026"],
      ["to", "departure", "09/10/2026"],
    ]) {
      const tags = input(body, `stay-${half}`);
      expect(tags).toHaveLength(1);
      expect(tags[0]).toContain(`name="${name}"`);
      expect(tags[0]).toContain(`value="${day}"`);
      expect(body).toContain(`for="stay-${half}"`);
    }
  });

  it("draws the ready periods, and marks the one the fields hold", () => {
    const pressed = [
      ...html({
        presets: [
          "last-month",
          { label: "Camp", from: "2026-10-05", to: "2026-10-09" },
        ],
      }).matchAll(/aria-pressed="(true|false)"/g),
    ].map((m) => m[1]);
    expect(pressed).toEqual(["false", "true"]);
  });
});
