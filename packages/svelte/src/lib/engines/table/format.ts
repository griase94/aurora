/**
 * `formatCell`: one cell's raw value and its text. The engine never writes
 * an empty mark or a word of its own: an empty cell comes back `empty`, and
 * the component draws the mark from its messages.
 */
import {
  formatValue,
  ValueFormatNotWiredError,
  type PlainDate,
  type ValueKind,
} from "../value/index.js";
import {
  DEFAULT_TABLE_DURATION_STYLE,
  formatDuration,
  type DurationStyle,
} from "../date/duration.js";
import type { ColumnKind, TableColumn } from "./types.js";

/** What `formatCell` needs besides the cell: nothing is assumed. */
export interface FormatCellOptions {
  /**
   * BCP 47 locale, from the app (the Aurora context); `undefined` is the
   * runtime's default locale.
   */
  locale: string | undefined;
  /** ISO 4217 code for `money` columns. */
  currency?: string;
  /**
   * How a `duration` column writes its values when the column names no
   * style: the app's default, which the caller reads from the Aurora
   * context (`useAurora().durationStyle`). Default `clock`. Precedence:
   * the column's `durationStyle`, this, the engine default.
   */
  durationStyle?: DurationStyle;
}

/**
 * One cell, read and formatted.
 *
 * - `empty`: the value is `null`, `undefined` or `""`, or for a figure or
 *   an instant a value that is not a number (`NaN`, an Invalid Date, an
 *   unparsable datetime string), as `sortRows` ranks it; there is no text.
 * - `text`: the cell's text; `undefined` for a `boolean` column without
 *   `format`, whose words (yes, no, a check mark's label) are the
 *   component's messages: it reads `value`.
 */
export type FormattedCell =
  | {
      readonly empty: true;
      readonly value: unknown;
      readonly text: undefined;
    }
  | {
      readonly empty: false;
      readonly value: unknown;
      readonly text: string | undefined;
    };

/**
 * A column kind with no default text in this version: `datetime` and
 * `time`. Give the column a `format` meanwhile. The base's `kind` holds the column kind.
 */
export class CellFormatNotWiredError extends ValueFormatNotWiredError {
  readonly column: string;
  readonly columnKind: ColumnKind;
  constructor(column: string, kind: ColumnKind) {
    // `datetime` and `time` are not value kinds yet; the base only stores it.
    super(kind as ValueKind);
    this.name = "CellFormatNotWiredError";
    this.message =
      `formatCell: column "${column}" is a "${kind}" column, which has no ` +
      "default text yet; give it a `format`.";
    this.column = column;
    this.columnKind = kind;
  }
}

/** `null`, `undefined` and `""` are empty; `0` and `false` are values. */
export function isEmptyValue(value: unknown): value is null | undefined | "" {
  return value === null || value === undefined || value === "";
}

const FIGURE_KINDS: ReadonlySet<ColumnKind> = new Set([
  "number",
  "money",
  "duration",
]);

/**
 * A cell with nothing to show: an empty value (`isEmptyValue`), or for
 * `number`, `money` and `duration` a value that is not a number, or for
 * `datetime` one that is no instant (an Invalid Date, an unparsable string).
 */
export function isEmptyCell(value: unknown, kind: ColumnKind): boolean {
  if (isEmptyValue(value)) return true;
  // A duration has no infinite form ("∞:NaN" in clock style): empty.
  if (kind === "duration") return !Number.isFinite(Number(value));
  if (FIGURE_KINDS.has(kind)) return Number.isNaN(Number(value));
  if (kind === "datetime")
    return Number.isNaN(
      value instanceof Date ? value.getTime() : Date.parse(String(value)),
    );
  return false;
}

/**
 * Reads one cell and formats it: the column's `format` when it has one,
 * else the kind's default (`number`, `money` and `date` through
 * `formatValue`; `text`, `id` and `status` as they are; `duration` through
 * the date engine's `formatDuration`).
 *
 * **Duration display.** A duration is written in the column's
 * `durationStyle`, else `options.durationStyle`, else `clock`; its value is
 * whole minutes, or seconds with `durationUnit: "second"`. A `datetime` or `time` column without
 * `format` throws `CellFormatNotWiredError`; money without a currency throws the value
 * engine's `MissingCurrencyError`.
 */
export function formatCell<T>(
  column: TableColumn<T, string>,
  row: T,
  options: FormatCellOptions,
): FormattedCell {
  return formatColumnValue(column, column.value(row), row, options);
}

/**
 * A value of the column formatted like its cells, without a row read: for
 * totals and width hints, where `row` is `undefined` (the column's `format`
 * receives it as such).
 */
export function formatColumnValue<T>(
  column: TableColumn<T, string>,
  value: unknown,
  row: T | undefined,
  options: FormatCellOptions,
): FormattedCell {
  if (isEmptyCell(value, column.kind))
    return { empty: true, value, text: undefined };
  return {
    empty: false,
    value,
    text: cellText(column, value, row, options),
  };
}

let runtime: string | undefined;
/** The value engine takes no undefined locale: the runtime's own, once. */
function runtimeLocale(): string {
  runtime ??= new Intl.NumberFormat().resolvedOptions().locale;
  return runtime;
}

function cellText<T>(
  column: TableColumn<T, string>,
  value: unknown,
  row: T | undefined,
  options: FormatCellOptions,
): string | undefined {
  const { currency } = options;
  const locale = options.locale ?? runtimeLocale();
  if (column.format) return column.format(value, row);
  switch (column.kind) {
    case "text":
    case "id":
    case "status":
      return String(value);
    case "number":
      return formatValue(value as number, { kind: "number" }, { locale });
    case "money":
      return formatValue(
        value as number,
        { kind: "money" },
        { locale, currency },
      );
    case "date":
      return formatValue(value as PlainDate, { kind: "date" }, { locale });
    case "boolean":
      return undefined;
    case "duration":
      return formatDuration(value as number, column.durationUnit ?? "minute", {
        locale,
        style:
          column.durationStyle ??
          options.durationStyle ??
          DEFAULT_TABLE_DURATION_STYLE,
      });
    case "datetime":
    case "time":
      throw new CellFormatNotWiredError(column.id, column.kind);
  }
}
