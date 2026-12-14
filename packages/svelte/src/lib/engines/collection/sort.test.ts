// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import { parseSort, serializeSort, type SortState } from "./sort";
import type { Accessors, OptionKey } from "./types";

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
  // The shape a collection's props take (C-COLL-2).
  type ComboProps<T, K extends string = OptionKey<T>> = {
    items: readonly T[];
    value?: NoInfer<K> | null;
  } & Accessors<T, K>;
  const combo = <T, K extends string = OptionKey<T>>(p: ComboProps<T, K>) =>
    (p.value ?? null) as K | null;
  type Row = { id: "a" | "b"; title: string };
  const rows: Row[] = [{ id: "a", title: "A" }];

  it("takes plain options without accessors, value included", () => {
    expect(combo({ items: [{ value: "a", label: "A" }], value: "a" })).toBe(
      "a",
    );
    expectTypeOf(
      combo({ items: [{ value: "a", label: "A" }], value: "a" }),
    ).toEqualTypeOf<string | null>();
  });

  it("keeps the key union of readonly options", () => {
    const views = [
      { value: "all", label: "All" },
      { value: "open", label: "Open" },
    ] as const;
    expectTypeOf(combo({ items: views, value: "open" })).toEqualTypeOf<
      "all" | "open" | null
    >();
    // @ts-expect-error: not a key of these options
    combo({ items: views, value: "done" });
  });

  it("requires getKey and getLabel for any other item", () => {
    // @ts-expect-error: a Row is not an Option
    combo({ items: rows });
    const picked = combo({
      items: rows,
      getKey: (r) => r.id,
      getLabel: (r) => r.title,
      value: "b",
    });
    expectTypeOf(picked).toEqualTypeOf<"a" | "b" | null>();
    expectTypeOf<Record<never, never>>().not.toMatchTypeOf<
      Accessors<Row, Row["id"]>
    >();
  });
});
