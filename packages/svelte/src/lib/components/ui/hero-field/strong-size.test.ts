/**
 * `size="strong"`: the plain field with a firmer, larger figure. What the
 * browser draws is measured in apps/docs/tests/kit/strong-figure.spec.ts; here
 * stands what each of the three fields hands on.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import AmountField from "./AmountField.svelte";
import { DateField } from "../date-field/index.js";
import { MoneyField } from "../money-field/index.js";

afterEach(() => cleanup());

const shell = (c: HTMLElement) => c.querySelector<HTMLElement>(".smart-shell")!;

describe('size="strong"', () => {
  it("MoneyField keeps the plain shell and marks it", () => {
    const { container } = render(MoneyField, {
      props: { id: "m", size: "strong", cents: 2460 },
    });
    expect(shell(container).classList).toContain("smart-strong");
    expect(shell(container).dataset.size).toBe("default");
    cleanup();
    const plain = render(MoneyField, { props: { id: "m", cents: 2460 } });
    expect(shell(plain.container).classList).not.toContain("smart-strong");
  });

  it("AmountField hands it on without the direction's colour and sign", () => {
    const props = {
      id: "a",
      name: "a",
      value: "42,80",
      direction: "out",
      sign: "minus",
    } as const;
    const { container } = render(AmountField, {
      props: { ...props, size: "strong" },
    });
    const field = container.querySelector<HTMLElement>(".money-field")!;
    expect(field.dataset.size).toBe("strong");
    expect(container.querySelector(".money-sign")).toBeNull();
    expect(field.outerHTML).not.toContain("--type-ausgabe");
    cleanup();
    const hero = render(AmountField, { props });
    expect(hero.container.querySelector(".money-sign")).not.toBeNull();
  });

  it("DateField marks it in both engines and leaves the plain size alone", () => {
    const date = (engine: "smart" | "mask", size: "strong" | "field") =>
      render(DateField, {
        props: { id: "d", name: "d", value: "2026-05-14", engine, size },
      }).container;
    expect(shell(date("smart", "strong")).classList).toContain("smart-strong");
    cleanup();
    expect(shell(date("smart", "field")).classList).not.toContain(
      "smart-strong",
    );
    cleanup();
    const mask = (size: "strong" | "field") =>
      date("mask", size).querySelector<HTMLInputElement>("#d")!.className;
    expect(mask("strong")).toMatch(/(^| )font-semibold( |$)/);
    expect(mask("strong")).toContain("h-control-md");
    cleanup();
    expect(mask("field")).not.toMatch(/(^| )font-semibold( |$)/);
  });
});
