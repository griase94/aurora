// @vitest-environment node
/**
 * A smart field's line on the server. The group learns of the field inside it
 * while it renders, so whatever it read before that must not stick: a line
 * that first appears when the page wakes up pushes the whole form down.
 */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Harness from "./FieldGroupRekey.test.svelte";

const html = (props: Record<string, unknown> = {}) =>
  render(Harness, { props }).body.replace(/<!--.*?-->/g, "");
const count = (body: string, needle: string) => body.split(needle).length - 1;

describe("FieldGroup with a smart field on the server", () => {
  it("draws the reserved line without a hint, with the resting row in it", () => {
    const body = html();
    expect(count(body, "data-smart-line")).toBe(1);
    expect(count(body, 'data-slot="date-field-quick"')).toBe(1);
    expect(body.indexOf('data-slot="date-field-quick"')).toBeGreaterThan(body.indexOf("data-smart-line"));
    expect(body).not.toContain('data-slot="field-after"');
  });

  it("marks the row it draws under the frame for `auto`, whose place the screen decides", () => {
    expect(html()).toMatch(/data-slot="date-field-quick"[^>]*data-pending|data-pending[^>]*data-slot="date-field-quick"/);
    expect(html({ quickAt: "line" })).not.toContain("data-pending");
  });

  it("reserves nothing for a field nobody types in, as the browser will", () => {
    expect(html({ quickAt: "calendar" })).toMatch(/data-smart-line[^>]*data-reserve="1"/);
    for (const props of [{ disabled: true }, { readonly: true }]) {
      const body = html({ quickAt: "calendar", ...props });
      expect(count(body, "data-smart-line")).toBe(1);
      expect(body).not.toContain("data-reserve");
    }
  });

  it("draws the line for a field without a resting row too", () => {
    const body = html({ quickAt: "calendar" });
    expect(count(body, "data-smart-line")).toBe(1);
    expect(body).not.toContain("date-field-quick");
  });

  it("stands the row after a hint, and after the server's error", () => {
    for (const props of [{ hint: "Wie auf dem Beleg." }, { error: "Bitte ausfüllen." }]) {
      const body = html(props);
      expect(count(body, 'data-slot="date-field-quick"')).toBe(1);
      expect(body.indexOf('data-slot="date-field-quick"')).toBeGreaterThan(body.indexOf('data-slot="field-after"'));
    }
  });
});
