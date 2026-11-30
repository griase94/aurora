/** The row shapes of the generated datasets (apps/docs/scripts/kit-gen.ts writes them). */

/** One CSS custom property, resolved in both palettes. */
export interface TokenRow {
  name: string;
  light: string;
  dark: string;
  /** The comment that stands above it in aurora.css, when there is one. */
  note?: string;
  /** aurora.css line of the light declaration. */
  line: number;
}

/**
 * Where a kit component is used in the app.
 *
 * One row per exported NAME, but the
 * numbers are the FOLDER's: every name a folder exports carries the same
 * `callers` and `siblings`, because a reader asks "who depends on this folder"
 * and a folder is what moves or gets deleted.
 */
export interface UsageRow {
  component: string;
  /** App files that import the folder. Tests, stories and the kit site excluded. */
  callers: string[];
  /** Other `ui/` folders that import this one. */
  siblings: string[];
}

/** One commit that touched a kit folder. */
export interface ChangelogRow {
  folder: string;
  entries: { date: string; subject: string; sha: string }[];
  /**
   * The build had no git history to read (a Vercel clone is shallow), so
   * `entries` is empty for a reason other than "no commit touched the folder".
   */
  unavailable?: boolean;
}

/** The ladder, as computed rather than claimed. */
export interface StatusRow {
  folder: string;
  status: "stable" | "gap" | "unverified";
  hasStory: boolean;
  hasDoc: boolean;
  hasLocalTest: boolean;
  guards: string[];
  /** App files that import the folder (tests and stories excluded). */
  callers: number;
  /** Other `ui/` folders that import this one. */
  siblings: number;
  reason: string;
}

/** One lucide icon the app actually imports. */
export interface IconRow {
  name: string;
  callers: number;
}

/** One guarded contrast pair, measured — the same list the gate blocks on. */
export interface ContrastRow {
  name: string;
  role: string;
  mode: string;
  fg: string;
  bg: string;
  floor: number;
  measured: number;
  lcPin: number;
  lcMeasured: number;
}

/** One row of Start/Choose a component (kit-gen reads chapter 03 of every page). */
export interface ChooseRow {
  intent: string;
  component: string;
  docsId: string | null;
  importLine?: string;
  group: string;
  from: string;
  /** Further pages that send a reader here with the same words (merged rows). */
  alsoFrom?: string[];
  /** `purpose`: no task names the component, its purpose sentence stands in. */
  kind: "use" | "instead" | "purpose";
  purpose?: string;
  /** Props the Instead line names with its target (`variant="lens"`). */
  props?: string[];
}

/** A component no chapter 03 names, so no Choose row leads to it. */
export interface ChooseMissing {
  component: string;
  docsId: string | null;
  group: string;
  purpose?: string;
}

/** A story title as its file declares it. */
export interface TitleRow {
  title: string;
  file: string;
  /** The page's docs id when the story file has an MDX page beside it. */
  docsId?: string | null;
}

/** Start/API charter: the charter's rules and the checker's numbers (apps/docs/scripts/kit-api.ts --dataset). */
export interface ApiCharterData {
  totals: { components: number; compliant: number; violations: number };
  sections: {
    id: string;
    title: string;
    text: string;
    do?: string;
    doLang?: string;
    dont?: string;
    dontLang?: string;
    checked: boolean;
  }[];
  /** CHARTER.md's reference component, then its caller. */
  reference?: { lang: string; code: string }[];
  rules: {
    id: string;
    title: string;
    violations: number;
    components: number;
  }[];
}
