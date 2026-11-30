/**
 * Label: `disabled` quiets the label itself.
 *
 * Round 2 set `data-disabled` on the label but only carried the ANCESTOR rule
 * (`group-data-[disabled=true]:*`, compiled to `.group[data-disabled] *`), so
 * a `<Label disabled>` kept its ink-700. This pins the self rule and checks
 * that the attribute it reads is really on the rendered element.
 */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Label from "./label.svelte";

afterEach(() => cleanup());

describe("Label disabled", () => {
  it("marks itself and carries the self rule that reads the mark", () => {
    const { container } = render(Label, { props: { disabled: true } });
    const label = container.querySelector('[data-slot="label"]')!;
    expect(label.getAttribute("data-disabled")).toBe("true");
    const tokens = label.className.split(/\s+/);
    expect(tokens).toContain("data-[disabled=true]:text-ink-500");
    expect(tokens).toContain("data-[disabled=true]:cursor-not-allowed");
  });

  it("leaves an enabled label unmarked", () => {
    const { container } = render(Label, { props: {} });
    expect(container.querySelector('[data-slot="label"]')!.hasAttribute("data-disabled")).toBe(false);
  });
});

describe("Label optional", () => {
  it("draws FieldGroup's quiet word on the label's baseline", () => {
    const { container } = render(Label, { props: { optional: true } });
    const label = container.querySelector('[data-slot="label"]')!;
    const word = label.querySelector('[data-slot="field-optional"]')!;
    expect(word.textContent).toBe("optional");
    expect(word.className).toContain("text-meta");
    const tokens = label.className.split(/\s+/);
    expect(tokens).toContain("items-baseline");
    expect(tokens).toContain("gap-x-1.5");
    expect(tokens).not.toContain("items-center");
  });

  it("draws no word on a label that is not optional", () => {
    const { container } = render(Label, { props: {} });
    expect(container.querySelector('[data-slot="field-optional"]')).toBeNull();
  });
});
