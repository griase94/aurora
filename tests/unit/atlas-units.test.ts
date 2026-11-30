// @vitest-environment node
import { describe, expect, it } from "vitest";
import { keepUnits } from "../../apps/docs/src/lib/kit/showcase/shell/units";

const NB = "\u00a0";

describe("keepUnits", () => {
  it("joins a figure and its unit with a no-break space, glued or spaced", () => {
    expect(keepUnits("a 32px button, 44 px to the touch")).toBe(
      `a 32${NB}px button, 44${NB}px to the touch`,
    );
    expect(keepUnits("200ms, 90 % and 12,50 €")).toBe(
      `200${NB}ms, 90${NB}% and 12,50${NB}€`,
    );
  });

  it("leaves words that only start like a unit, and bare numbers, alone", () => {
    expect(keepUnits("3 pxls, 2 emus, 4 msgs, 10 Mitglieder")).toBe(
      "3 pxls, 2 emus, 4 msgs, 10 Mitglieder",
    );
  });
});
