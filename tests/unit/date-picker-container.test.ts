/**
 * @phase-248 Which container the date picker opens in.
 *
 * This rule decides between a popover and a bottom sheet, and every one of its
 * cases is a device someone actually holds. It is a pure function precisely so
 * these cases can be checked without rotating a phone — the branch that catches
 * the landscape handset is otherwise unreachable in any test we run.
 */
import { describe, it, expect } from "vitest";
import {
  pickContainer,
  cellSize,
  type PointerEnvironment,
} from "../../packages/svelte/src/lib/components/ui/date-field/pick-container.js";

const DEVICES: Array<[string, PointerEnvironment, "popover" | "sheet"]> = [
  ["iPhone portrait", { coarse: true, width: 390, height: 844 }, "sheet"],
  ["iPhone landscape", { coarse: true, width: 844, height: 390 }, "sheet"],
  ["iPhone SE portrait", { coarse: true, width: 375, height: 667 }, "sheet"],
  ["iPad portrait", { coarse: true, width: 1024, height: 1366 }, "popover"],
  ["iPad landscape", { coarse: true, width: 1366, height: 1024 }, "popover"],
  ["desktop", { coarse: false, width: 1280, height: 800 }, "popover"],
  [
    "narrow desktop window",
    { coarse: false, width: 700, height: 900 },
    "popover",
  ],
  [
    "short desktop window",
    { coarse: false, width: 1280, height: 500 },
    "popover",
  ],
  ["touch laptop", { coarse: false, width: 1440, height: 900 }, "popover"],
];

describe("pickContainer", () => {
  it.each(DEVICES)("%s → %s", (_name, env, expected) => {
    expect(pickContainer(env)).toBe(expected);
  });

  it("needs BOTH halves — touch alone does not make a sheet", () => {
    // The iPad is the case that kills a `coarse`-only rule: a finger, and all
    // the room in the world.
    expect(pickContainer({ coarse: true, width: 1024, height: 1366 })).toBe(
      "popover",
    );
    // And the narrow desktop window is the case that kills a width-only rule.
    expect(pickContainer({ coarse: false, width: 700, height: 900 })).toBe(
      "popover",
    );
  });

  it("uses HEIGHT, not just width, so the landscape phone still gets a sheet", () => {
    // 844px wide passes any width test, but 390px of height cannot hold six
    // 44px rows plus a head and a foot. Drop the height clause and this is the
    // case that goes wrong — silently, on a device that reads fine in a table.
    const landscapePhone = { coarse: true, width: 844, height: 390 };
    expect(pickContainer(landscapePhone)).toBe("sheet");
    expect(landscapePhone.width).toBeGreaterThanOrEqual(768);
  });

  it("puts 44px cells under a finger and 36px under a pointer", () => {
    expect(cellSize(true)).toBe(44);
    expect(cellSize(false)).toBe(36);
  });
});
