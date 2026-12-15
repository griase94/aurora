/**
 * The collection contract every list-like component shares (C-COLL-1,
 * C-COLL-2): the default item shape, the accessors that read any other
 * shape, the state an `item` snippet receives and the selection modes.
 *
 * Types only, so the entry stays server-safe and costs nothing at run time.
 */
/**
 * The item shape a collection reads without accessors. A caller whose items
 * already look like this passes them as they are; any other `T` names
 * `getKey` and `getLabel` (`Accessors`).
 */
export interface Option<K extends string = string> {
  /** The item's identity: what a selection `value` holds. */
  value: K;
  /** The text for display, typeahead, filtering and screen readers. */
  label: string;
  /** `true`, or the reason the item is off (announced and shown). */
  disabled?: boolean | string;
  /** The heading the item is listed under. */
  group?: string;
  /** A second line under the label. */
  description?: string;
  /** Extra words a filter matches besides the label (synonyms, codes). */
  keywords?: readonly string[];
}

/**
 * How a collection reads an item of any shape. Each accessor is optional
 * here; `Accessors` says which ones a given `T` must name.
 */
export interface ItemAccessors<T, K extends string = string> {
  /** The item's identity, `K` (C-COLL-2). */
  getKey?: (item: T) => K;
  /** The item's text for display, typeahead, filtering and screen readers. */
  getLabel?: (item: T) => string;
  /** `true`, or the reason the item is off (announced and shown). */
  getDisabled?: (item: T) => boolean | string;
  /** A second line under the label. */
  getDescription?: (item: T) => string | undefined;
  /** The heading the item is listed under. */
  getGroup?: (item: T) => string | undefined;
  /** Where the item links to; a collection that navigates renders an anchor. */
  getHref?: (item: T) => string | undefined;
  /** A count shown beside the item (a facet's hits, a folder's unread). */
  getCount?: (item: T) => number | undefined;
  /**
   * An icon component, rendered at the collection's own size (C-DEP-1).
   * Typed `unknown` so the engine names no framework: the component that
   * renders it narrows the result to its own icon type.
   */
  getIcon?: (item: T) => unknown;
}

/**
 * The key type of an item: an `Option`'s `value` type (a literal union for
 * `as const` options), else `string`. The default of a collection's `K`.
 */
export type OptionKey<T> = T extends Option<infer V> ? V : string;

/**
 * The accessors a collection's props take: all optional when `T` is an
 * `Option`, otherwise `getKey` and `getLabel` are required.
 *
 * `K` defaults to the items' own key type and is never inferred from
 * `value`: a caller's `value="a"` must not narrow `K` below what the items
 * hold, and `readonly` items (`as const`) are accepted.
 *
 * ```ts
 * type ComboboxProps<T, K extends string = OptionKey<T>> = {
 *   items: readonly T[];
 *   value?: NoInfer<K> | null;
 * } & Accessors<T, K>;
 * ```
 */
export type Accessors<T, K extends string = OptionKey<T>> = [T] extends [
  Option<string>,
]
  ? ItemAccessors<T, K>
  : ItemAccessors<T, K> &
      Required<Pick<ItemAccessors<T, K>, "getKey" | "getLabel">>;

/**
 * What an `item` snippet receives beside the item (C-SNIPPET-1). A component
 * with more to say extends it as `<Name>ItemState`.
 */
export interface ItemState {
  /** The item's key is in the selection. */
  selected: boolean;
  /** `getDisabled` returned `true` or a reason. */
  disabled: boolean;
  /** The item has the virtual focus (the active descendant). */
  highlighted: boolean;
  /** The item's position in the rendered list, 0-based. */
  index: number;
}

/** How many items a collection lets the user select. */
export type SelectionMode = "none" | "single" | "multiple";
