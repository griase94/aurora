/**
 * `resolveColumns`: the defaults a table derives from its columns. It names
 * the row header, fills alignment, wrap, tabular figures and hideability by
 * kind, and derives each column's place in the list form. Problems come back
 * as data (`ColumnWarning`), never on the console.
 */
import type {
  ColumnAlign,
  ColumnKind,
  ListRole,
  TableColumn,
} from "./types.js";

/** What `resolveColumns` fills on every column. */
export interface ColumnLayout {
  readonly align: ColumnAlign;
  readonly wrap: boolean;
  /** Digits share one width (`font-variant-numeric: tabular-nums`). */
  readonly tabular: boolean;
  readonly listRole: ListRole;
  readonly hideable: boolean;
  /** This column names the row. Exactly one column of a table has it. */
  readonly rowHeader: boolean;
}

/** A column with its layout filled; every other field is kept as given. */
export type ResolvedColumn<Col> = Col & ColumnLayout;

/** Something about the columns the caller should fix. */
export type ColumnWarning<C extends string = string> =
  /** No column is the list form's title. */
  | { readonly code: "no-title" }
  /** More than two columns are `trailing`; the card has room for two. */
  | { readonly code: "too-many-trailing"; readonly ids: readonly C[] }
  /** More than three columns are explicitly `labeled`. */
  | { readonly code: "too-many-labeled"; readonly ids: readonly C[] }
  /**
   * Two or more columns share an id (each listed once): sorting, hiding and
   * keyed rendering would mix them up.
   */
  | { readonly code: "duplicate-id"; readonly ids: readonly C[] };

export interface ColumnResolution<Col extends { readonly id: string }> {
  readonly columns: readonly ResolvedColumn<Col>[];
  /** The id of the row header; `null` only for a table without columns. */
  readonly rowHeader: Col["id"] | null;
  readonly warnings: readonly ColumnWarning<Col["id"]>[];
}

/** More than one column claims `rowHeader`. */
export class RowHeaderConflictError extends Error {
  readonly ids: readonly string[];
  constructor(ids: readonly string[]) {
    super(
      `resolveColumns: one column names the row, but ${ids
        .map((id) => `"${id}"`)
        .join(", ")} all set rowHeader.`,
    );
    this.name = "RowHeaderConflictError";
    this.ids = ids;
  }
}

const FIGURES: ReadonlySet<ColumnKind> = new Set([
  "number",
  "money",
  "duration",
  "date",
  "datetime",
  "time",
]);
const META_FIRST: ReadonlySet<ColumnKind> = new Set([
  "id",
  "date",
  "datetime",
  "time",
]);
const MAX_TRAILING = 2;
const MAX_META = 3;
const MAX_LABELED = 3;

function defaultAlign(kind: ColumnKind): ColumnAlign {
  if (FIGURES.has(kind)) return "end";
  if (kind === "boolean") return "center";
  return "start";
}

/**
 * Resolves a table's columns.
 *
 * - **Row header:** the column with `rowHeader`, else the first. More than
 *   one with `rowHeader` throws `RowHeaderConflictError`: the columns are
 *   the caller's code, so the mistake shows on the first render.
 * - **By kind:** `number`, `money`, `duration`, `date`, `datetime` and
 *   `time` align `end` with tabular figures; `boolean` `center`; `text`,
 *   `id`, `status` `start`. Only `text` and `status` wrap. Every column is
 *   hideable except the row header. A value the column sets wins.
 * - **List roles:** an explicit `listRole` wins; the derivation fills the
 *   other columns around it, in column order: the row header is the
 *   `title` (unless another column is); the first `status` column, then the
 *   first figure (`money`, else `number` or `duration`) are `trailing` while
 *   fewer than two are; `id`, `date`, `datetime` and `time` columns, then
 *   `text` columns, are `meta` while fewer than three are; the rest is
 *   `hidden`.
 * - **Warnings:** two columns with one id, no `title`, more than two
 *   `trailing`, more than three explicitly `labeled`.
 */
export function resolveColumns<Col extends TableColumn<never, string>>(
  columns: readonly Col[],
): ColumnResolution<Col> {
  type C = Col["id"];
  const claimed = columns.filter((c) => c.rowHeader);
  if (claimed.length > 1)
    throw new RowHeaderConflictError(claimed.map((c) => c.id));
  const header = claimed[0] ?? columns[0];

  const roles = new Map<Col, ListRole>();
  for (const c of columns) if (c.listRole) roles.set(c, c.listRole);
  const count = (role: ListRole) =>
    [...roles.values()].filter((r) => r === role).length;
  const open = columns.filter((c) => !roles.has(c));

  if (header && !roles.has(header) && count("title") === 0)
    roles.set(header, "title");

  // Each group is searched in column order; a later group only when the
  // earlier one has no open column.
  const firstOpen = (groups: readonly (readonly ColumnKind[])[]) => {
    for (const kinds of groups) {
      const hit = open.find((c) => !roles.has(c) && kinds.includes(c.kind));
      if (hit) return hit;
    }
    return undefined;
  };
  const trailingGroups: readonly (readonly (readonly ColumnKind[])[])[] = [
    [["status"]],
    [["money"], ["number", "duration"]],
  ];
  for (const groups of trailingGroups) {
    if (count("trailing") >= MAX_TRAILING) break;
    const hit = firstOpen(groups);
    if (hit) roles.set(hit, "trailing");
  }
  const metaOrder = [
    ...open.filter((c) => META_FIRST.has(c.kind)),
    ...open.filter((c) => c.kind === "text"),
  ];
  for (const c of metaOrder) {
    if (count("meta") >= MAX_META) break;
    if (!roles.has(c)) roles.set(c, "meta");
  }

  const resolved = columns.map((c) => {
    const isHeader = c === header;
    return Object.freeze({
      ...c,
      rowHeader: isHeader,
      align: c.align ?? defaultAlign(c.kind),
      wrap: c.wrap ?? (c.kind === "text" || c.kind === "status"),
      tabular: FIGURES.has(c.kind),
      listRole: roles.get(c) ?? "hidden",
      hideable: c.hideable ?? !isHeader,
    }) as ResolvedColumn<Col>;
  });

  const warnings: ColumnWarning<C>[] = [];
  const seen = new Set<C>();
  const duplicate = new Set<C>();
  for (const c of columns) (seen.has(c.id) ? duplicate : seen).add(c.id as C);
  if (duplicate.size > 0)
    warnings.push({ code: "duplicate-id", ids: [...duplicate] });
  const idsWith = (role: ListRole) =>
    resolved.filter((c) => c.listRole === role).map((c) => c.id as C);
  if (columns.length > 0 && idsWith("title").length === 0)
    warnings.push({ code: "no-title" });
  const trailing = idsWith("trailing");
  if (trailing.length > MAX_TRAILING)
    warnings.push({ code: "too-many-trailing", ids: trailing });
  const labeled = columns
    .filter((c) => c.listRole === "labeled")
    .map((c) => c.id as C);
  if (labeled.length > MAX_LABELED)
    warnings.push({ code: "too-many-labeled", ids: labeled });

  return {
    columns: resolved,
    rowHeader: header ? (header.id as C) : null,
    warnings,
  };
}
