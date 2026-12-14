// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import { parseSort, serializeSort, type SortState } from "./sort";
import type { Accessors, Option } from "./types";

const KEYS = ["date", "name"] as const;

describe("serializeSort", () => {
  it("writes the key for ascending and a minus before it for descending", () => {
    expect(serializeSort({ key: "date", direction: "asc" })).toBe("date");
    expect(serializeSort({ key: "date", direction: "desc" })).toBe("-date");
  });

  it("writes nothing for no sort", () => {
    expect(serializeSort(null)).toBe("");
  });
});

describe("parseSort", () => {
  it("reads both directions of a declared key", () => {
    expect(parseSort("date", KEYS)).toEqual({ key: "date", direction: "asc" });
    expect(parseSort("-name", KEYS)).toEqual({
      key: "name",
      direction: "desc",
    });
    expect(parseSort(" -date ", new Set(KEYS))).toEqual({
      key: "date",
      direction: "desc",
    });
  });

  it("is null for a missing value, an unknown key or a bare minus", () => {
    for (const raw of [null, undefined, "", "-", "--date", "size", "-size"])
      expect(parseSort(raw, KEYS), String(raw)).toBeNull();
  });

  it("round-trips every state", () => {
    const states: SortState<(typeof KEYS)[number]>[] = [
      null,
      { key: "date", direction: "asc" },
      { key: "name", direction: "desc" },
    ];
    for (const s of states)
      expect(parseSort(serializeSort(s), KEYS)).toEqual(s);
  });

  it("keeps the caller's key union", () => {
    expectTypeOf(parseSort("date", KEYS)).toEqualTypeOf<
      SortState<"date" | "name">
    >();
  });
});

describe("Accessors", () => {
  it("leaves the accessors optional for Option items only", () => {
    type Row = { id: "a" | "b"; title: string };
    expectTypeOf<Record<never, never>>().toMatchTypeOf<
      Accessors<Option<"a">, "a">
    >();
    expectTypeOf<Record<never, never>>().not.toMatchTypeOf<
      Accessors<Row, Row["id"]>
    >();
    expectTypeOf<{
      getKey: (r: Row) => Row["id"];
      getLabel: (r: Row) => string;
    }>().toMatchTypeOf<Accessors<Row, Row["id"]>>();
  });
});
