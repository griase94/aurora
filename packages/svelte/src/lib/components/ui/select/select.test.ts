/** Select's `size` and `width`: Input's two props, with the chevron on the field's edge. */
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { Select, type SelectProps } from "./index.js";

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
    has(select, "h-control-md", "pe-9", "aria-invalid:pe-15", "rounded-control");
    has(chevron, "end-3", "size-4");
  });

  it.each([
    ["sm", "pe-8.5", "end-2.5", "size-4"],
    ["lg", "pe-11", "end-4", "size-5"],
    ["xl", "pe-13", "end-5", "size-6"],
  ] as const)("%s sets the height, the room at the end and the chevron", (size, room, end, icon) => {
    const { select, chevron } = parts({ size });
    expect(select.dataset["size"]).toBe(size);
    has(select, `h-control-${size}`, `min-h-[calc(var(--au-control-h-${size})*var(--field-box,1))]`, room);
    // The default's height, type and room are replaced, not left beside it.
    expect(select.className).not.toMatch(/control-h-md|h-control-md|text-lead|(^| )pe-9( |$)/);
    has(chevron, end, icon);
  });

  it.each([
    ["sm", "2.125rem", "1rem", "aria-invalid:pe-14.5"],
    ["md", "2.25rem", "1rem", "aria-invalid:pe-15"],
    ["lg", "2.75rem", "1.25rem", "aria-invalid:pe-18"],
    ["xl", "3.25rem", "1.5rem", "aria-invalid:pe-21"],
  ] as const)("%s: the alert icon has the chevron's size and clears it and the text", (size, end, icon, room) => {
    const { select } = parts({ size, "aria-invalid": true });
    has(select, `aria-invalid:bg-position-[right_${end}_center]`, `aria-invalid:bg-size-[${icon}]`, room);
    expect(select.className.match(/(^| )aria-invalid:bg-size-/g)).toHaveLength(1);
  });

  it("never reaches the native attribute, which would open a list box", () => {
    expect(parts({ size: "lg" }).select.hasAttribute("size")).toBe(false);
  });
});

describe("Select width", () => {
  it("sets --au-field-width on the wrapper, so field and chevron narrow together", () => {
    const { select, wrap, chevron } = parts({ width: "sm" });
    expect(wrap.style.getPropertyValue("--au-field-width")).toBe("10rem");
    has(select, "w-full");
    expect(chevron.parentElement).toBe(wrap);
  });

  it("full and no width leave an ancestor's --au-field-width alone", () => {
    expect(parts({ width: "full" }).wrap.style.getPropertyValue("--au-field-width")).toBe("");
    expect(parts().wrap.style.getPropertyValue("--au-field-width")).toBe("");
  });
});
