/**
 * Which rows of a component's arg table are the component's own.
 *
 * Pure data, no React and no Storybook import, so a unit test can hold the
 * rule (`tests/unit/kit-props-rows.test.ts`). The docgen puts every prop the
 * component declares under a `table.category` ("properties"); the args a
 * story passes that the component never declares (`disabled`, `href`,
 * `children` on a Button, which are inherited HTML) carry none.
 */

export interface ArgRow {
  table?: { category?: string; disable?: boolean; [k: string]: unknown };
  [k: string]: unknown;
}
export type Rows = Record<string, ArgRow>;

/**
 * Props every element takes, which the docgen still files under the component's
 * own category because the component declares them to forward (`type`, a
 * bindable `ref`, `class`). They are not Aurora's props, so within the own rows
 * they come last.
 */
export const PLATFORM_PASSTHROUGHS: ReadonlySet<string> = new Set([
  "type",
  "ref",
  "class",
  "data-testid",
]);

/** Rows nearly every component declares: they never prove the source belongs to the page. */
const GENERIC_ROWS: ReadonlySet<string> = new Set([
  "children",
  "class",
  "ref",
  "data-testid",
]);

/**
 * Own rows (they carry a category, and the component declares them), the
 * inherited rest after, each keeping its order; platform passthroughs last
 * among the own.
 *
 * `declared` is what kit-gen read off the component's own source (`kit-props`).
 * The docgen files every row of an intersection type (`DrillLinkCommon &
 * HTMLAnchorAttributes & …`) under the component, so DrillLink, QuietAction and
 * Label listed every HTML attribute as their own. When `declared` names at
 * least one specific row (not `children` or `class`), a row it names is own
 * and a row it does not name is inherited, whatever its category; with no
 * match (a page kit-gen does not track) the category rule stands alone.
 * For a family `declared` is the Root's props, not the file `kit.source` names.
 */
export function splitRows(
  rows: Rows,
  declared?: ReadonlySet<string> | null,
  hidden?: ReadonlySet<string> | null,
): { own: Rows; inherited: Rows } {
  // `declared` is only trusted when it names a row that says something about
  // THIS component: `children` or `class` match nearly every component, so a
  // family's Root matched on `children` alone and every other Root row
  // (`open`, `onOpenChange`) folded away as inherited.
  const usable = declared?.size
    ? Object.entries(rows).some(
        ([name]) => declared.has(name) && !GENERIC_ROWS.has(name),
      )
    : false;
  const own: Rows = {};
  const passthrough: Rows = {};
  const inherited: Rows = {};
  for (const [name, row] of Object.entries(rows)) {
    if (row?.table?.disable || hidden?.has(name)) continue;
    // A source-declared name is own even when the docgen filed it under no
    // category (a family Root's props come from a primitive's types).
    const isOwn = usable ? declared!.has(name) : Boolean(row?.table?.category);
    if (!isOwn) inherited[name] = row;
    else (PLATFORM_PASSTHROUGHS.has(name) ? passthrough : own)[name] = row;
  }
  Object.assign(own, passthrough);
  // A component that declares nothing the docgen could read: everything
  // is "the props", with nothing to fold away.
  if (Object.keys(own).length === 0) return { own: inherited, inherited: {} };
  return { own, inherited };
}

/**
 * The same rows without Storybook's collapsible category row: once the rows
 * are split, a "properties" header over the one table says nothing.
 */
export function withoutCategory(rows: Rows): Rows {
  return Object.fromEntries(
    Object.entries(rows).map(([name, row]) => {
      const { category: _category, ...table } = row.table ?? {};
      return [name, { ...row, table }];
    }),
  );
}

/**
 * The rows with kit-gen's resolved default wherever the docgen printed none or
 * `...` (a `$bindable(false)` reads `...`): the page says `false`, as the
 * Markdown does.
 */
export function withDefaults(
  rows: Rows,
  defaults?: Readonly<Record<string, string>> | null,
): Rows {
  if (!defaults) return rows;
  return Object.fromEntries(
    Object.entries(rows).map(([name, row]) => {
      const known = defaults[name];
      const shown = (
        row.table?.["defaultValue"] as { summary?: string } | undefined
      )?.summary;
      if (known === undefined || (shown && shown !== "...")) return [name, row];
      return [
        name,
        { ...row, table: { ...row.table, defaultValue: { summary: known } } },
      ];
    }),
  );
}

/** A part's prop as kit-gen emitted it (`PartPropDoc` in scripts/kit-index.ts). */
export interface PartProp {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description?: string;
}

/**
 * A part's props as the rows Storybook's args table draws, so a part's table
 * looks like the Root's: name (with the required mark), description, type and
 * default. The data is kit-gen's, not the docgen's: the docgen reads only the
 * component a page names.
 */
export function partRows(props: readonly PartProp[]): Rows {
  return Object.fromEntries(
    props.map((p) => [
      p.name,
      {
        name: p.name,
        description: p.description ?? "",
        type: { name: "other", required: p.required },
        table: {
          type: { summary: p.type },
          ...(p.default !== undefined
            ? { defaultValue: { summary: p.default } }
            : {}),
        },
      },
    ]),
  );
}
