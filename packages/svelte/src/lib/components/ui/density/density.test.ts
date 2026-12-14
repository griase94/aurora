import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import type { AuroraDensity } from "../_shared/aurora-context.js";
import DensityProbe from "./DensityProbe.test.svelte";
import { DENSITIES, densityAttrs, type Density } from "./index.js";

afterEach(cleanup);

describe("Density", () => {
  it("is the context's density type, with all four values", () => {
    expectTypeOf<Density>().toEqualTypeOf<AuroraDensity>();
    expect([...DENSITIES]).toEqual(["comfortable", "compact", "touch", "kiosk"]);
  });
});

describe("densityAttrs", () => {
  it("stamps the one density attribute", () => {
    expect(densityAttrs("compact")).toEqual({
      "data-aurora-density": "compact",
    });
  });
  it("stamps nothing without a density, so the scope around stays", () => {
    expect(densityAttrs(undefined)).toEqual({});
    expect(densityAttrs(null)).toEqual({});
  });
});

describe("useDensity", () => {
  const read = (props: { scope?: Density; own?: Density }) =>
    render(DensityProbe, { props }).getByTestId("density");

  it("is comfortable with no provider and no prop", () => {
    expect(read({}).textContent).toBe("comfortable");
  });
  it("takes the nearest scope's density", () => {
    expect(read({ scope: "touch" }).textContent).toBe("touch");
  });
  it("lets the component's own prop win over the scope", () => {
    const el = read({ scope: "touch", own: "compact" });
    expect(el.textContent).toBe("compact");
    expect(el.getAttribute("data-aurora-density")).toBe("compact");
  });
});
