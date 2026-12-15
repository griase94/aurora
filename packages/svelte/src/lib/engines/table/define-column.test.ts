// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import type { SortState } from "../collection/index.js";
import type { PlainDate } from "../value/index.js";
import { defineColumn } from "./define-column";
import type { ColumnId, TableColumn } from "./types";

type Staff = {
  id: string;
  number: string;
  name: string;
  role: string;
  site: string;
  status: "active" | "inactive";
  minutes: number;
};

const column = defineColumn<Staff>();
const columns = [
  column({
    id: "name",
    header: "Name",
    value: (s) => s.name,
    rowHeader: true,
    sortable: true,
  }),
  column({
    id: "number",
    header: "Staff no.",
    value: (s) => s.number,
    kind: "id",
    sortable: true,
  }),
  column({ id: "role", header: "Role", value: (s) => s.role, sortable: true }),
  column({ id: "site", header: "Site", value: (s) => s.site }),
  column({
    id: "status",
    header: "Status",
    value: (s) => s.status,
    kind: "status",
  }),
  column({
    id: "hours",
    header: "Hours",
    kind: "duration",
    value: (s) => s.minutes,
    sortable: { first: "desc" },
  }),
];

const row: Staff = {
  id: "s1",
  number: "A-001",
  name: "Sample Person",
  role: "Coach",
  site: "North",
  status: "active",
  minutes: 90,
};

describe("defineColumn: types", () => {
  it("keeps the union of the literal ids", () => {
    type Ids = ColumnId<typeof columns>;
    expectTypeOf<Ids>().toEqualTypeOf<
      "name" | "number" | "role" | "site" | "status" | "hours"
    >();
    const ok: SortState<Ids> = { key: "hours", direction: "asc" };
    expect(ok?.key).toBe("hours");
    // @ts-expect-error: not a column id
    const bad: SortState<Ids> = { key: "unknown", direction: "asc" };
    expect(bad).toBeTruthy();
  });

  it("is covariant in the id", () => {
    expectTypeOf<TableColumn<Staff, "a">>().toMatchTypeOf<
      TableColumn<Staff, "a" | "b">
    >();
    expectTypeOf<TableColumn<Staff, "a" | "b">>().not.toMatchTypeOf<
      TableColumn<Staff, "a">
    >();
  });

  it("types format and compare by what value returns", () => {
    column({
      id: "status",
      header: "Status",
      value: (s) => s.status,
      format: (v, r) => {
        expectTypeOf(v).toEqualTypeOf<"active" | "inactive">();
        expectTypeOf(r).toEqualTypeOf<Staff | undefined>();
        return v;
      },
      sortable: {
        compare: (a, b) => {
          expectTypeOf(a).toEqualTypeOf<"active" | "inactive">();
          expectTypeOf(b).toEqualTypeOf<"active" | "inactive">();
          return a.localeCompare(b);
        },
      },
    });
    column({
      id: "hours",
      header: "Hours",
      value: (s) => (s.minutes > 0 ? s.minutes : null),
      kind: "duration",
      // Empty values never reach format: `null` is gone.
      format: (v) => {
        expectTypeOf(v).toEqualTypeOf<number>();
        return String(v);
      },
    });
  });

  it("checks the kind against the value", () => {
    // @ts-expect-error: money is a number of minor units, not a string
    column({ id: "name", header: "Name", value: (s) => s.name, kind: "money" });
    // @ts-expect-error: a date is a PlainDate, not any string
    column({ id: "site", header: "Site", value: (s) => s.site, kind: "date" });
    // @ts-expect-error: a number is not text
    column({ id: "m", header: "M", value: (s) => s.minutes, kind: "text" });
    column({
      id: "day",
      header: "Day",
      value: (): PlainDate | null => "2000-01-01",
      kind: "date",
    });
    // Without `value`, the row's field of the same name decides.
    column({ id: "minutes", header: "Minutes", kind: "number" });
    // @ts-expect-error: the field `minutes` is a number
    column({ id: "minutes", header: "Minutes", kind: "id" });
  });

  it("requires a kind where text does not fit the value", () => {
    // @ts-expect-error: a number column must name its kind
    column({ id: "m", header: "M", value: (s) => s.minutes });
    // @ts-expect-error: the field `minutes` is a number: kind is required
    column({ id: "minutes", header: "Minutes" });
    // @ts-expect-error: an object is no kind's value
    column({ id: "o", header: "O", value: (s) => ({ n: s.name }) });
    // @ts-expect-error: a boolean column must name its kind
    column({ id: "b", header: "B", value: (s) => s.minutes > 0 });
    column({
      id: "b",
      header: "B",
      value: (s) => s.minutes > 0,
      kind: "boolean",
    });
    // Text fits strings, optional strings and values of unknown type.
    column({ id: "n", header: "N", value: (s) => (s.name ? s.name : null) });
    column({ id: "name", header: "Name" });
    column({ id: "actions", header: "" });
  });

  it("refuses a hand-written column (it lacks definedWith)", () => {
    const take = (c: TableColumn<Staff, string>) => c.id;
    // @ts-expect-error: Property 'definedWith' is missing
    take({ id: "name", header: "Name" });
    expect(take(columns[0]!)).toBe("name");
  });
});

describe("defineColumn: values", () => {
  it("stamps the marker and fills the sealed fields", () => {
    const c = columns[5]!;
    expect(c.definedWith).toBe("defineColumn");
    expect(c.kind).toBe("duration");
    expect(c.value(row)).toBe(90);
    expect(c.sort).toEqual({ first: "desc", compare: undefined, key: "hours" });
    expect(columns[3]!.sort).toBeNull();
    expect(columns[0]!.sort?.first).toBe("asc");
    expect(columns[0]!.rowHeader).toBe(true);
    expect(columns[1]!.rowHeader).toBe(false);
    expect(Object.isFrozen(c)).toBe(true);
  });

  it("defaults the kind to text and the value to the field named id", () => {
    const c = column({ id: "role", header: "Role" });
    expect(c.kind).toBe("text");
    expect(c.value(row)).toBe("Coach");
    expect(column({ id: "actions", header: "" }).value(row)).toBeUndefined();
  });

  it("keeps a sort key apart from the id", () => {
    const c = column({
      id: "name",
      header: "Name",
      sortable: { key: "last_name" },
    });
    expect(c.sort?.key).toBe("last_name");
    expect(c.id).toBe("name");
  });
});

describe("defineColumn: duration fields", () => {
  it("keeps durationStyle and durationUnit as written, undefined otherwise", () => {
    const c = column({
      id: "minutes",
      header: "M",
      kind: "duration",
      durationStyle: "units",
      durationUnit: "second",
    });
    expect(c.durationStyle).toBe("units");
    expect(c.durationUnit).toBe("second");
    const d = column({ id: "minutes", header: "M", kind: "duration" });
    expect(d.durationStyle).toBeUndefined();
    expect(d.durationUnit).toBeUndefined();
  });
});
