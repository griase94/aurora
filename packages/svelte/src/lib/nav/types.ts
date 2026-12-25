import type { Component } from "svelte";
import type { Tone } from "../styles/tone.js";

/**
 * How an item decides it is the current one: `"exact"` (the path equals the
 * item's href), `"prefix"` (the path is the href or lies below it) or a
 * function of the page URL that returns true when the item is current.
 */
export type NavMatch = "exact" | "prefix" | ((url: URL) => boolean);

/** The tone of a navigation badge: the status vocabulary of the kit. */
export type NavBadgeTone = Tone;

/** One entry of a navigation tree: a link, a group of links or a section heading. */
export interface NavItem {
  /** Unique within the whole tree. */
  id: string;
  /**
   * The visible text. A soft hyphen (U+00AD) in it is the one place where the
   * word may break, in a rail or a narrow panel; it is left out of the
   * accessible name.
   */
  label: string;
  /** A shorter word for the bottom bar, where a cell has room for about ten letters; best one taken from the label, which stays the accessible name. */
  shortLabel?: string;
  /** Where the item goes. A parent without an href only toggles its children. */
  href?: string;
  /** The icon, shown in the rail and the bottom bar; without one both show the label's first letter. */
  icon?: Component;
  /** `"section"` is a labelled heading: never a link, never current. Default `"link"`. */
  kind?: "link" | "section";
  /** How the item matches the page URL. Default `"prefix"`; use `"exact"` when the href is the app root. */
  match?: NavMatch;
  /** Further paths the item stands for; each counts as a prefix match of this item. */
  represents?: string[];
  /** The nested items. */
  children?: NavItem[];
  /** Whether the group can be collapsed. Default true. */
  collapsible?: boolean;
  /** A count shown beside the label. */
  badge?: number;
  /** The tone of the badge. */
  badgeTone?: NavBadgeTone;
  /** The accessible description of the badge, for example "3 overdue". */
  badgeLabel?: string;
  /** The href leaves the app: the item never becomes current. */
  external?: boolean;
  /** Top level only: the main list or the footer list. Default `"main"`. */
  placement?: "main" | "footer";
}

/** How a side navigation lays its items out: a full list, a slim icon rail, or a full list inside a drawer panel. */
export type NavLayout = "expanded" | "rail" | "drawer";

/**
 * How a navigation marks the current item, the same in every form it takes:
 * `tint` a soft brand surface, `ink` a neutral surface with the colour in the
 * icon, `bar` a short line at the edge and no surface.
 */
export type NavMark = "tint" | "ink" | "bar";

/**
 * How tall the items under a parent are with a mouse: `compact` 32 px,
 * `regular` 36 px, `row` as tall as the parent. Under a finger all are at least 44 px.
 */
export type NavSubitemHeight = "compact" | "regular" | "row";

/**
 * What a navigation hands its `item` snippet for one item (C-SNIPPET-1): a
 * navigation's item is not selected but current.
 */
export interface NavItemState {
  /** The item is the one that stands for the page. */
  current: boolean;
  /** The item is an ancestor of the current item. */
  inTrail: boolean;
  /** The item cannot be followed. */
  disabled: boolean;
  /** The item's place in its own list, from 0. */
  index: number;
  /** How deep the item sits: 0 at the top level, sections not counted. */
  depth: number;
  /** The layout the navigation draws the item in. */
  layout: NavLayout;
  /** The item's children are shown (always false for an item without children). */
  open: boolean;
}

/** How the shell lays the navigation out. */
export type ShellSlotLayout = "sidebar" | "rail" | "drawer" | "topbar";

/** The outcome of matching a tree against a URL. */
export interface NavMatchResult {
  /** The one winning item, or null when nothing matches. */
  current: NavItem | null;
  /** The path from the top level to the current item, sections excluded. */
  trail: NavItem[];
  /**
   * How the current item matched: `"exact"` (the path equals its href),
   * `"prefix"` (the path lies below its href), `"represents"` (the path lies
   * below one of its `represents` entries) or `"function"` (its `match`
   * function said so). Null when nothing is current.
   */
  via: "exact" | "prefix" | "represents" | "function" | null;
}

/** One breadcrumb: a label and, unless it is the page itself, a link. */
export interface BreadcrumbItem {
  label: string;
  href?: string;
}
