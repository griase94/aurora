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
  /** The visible text. */
  label: string;
  /** Where the item goes. A parent without an href only toggles its children. */
  href?: string;
  /** The icon, shown in the rail and the bottom bar. */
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
