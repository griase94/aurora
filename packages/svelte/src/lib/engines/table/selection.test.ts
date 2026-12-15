// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  clearPage,
  headerState,
  selectPage,
  selectRange,
  selectSingle,
  toggle,
} from "./selection";

type K = "a" | "b" | "c" | "d" | "e";
const order: K[] = ["a", "b", "c", "d", "e"];
const off = (k: K) => k === "c";
const set = (...keys: K[]): ReadonlySet<K> => new Set(keys);
const list = (s: ReadonlySet<K>) => [...s].sort();

describe("toggle", () => {
  it("adds and removes, and never changes the input", () => {
    const start = set("a");
    const added = toggle(start, "b");
    expect(list(added)).toEqual(["a", "b"]);
    expect(list(start)).toEqual(["a"]);
    expect(added).not.toBe(start);
    expect(list(toggle(added, "a"))).toEqual(["b"]);
    expectTypeOf(added).toEqualTypeOf<Set<K>>();
  });

  it("respects the mode and disabled rows", () => {
    expect(list(toggle(set("a"), "b", undefined, "single"))).toEqual(["b"]);
    expect(list(toggle(set("a"), "a", undefined, "single"))).toEqual([]);
    expect(list(toggle(set("a"), "b", undefined, "none"))).toEqual(["a"]);
    expect(list(toggle(set("a"), "c", off))).toEqual(["a"]);
    expect(list(toggle(set("c"), "c", off))).toEqual(["c"]);
  });
});

describe("a disabled key already selected", () => {
  // "c" is disabled and was selected before (by the server, say).
  it("stays when a key replaces the selection, in both modes", () => {
    for (const mode of ["single", "multiple"] as const) {
      expect(list(selectSingle(set("c", "a"), "b", off, mode))).toEqual([
        "b",
        "c",
      ]);
      expect(
        list(selectRange(set("c", "a"), "a", "e", order, off, mode)),
      ).toEqual(mode === "single" ? ["c", "e"] : ["a", "b", "c", "d", "e"]);
    }
    expect(list(toggle(set("c", "a"), "b", off, "single"))).toEqual(["b", "c"]);
    expect(list(toggle(set("c", "a"), "a", off, "single"))).toEqual(["c"]);
    expect(list(toggle(set("c", "a"), "b", off))).toEqual(["a", "b", "c"]);
  });
});

describe("selectSingle", () => {
  it("replaces the selection with one key", () => {
    expect(list(selectSingle(set("a", "b"), "d"))).toEqual(["d"]);
    expect(list(selectSingle(set("a"), "d", undefined, "none"))).toEqual(["a"]);
    expect(list(selectSingle(set("a"), "c", off, "single"))).toEqual(["a"]);
  });
});

describe("selectRange", () => {
  it("adds the range in row order, both ends, skipping disabled rows", () => {
    expect(list(selectRange(set("e"), "b", "d", order, off))).toEqual([
      "b",
      "d",
      "e",
    ]);
    expect(list(selectRange(set(), "d", "a", order))).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("follows the current order, not the key order", () => {
    const sorted: K[] = ["e", "a", "d", "b", "c"];
    expect(list(selectRange(set(), "a", "b", sorted))).toEqual(["a", "b", "d"]);
  });

  it("takes the target alone when the anchor is gone", () => {
    expect(list(selectRange(set(), "a", "d", ["b", "d"]))).toEqual(["d"]);
    expect(list(selectRange(set("a"), "a", "e", ["a"]))).toEqual(["a"]);
  });

  it("is the target alone in single mode and nothing in none", () => {
    expect(
      list(selectRange(set("a"), "a", "d", order, undefined, "single")),
    ).toEqual(["d"]);
    expect(
      list(selectRange(set("a"), "a", "d", order, undefined, "none")),
    ).toEqual(["a"]);
  });
});

describe("selectPage and clearPage", () => {
  it("adds and removes the enabled keys of the page only", () => {
    const page: K[] = ["b", "c", "d"];
    expect(list(selectPage(set("a"), page, off))).toEqual(["a", "b", "d"]);
    expect(list(selectPage(set("a"), page, off, "single"))).toEqual(["a"]);
    expect(list(clearPage(set("a", "b", "c", "d"), page, off))).toEqual([
      "a",
      "c",
    ]);
    expect(list(clearPage(set("b"), page, off, "none"))).toEqual(["b"]);
  });
});

describe("headerState", () => {
  const page: K[] = ["b", "c", "d"];
  it("counts the enabled rows of the page only", () => {
    expect(headerState(set(), page, off)).toBe("none");
    expect(headerState(set("a", "c"), page, off)).toBe("none");
    expect(headerState(set("b"), page, off)).toBe("some");
    expect(headerState(set("b", "d"), page, off)).toBe("all");
    expect(headerState(set("b", "d"), page)).toBe("some");
    expect(headerState(set("c"), ["c"], off)).toBe("none");
    expect(headerState(set(), [])).toBe("none");
  });
});
