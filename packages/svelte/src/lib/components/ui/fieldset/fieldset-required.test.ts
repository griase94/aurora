/**
 * A required group says so with its name: none of its controls can say it alone,
 * and a form draws no mark for it.
 */
import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./FieldsetRequired.test.svelte";

afterEach(cleanup);

describe.each(["group", "section"] as const)("a %s", (variant) => {
  it("says that it is required, in the app's word, without drawing it", () => {
    render(Harness, { props: { variant, required: true, word: "erforderlich" } });
    const legend = screen.getByRole("group").querySelector("legend")!;
    expect(legend.textContent!.trim()).toBe("Days erforderlich");
    expect(legend.querySelector('[data-slot="fieldset-required"]')!.className).toBe("sr-only");
  });

  it("adds nothing when it is not", () => {
    render(Harness, { props: { variant } });
    expect(screen.getByRole("group").querySelector("legend")!.textContent!.trim()).toBe("Days");
  });
});
