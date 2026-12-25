import { describe, expect, it } from "vitest";
import {
  CONTROL_ROW_SCOPE,
  CONTROL_SIZES,
  FIELD_WIDTHS,
  fieldWidthKnob,
  controlHeightVar,
  resolveControlSize,
  type ControlSize,
} from "./control-size.js";

describe("resolveControlSize", () => {
  it("defaults to md", () => {
    expect(resolveControlSize(undefined)).toBe("md");
  });

  it.each(CONTROL_SIZES)("the prop wins: %s", (size) => {
    expect(resolveControlSize(size)).toBe(size);
  });

  it("draws xl as lg on a control whose sizes stop at lg", () => {
    expect(resolveControlSize("xl", ["sm", "md", "lg"])).toBe("lg");
  });

  it("falls back to md for any other size the control lacks", () => {
    expect(resolveControlSize("sm", ["md", "lg"])).toBe("md");
    expect(resolveControlSize("xl", ["sm", "md"])).toBe("md");
  });

  it("keeps a supported size as it is", () => {
    expect(resolveControlSize("lg", ["md", "lg"])).toBe("lg");
  });
});

describe("the size vocabulary", () => {
  it("lists the sizes smallest first", () => {
    expect([...CONTROL_SIZES]).toEqual(["sm", "md", "lg", "xl"]);
  });

  it.each(CONTROL_SIZES)("%s reads its height token", (size: ControlSize) => {
    expect(controlHeightVar(size)).toBe(`var(--au-control-h-${size})`);
  });

  it("names the field width presets", () => {
    expect(FIELD_WIDTHS).toEqual({
      xs: "6rem",
      sm: "10rem",
      md: "20rem",
      lg: "28rem",
      full: "100%",
    });
  });

  it("a named width gives way on a phone and to a column hardly wider than itself; full sets nothing", () => {
    expect(fieldWidthKnob("md")).toBe(
      "max(20rem, (1.25 * 20rem - 100%) * 9999, var(--_field-fill, 0px))",
    );
    expect(fieldWidthKnob("full")).toBeUndefined();
    expect(fieldWidthKnob(undefined)).toBeUndefined();
  });
});

describe("CONTROL_ROW_SCOPE", () => {
  it("is a class and the attribute the token rule keys on", () => {
    expect(CONTROL_ROW_SCOPE.class).toBe("control-scope-row");
    expect(CONTROL_ROW_SCOPE.attrs).toEqual({ "data-control-scope": "row" });
  });

  it("cannot be changed by a caller", () => {
    expect(Object.isFrozen(CONTROL_ROW_SCOPE)).toBe(true);
    expect(Object.isFrozen(CONTROL_ROW_SCOPE.attrs)).toBe(true);
  });
});
