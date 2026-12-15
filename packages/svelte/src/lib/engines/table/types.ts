/**
 * The table vocabulary: the kinds a column can hold, the raw value of each
 * kind, the column a caller writes (`ColumnInput`) and the sealed column the
 * factory returns (`TableColumn`).
 *
 * Types only. A component layer adds its own fields by extending both
 * interfaces (see `ColumnInput`).
 */
import type { DurationStyle } from "../date/duration-style.js";
import type { SortDirection } from "../collection/index.js";
import type { PlainDate } from "../value/index.js";

/** What a column holds; it sets the default alignment, wrap, sort and text. */
export type ColumnKind =
  | "text"
  | "id"
  | "status"
  | "number"
  | "money"
  | "duration"
  | "date"
  | "datetime"
  | "time"
  | "boolean";

/** The raw value each kind reads. */
export interface KindValue {
  text: string;
  id: string;
  status: string;
  number: number;
  /** An amount in integer minor units (cents). */
  money: number;
  /** Whole minutes. */
  duration: number;
  date: PlainDate;
  /**
   * A point in time: a `Date`, or an ISO 8601 string with an offset.
   * Narrows to the date engine's `Instant` when that type lands.
   */
  datetime: Date | string;
  /**
   * A wall-clock time, `HH:mm` or `HH:mm:ss`, zero-padded.
   * Narrows to the date engine's time type when that type lands.
   */
  time: string;
  boolean: boolean;
}

/**
 * The kinds a value of type `V` may be declared as: `kind: "money"` on a
 * string value is a compile error. A column whose value type is unknown (no
 * `value` and an id that is not a field of the row) may take any kind.
 */
export type KindFor<V> = unknown extends V
  ? ColumnKind
  : {
      [K in ColumnKind]: NonNullable<V> extends KindValue[K] ? K : never;
    }[ColumnKind];

/**
 * The value type of a column without `value`: the row's field of the same
 * name, else `unknown`.
 */
export type DefaultValue<T, C extends string> = C extends keyof T
  ? T[C]
  : unknown;

/** Where a cell's content sits, in the writing direction. */
export type ColumnAlign = "start" | "center" | "end";

/**
 * What a column becomes when the table folds into a list (one card per
 * row): the card's `title`, a `trailing` figure or status, a `meta` line, a
 * `labeled` field with its header, or `hidden`.
 */
export type ListRole = "title" | "trailing" | "meta" | "labeled" | "hidden";

/**
 * A column's width: `auto` (the widest value it knows), a fixed number of
 * pixels, or a share of the spare room (`"2fr"`).
 */
export type ColumnWidth = "auto" | number | `${number}fr`;

/**
 * What a total covers: every matching row (`all`), the rows on screen
 * (`page`), or one group's run of rows (`group`).
 */
export type TotalScope = "all" | "page" | "group";

/** What an export writes for one cell. */
export type ExportCell = string | number | boolean | null;

/** How a column sorts, as the caller writes it. */
export interface ColumnSortInput<T, V> {
  /** The direction of the first press on the header. Default `asc`. */
  first?: SortDirection;
  /**
   * Replaces the kind's comparison, for ascending order. Empty values
   * (`null`, `undefined`, `""`) never reach it: they sort last in both
   * directions.
   */
  compare?: (a: NonNullable<V>, b: NonNullable<V>, rowA: T, rowB: T) => number;
  /**
   * The name this sort travels under outside the table (a URL parameter, a
   * server's sort field). Default: the column id. The table's `SortState`
   * always holds the column id.
   */
  key?: string;
}

/**
 * A column as the caller writes it, for `defineColumn`: its fields and its
 * `kind`.
 *
 * `C` is the column id (a literal), `V` the type `value` returns; `kind`,
 * `format` and `sortable.compare` are checked against `V`. `kind` may be
 * left out only where the default, `text`, fits `V` (a string, or a value
 * of unknown type); a number, date or boolean column must name its kind.
 *
 * A component layer adds its own fields (cell snippets, totals) by
 * extending `ColumnFields`, and wraps the factory:
 *
 * ```ts
 * interface GridColumnFields<T, C extends string, V>
 *   extends ColumnFields<T, C, V> {
 *   cell?: Snippet<[{ row: T; value: V }]>;
 * }
 * type GridColumnInput<T, C extends string, V> = GridColumnFields<T, C, V> &
 *   KindField<V>;
 * interface GridColumn<T, C extends string = string>
 *   extends TableColumn<T, C> {
 *   readonly cell: Snippet<[{ row: T; value: unknown }]> | undefined;
 * }
 * function defineGridColumn<T>() {
 *   const base = defineColumn<T>();
 *   return <const C extends string, V = DefaultValue<T, C>>(
 *     input: GridColumnInput<T, C, V>,
 *   ): GridColumn<T, C> =>
 *     Object.freeze({ ...base(input), cell: input.cell as GridColumn<T, C>["cell"] });
 * }
 * ```
 *
 * The engine reads only its own fields; `resolveColumns` keeps every other
 * field of the columns it is given.
 */
export type ColumnInput<T, C extends string, V> = ColumnFields<T, C, V> &
  KindField<V>;

/**
 * The `kind` of a column input: optional where `text` fits `V`, else
 * required. Always one of `KindFor<V>`.
 */
export type KindField<V> =
  "text" extends KindFor<V>
    ? {
        /** What the value is. Default `text`. */
        kind?: KindFor<V>;
      }
    : {
        /** What the value is; required, as `text` does not fit the value. */
        kind: KindFor<V>;
      };

/** A column input's fields besides `kind` (see `ColumnInput`). */
export interface ColumnFields<T, C extends string, V> {
  /** The column's identity: the sort key, the visibility key. */
  id: C;
  /** The header text, from the caller (the engine has no words). */
  header: string;
  /** Reads the cell's raw value. Default: the row's field named `id`. */
  value?: (row: T) => V;
  /**
   * The cell's text. Empty values (`null`, `undefined`, `""`, and for
   * figures and instants `NaN` or an Invalid Date) never reach it: the
   * component draws the empty mark. A cell passes its row; a total or a
   * width hint has none and passes `undefined`, so a format that reads the
   * row must check it.
   */
  format?: (value: NonNullable<V>, row: T | undefined) => string;
  /**
   * How a `duration` column writes its values: `units` ("7 hr, 30 min"),
   * `clock` ("7:30") or `decimal` ("7.5 hr"). Default: the table's
   * (`FormatCellOptions.durationStyle`, from the Aurora context), else
   * `clock`. Ignored by other kinds and by a column with its own `format`.
   */
  durationStyle?: DurationStyle;
  /** The unit of a `duration` column's values. Default `minute`. */
  durationUnit?: "minute" | "second";
  /** `true` sorts by the kind's order; an object tunes it. Default off. */
  sortable?: boolean | ColumnSortInput<T, V>;
  /**
   * This column names the row (`<th scope="row">`, the list card's title).
   * At most one column; without one, the first column is the row header.
   */
  rowHeader?: boolean;
  /** Default by kind: figures and dates `end`, boolean `center`, else `start`. */
  align?: ColumnAlign;
  /** Lets the text wrap. Default: on for `text` and `status`, else off. */
  wrap?: boolean;
  /** The column's place in the list form. Default: derived (`resolveColumns`). */
  listRole?: ListRole;
  /** The user may hide the column. Default: on, except for the row header. */
  hideable?: boolean;
  /** The cell's value in an export. Default: the raw value. */
  exportValue?: (row: T) => ExportCell;
  /** The column goes into exports and print (`tableMatrix`). Default on. */
  printable?: boolean;
  /** Default `auto`: the widest value the table knows (`widths.ts`). */
  width?: ColumnWidth;
  /** In pixels. Default 64. */
  minWidth?: number;
  /**
   * In pixels, for growing into spare room. Default 512 for text kinds and
   * the row header, none for figures.
   */
  maxWidth?: number;
  /**
   * The widest value this column may ever hold, for rows not loaded yet. A
   * value of the column's type is formatted like a cell; a string is taken
   * as the text (for text kinds it is the value).
   */
  widthHint?: NoInfer<NonNullable<V>> | string;
  /**
   * The column's total over `rows`: a value of the column's type (formatted
   * like a cell), a ready text, or `null` for none. `scope` says which rows
   * these are (`totals.ts`). Typed by `value`, not inferring from it: a
   * number column's total may be a number or a text, never a `Date`.
   */
  total?: (args: {
    rows: readonly T[];
    scope: TotalScope;
  }) => NoInfer<V> | string | null;
}

/** A column's sort, sealed: values are no longer typed. */
export interface ColumnSort<T> {
  readonly first: SortDirection;
  readonly compare:
    | ((a: unknown, b: unknown, rowA: T, rowB: T) => number)
    | undefined;
  readonly key: string;
}

/**
 * A column made by `defineColumn`. Its handlers are sealed (their value type
 * is gone), so `C` appears only as `id`: a `TableColumn<T, "a">` is a
 * `TableColumn<T, "a" | "b">`, and a list of columns keeps the union of its
 * ids. A hand-written object is refused: `definedWith` is set only by the
 * factory.
 */
export interface TableColumn<T, C extends string = string> {
  /** Set by `defineColumn`; write columns with it, not as object literals. */
  readonly definedWith: "defineColumn";
  readonly id: C;
  readonly header: string;
  readonly kind: ColumnKind;
  readonly value: (row: T) => unknown;
  readonly format: ((value: unknown, row: T | undefined) => string) | undefined;
  /** As written; `formatCell` fills the default. */
  readonly durationStyle: DurationStyle | undefined;
  /** As written; `formatCell` reads `minute` when unset. */
  readonly durationUnit: "minute" | "second" | undefined;
  /** `null` when the column does not sort. */
  readonly sort: ColumnSort<T> | null;
  readonly rowHeader: boolean;
  /** As written; `resolveColumns` fills the default. */
  readonly align: ColumnAlign | undefined;
  /** As written; `resolveColumns` fills the default. */
  readonly wrap: boolean | undefined;
  /** As written; `resolveColumns` derives the rest. */
  readonly listRole: ListRole | undefined;
  /** As written; `resolveColumns` fills the default. */
  readonly hideable: boolean | undefined;
  readonly exportValue: ((row: T) => ExportCell) | undefined;
  /** As written; `undefined` is on. */
  readonly printable: boolean | undefined;
  /** As written; `undefined` is `auto`. */
  readonly width: ColumnWidth | undefined;
  /** As written; `columnBounds` fills the default. */
  readonly minWidth: number | undefined;
  /** As written; `columnBounds` fills the default. */
  readonly maxWidth: number | undefined;
  readonly widthHint: unknown;
  readonly total:
    | ((args: { rows: readonly T[]; scope: TotalScope }) => unknown)
    | undefined;
}

/** The id union of a list of columns. */
export type ColumnId<Cols extends readonly { readonly id: string }[]> =
  Cols[number]["id"];

/**
 * Which rows a selection covers. The component keeps `allMatching`: `true`
 * when the user chose every row the query matches, beyond the loaded page;
 * `keys` then holds the loaded rows only, and the action runs on the query.
 */
export interface TableSelection<K extends string> {
  readonly keys: ReadonlySet<K>;
  readonly allMatching: boolean;
}
