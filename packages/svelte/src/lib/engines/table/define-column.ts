/**
 * `defineColumn<T>()`: the factory every table column goes through. It
 * checks the column against the row type `T` (the kind against the value,
 * `format` and `compare` against what `value` returns) and seals it into a
 * `TableColumn<T, C>`.
 */
import type {
  ColumnInput,
  ColumnKind,
  ColumnSort,
  DefaultValue,
  TableColumn,
} from "./types.js";

/**
 * The column factory for rows of type `T`. Call it once per row type and
 * write each column through the function it returns:
 *
 * ```ts
 * const column = defineColumn<Staff>();
 * const columns = [
 *   column({ id: "name", header: "Name", value: (s) => s.name, rowHeader: true }),
 *   column({ id: "hours", header: "Hours", kind: "duration", value: (s) => s.minutes }),
 * ];
 * ```
 *
 * Write `value` before `format` and `sortable`: TypeScript reads the
 * object's functions in order, and `format` takes its type from `value`.
 */
export function defineColumn<T>() {
  return <const C extends string, V = DefaultValue<T, C>>(
    input: ColumnInput<T, C, V>,
  ): TableColumn<T, C> => sealColumn<T, C, V>(input);
}

function sealColumn<T, C extends string, V>(
  input: ColumnInput<T, C, V>,
): TableColumn<T, C> {
  const id = input.id;
  const value =
    input.value ??
    ((row: T) => (row as Record<string, unknown> | null)?.[id] as V);
  const s = input.sortable;
  const sort: ColumnSort<T> | null = !s
    ? null
    : {
        first: (s !== true && s.first) || "asc",
        compare:
          s === true
            ? undefined
            : (s.compare as ColumnSort<T>["compare"] | undefined),
        key: (s !== true && s.key) || id,
      };
  return Object.freeze({
    definedWith: "defineColumn",
    id,
    header: input.header,
    kind: (input.kind ?? "text") as ColumnKind,
    value,
    durationStyle: input.durationStyle,
    durationUnit: input.durationUnit,
    format: input.format as TableColumn<T, C>["format"],
    sort: sort && Object.freeze(sort),
    rowHeader: input.rowHeader === true,
    align: input.align,
    wrap: input.wrap,
    listRole: input.listRole,
    hideable: input.hideable,
    exportValue: input.exportValue,
    printable: input.printable,
    width: input.width,
    minWidth: input.minWidth,
    maxWidth: input.maxWidth,
    widthHint: input.widthHint,
    total: input.total as TableColumn<T, C>["total"],
  });
}
