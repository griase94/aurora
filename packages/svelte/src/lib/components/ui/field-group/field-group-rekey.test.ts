import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./FieldGroupRekey.test.svelte";

afterEach(cleanup);

describe("FieldGroup: a smart field replaced under a kept group", () => {
  const lines = (c: HTMLElement) => c.querySelectorAll("[data-smart-line]").length;

  it("keeps its one line, and the resting row in it", async () => {
    const { container, rerender } = render(Harness);
    await tick();
    expect(lines(container)).toBe(1);
    for (const round of [1, 2, 3]) {
      await rerender({ round });
      await tick();
      expect(lines(container)).toBe(1);
      expect(container.querySelectorAll("[data-slot=date-field-quick]")).toHaveLength(1);
    }
  });

  it("replaced while focused, the line lets go: no leave follows", async () => {
    const { container, rerender } = render(Harness);
    await tick();
    container.querySelector<HTMLInputElement>("[data-slot=smart-input]")!.focus();
    await tick();
    expect(container.querySelector("[data-smart-line][data-hold]")).not.toBeNull();
    await rerender({ round: 1 });
    await tick();
    expect(container.querySelector("[data-smart-line]")).not.toBeNull();
    expect(container.querySelector("[data-smart-line][data-hold]")).toBeNull();
  });

  it("still says the server's error in that line", async () => {
    const { container, rerender } = render(Harness);
    await rerender({ round: 1 });
    await rerender({ round: 1, error: "Bitte ausfüllen." });
    await tick();
    expect(container.querySelector("[data-smart-line]")?.textContent).toContain("Bitte ausfüllen.");
  });
});
