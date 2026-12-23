/**
 * What the date field takes from its surroundings, in both engines: the row
 * height of its scope and the width a scope names. The measured heights are in
 * `apps/docs/tests/kit/date-field-row.spec.ts`.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { DateField } from "./index.js";

afterEach(() => cleanup());

const ROW_HEIGHT = "[--au-control-h-md:var(--au-control-h-row)]";
/** The element that draws the field's edge. */
const frame = (el: HTMLElement) => el.closest('[data-slot="smart-shell"]') ?? el;

describe.each(["smart", "mask"] as const)("DateField, engine %s", (engine) => {
  const draw = (props: Record<string, unknown>) => {
    render(DateField, { props: { engine, name: "due", id: "due", label: "Due", ...props } });
    return screen.getByRole("textbox") as HTMLInputElement;
  };

  it("a row takes the row height of its scope, a field keeps its own", () => {
    expect(frame(draw({ size: "row" })).className).toContain(ROW_HEIGHT);
    cleanup();
    expect(frame(draw({ size: "field" })).className).not.toContain(ROW_HEIGHT);
  });
});

it("a width named around it narrows the wrapper, so the calendar button stays inside", () => {
  render(DateField, { props: { engine: "mask", name: "due", id: "due", label: "Due" } });
  const input = screen.getByRole("textbox");
  const wrapper = input.closest('[data-slot="date-field"]')!;
  expect(wrapper.className).toContain("max-w-[var(--au-field-width,none)]");
  expect(input.className.split(" ")).toContain("w-full");
});
