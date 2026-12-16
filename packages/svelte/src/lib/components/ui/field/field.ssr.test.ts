// @vitest-environment node
/**
 * Field on the server: every attribute the label, the control and the line
 * need is a Field.Root prop, so the HTML is wired before any script runs.
 * The hydration parity test is `field.hydrate.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { render as renderServer } from "svelte/server";
import Harness from "./FieldHarness.test.svelte";

type Props = Record<string, unknown>;
const html = (props: Props) => renderServer(Harness, { props }).body.replace(/<!--.*?-->/g, "");

/** The value of `attr` on the first tag that matches `tag` (a tag name or a data-testid). */
function attrOf(body: string, tag: RegExp, attr: string): string | undefined {
  const head = tag.source.startsWith("<") ? tag.source : `<[^>]*${tag.source}`;
  const open = body.match(new RegExp(`${head}[^>]*>`))?.[0] ?? "";
  return new RegExp(`\\s${attr}="([^"]*)"`).exec(open)?.[1];
}
const control = /data-testid="control"/;
/** The text of each element `describedby` names, in order. */
function described(body: string, ids: string | undefined): string[] {
  return (ids ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => {
      const m = new RegExp(`<(\\w+)[^>]*\\sid="${id}"[^>]*>([\\s\\S]*?)</\\1>`).exec(body);
      expect(m, `an element with id ${id}`).toBeTruthy();
      return m![2].replace(/<[^>]+>/g, "").trim();
    });
}

describe("server HTML", () => {
  it("default id: the label's for names the control's generated id", () => {
    const body = html({});
    const id = attrOf(body, control, "id");
    expect(id).toMatch(/-control$/);
    expect(attrOf(body, /<label/, "for")).toBe(id);
    expect(attrOf(body, control, "aria-describedby")).toBeUndefined();
  });

  it("custom for: label and control share it", () => {
    const body = html({ root: { for: "amount" } });
    expect(attrOf(body, /<label/, "for")).toBe("amount");
    expect(attrOf(body, control, "id")).toBe("amount");
  });

  it("labelable={false}: a span with an id names the control", () => {
    const body = html({ control: "radio", root: { labelable: false, required: true } });
    expect(body).not.toContain("<label");
    const labelId = attrOf(body, /data-slot="field-label"/, "id");
    expect(labelId).toMatch(/-label$/);
    expect(attrOf(body, control, "aria-labelledby")).toBe(labelId);
    expect(attrOf(body, control, "aria-required")).toBe("true");
  });

  it("description: describes the control", () => {
    const body = html({ root: { description: "Gross." } });
    expect(described(body, attrOf(body, control, "aria-describedby"))).toEqual(["Gross."]);
    expect(attrOf(body, control, "aria-invalid")).toBeUndefined();
  });

  it("error: replaces the description and marks the control invalid", () => {
    const body = html({ root: { description: "Gross.", error: "Too high." } });
    expect(attrOf(body, control, "aria-invalid")).toBe("true");
    expect(described(body, attrOf(body, control, "aria-describedby"))).toEqual(["Too high."]);
    expect(body).not.toContain("Gross.");
  });

  it("a list of errors: one line each, one region describes the control", () => {
    const body = html({ root: { error: ["Too high.", "Not a number."] } });
    expect(body.match(/data-slot="field-error"/g)).toHaveLength(2);
    const [text] = described(body, attrOf(body, control, "aria-describedby"));
    expect(text).toMatch(/Too high\.[\s\S]*Not a number\./);
  });

  it("keepDescription: the description stays beside the error", () => {
    const body = html({ root: { description: "Gross.", error: "Too high.", keepDescription: true } });
    expect(described(body, attrOf(body, control, "aria-describedby"))).toEqual(["Gross.", "Too high."]);
  });

  it("a Fieldset with an error: the fieldset is described and the Field is disabled with it", () => {
    const body = html({ fieldset: { error: "Choose one.", disabled: true } });
    expect(described(body, attrOf(body, /<fieldset/, "aria-describedby"))).toEqual(["Choose one."]);
    expect(attrOf(body, /data-testid="field"/, "data-disabled")).toBe("");
    expect(body).toMatch(/<input[^>]*\sdisabled/);
  });

  it("a Fieldset without a Legend renders its line, so describedby names what is there", () => {
    const body = html({ fieldset: { legend: false, description: "Where we send it." } });
    expect(described(body, attrOf(body, /<fieldset/, "aria-describedby"))).toEqual(["Where we send it."]);
  });
});
