/**
 * Exports: `tableMatrix` (the table as raw values, a header row first) and
 * `toCsv` (that matrix as RFC 4180 text). Values stay raw: a spreadsheet
 * formats them in its own locale.
 */
import type { ExportCell, TableColumn } from "./types.js";

/** A header row, then one row of raw values per data row. */
export type TableMatrix = readonly (readonly ExportCell[])[];

/** A raw value as an export cell: a `Date` as ISO 8601, nothing as `null`. */
function exportCell(value: unknown): ExportCell {
  if (value === null || value === undefined) return null;
  if (
    typeof value === "string" ||
    typeof value === "boolean" ||
    typeof value === "number"
  )
    return Number.isNaN(value) ? null : value;
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  return String(value);
}

/**
 * The table as a matrix: the columns' `header`s, then per row each column's
 * `exportValue`, else its raw `value` (a `Date` as ISO 8601; `NaN`, an
 * Invalid Date and a missing value as `null`). Columns with
 * `printable: false` are left out; pass the columns in the order and
 * visibility the export should have.
 */
export function tableMatrix<T, C extends string>(
  columns: readonly TableColumn<T, C>[],
  rows: readonly T[],
): TableMatrix {
  const cols = columns.filter((c) => c.printable !== false);
  return [
    cols.map((c) => c.header),
    ...rows.map((row) =>
      cols.map((c) =>
        c.exportValue ? c.exportValue(row) : exportCell(c.value(row)),
      ),
    ),
  ];
}

export interface CsvOptions {
  /** Default `,`; `;` for spreadsheets in locales with a decimal comma. */
  readonly separator?: "," | ";" | "\t";
}

/** Characters a spreadsheet reads as the start of a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * The matrix as CSV (RFC 4180): fields with the separator, a quote, CR or
 * LF are quoted, quotes doubled; records end with CRLF, the last one
 * included; no byte order mark (prepend `"\uFEFF"` where a spreadsheet
 * needs one to read UTF-8).
 *
 * Formula guard: a text cell starting with `=`, `+`, `-`, `@`, a tab or a
 * carriage return gets a
 * leading `'`, so a spreadsheet shows it as text instead of running it
 * (CSV injection). Numbers are written as numbers and never guarded, so a
 * negative figure stays a figure; a negative number that arrives as text
 * is guarded like any text. `null` is an empty field, booleans `true` and
 * `false`.
 */
export function toCsv(matrix: TableMatrix, options: CsvOptions = {}): string {
  const separator = options.separator ?? ",";
  const field = (cell: ExportCell): string => {
    if (cell === null) return "";
    if (typeof cell !== "string") return String(cell);
    const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
    return text.includes(separator) || /["\r\n]/.test(text)
      ? `"${text.replaceAll('"', '""')}"`
      : text;
  };
  return matrix.map((row) => row.map(field).join(separator) + "\r\n").join("");
}
