/** Select's `size` and `width`: Input's two props, with the chevron on the field's edge. */
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { Select, type SelectProps } from "./index.js";
import { fieldWidthKnob } from "../_shared/control-size.js";

afterEach(() => cleanup());

const children = createRawSnippet(() => ({ render: () => `<option value="a">Alpha</option>` }));

function parts(props: Partial<SelectProps> = {}) {
  cleanup();
  const { container } = render(Select, { props: { "aria-label": "Kind", children, ...props } });
  const select = container.querySelector<HTMLSelectElement>("select")!;
  return { select, wrap: select.parentElement!, chevron: container.querySelector("svg")! };
}
const has = (el: Element, ...names: string[]) =>
  expect((el.getAttribute("class") ?? "").split(/\s+/)).toEqual(expect.arrayContaining(names));

describe("Select size", () => {
  it("is md without a size, as every field", () => {
    const { select, chevron } = parts();
    expect(select.dataset["size"]).toBe("md");
    has(select, "h-control-md", "pe-[min(2.25rem,36px)]", "rounded-control");
    has(select, "aria-invalid:pe-[calc(min(2.25rem,36px)+1.5rem)]");
    has(chevron, "end-[min(0.75rem,12px)]", "size-[min(1rem,16px)]");
  });

  it.each([
    ["sm", "pe-[min(2.125rem,34px)]", "end-[min(0.625rem,10px)]", "size-[min(1rem,16px)]"],
    ["lg", "pe-[min(2.75rem,44px)]", "end-[min(1rem,16px)]", "size-[min(1.25rem,20px)]"],
    ["xl", "pe-[min(3.25rem,52px)]", "end-[min(1.25rem,20px)]", "size-[min(1.5rem,24px)]"],
  ] as const)("%s sets the height, the room at the end and the chevron", (size, room, end, icon) => {
    const { select, chevron } = parts({ size });
    expect(select.dataset["size"]).toBe(size);
    has(select, `h-control-${size}`, `min-h-[calc(var(--au-control-h-${size})*var(--field-box,1))]`, room);
    // The default's height, type and room are replaced, not left beside it.
    expect(select.className).not.toMatch(/control-h-md|h-control-md|text-lead|(^| )pe-\[min\(2\.25rem,36px\)\]/);
    has(chevron, end, icon);
  });

  it.each([
    ["sm", "min(2.125rem,34px)", "1rem", "1.5rem"],
    ["md", "min(2.25rem,36px)", "1rem", "1.5rem"],
    ["lg", "min(2.75rem,44px)", "1.25rem", "1.75rem"],
    ["xl", "min(3.25rem,52px)", "1.5rem", "2rem"],
  ] as const)("%s: the alert icon has the chevron's size and clears it and the text", (size, end, icon, room) => {
    const { select } = parts({ size, "aria-invalid": true });
    has(select, `aria-invalid:bg-position-[right_${end}_center]`, `aria-invalid:bg-size-[${icon}]`, `aria-invalid:pe-[calc(${end}+${room})]`);
    expect(select.className.match(/(^| )aria-invalid:bg-size-/g)).toHaveLength(1);
  });

  it.each([
    ["sm", "0.625rem", "2.125rem"],
    ["md", "0.75rem", "2.25rem"],
    ["lg", "1rem", "2.5rem"],
    ["xl", "1.25rem", "2.75rem"],
  ] as const)("%s, read-only: the lock and its room stand at the size's inset", (size, inset, room) => {
    const { select, wrap } = parts({ size, readonly: true });
    has(wrap.querySelector('[data-slot="field-lock"]')!, `end-[calc(${inset}+1px)]`);
    expect(select.className).toContain(`pe-[calc(${room}*var(--au-readonly-lock,1)_+_${inset}*`);
  });

  it.each([
    ["lg", "1rem", "1.25rem"],
    ["xl", "1.25rem", "1.5rem"],
  ] as const)("%s, read-only and invalid: the alert icon takes the chevron's place at its size", (size, inset, icon) => {
    const { select, wrap } = parts({ size, readonly: true, "aria-invalid": true });
    expect(wrap.querySelector("svg")).toBeNull();
    has(select, `aria-invalid:bg-position-[right_${inset}_center]`, `aria-invalid:bg-size-[${icon}]`);
  });

  it("never reaches the native attribute, which would open a list box", () => {
    expect(parts({ size: "lg" }).select.hasAttribute("size")).toBe(false);
  });
});

describe("Select width", () => {
  it("sets --au-field-width on the wrapper, so field and chevron narrow together", () => {
    const { select, wrap, chevron } = parts({ width: "sm" });
    expect(wrap.style.getPropertyValue("--au-field-width")).toBe(fieldWidthKnob("sm"));
    has(select, "w-full");
    expect(chevron.parentElement).toBe(wrap);
  });

  it("full and no width leave an ancestor's --au-field-width alone", () => {
    expect(parts({ width: "full" }).wrap.style.getPropertyValue("--au-field-width")).toBe("");
    expect(parts().wrap.style.getPropertyValue("--au-field-width")).toBe("");
  });
});
