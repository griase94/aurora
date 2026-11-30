/**
 * `parameters.kit` — the typed contract every component page fills in.
 *
 * Why a parameter object rather than hand-written MDX prose: the Handbuch's
 * rule is that rules come from SOURCE, never from typing. A chapter that reads
 * its table out of this object can be checked by a test
 * (`tests/unit/kit-parameters-staleness.test.ts`) — a chapter that was typed
 * into markdown can only be checked by a human who happens to look. The design
 * plate claimed "8 variants, 12 sizes" for a component that has 11 and 11.
 *
 * Every field below is therefore either a quotation (with the file:line it was
 * quoted from) or a key that the staleness test resolves against the component
 * source. Nothing here is decorative.
 */

import { STRINGS } from "./handbuch/strings";
import { TRACKED_SCREEN_PARTS } from "./tracked-screen-parts";

/**
 * The status ladder: `stable`, `gap`, `unverified`.
 *
 * The rule is written ONCE, in Workshop/Status board ("The ladder",
 * apps/docs/src/lib/kit/workshop/StatusBoardPage.mdx), and applied by `status()` in
 * `apps/docs/scripts/kit-gen.ts`. It is deliberately not restated here: two copies of it
 * already disagreed once (this comment asked for axe and a co-located test, the
 * generator for neither). This field is what the author CLAIMS; the generated
 * `kit-status.json` is what the site shows when the two disagree.
 */
export type KitStatus = "stable" | "gap" | "unverified";

/** Where the component came from, which decides who may change its behaviour. */
export type KitLineage =
  /** A bits-ui primitive re-exported with house classes: upstream owns the a11y. */
  | "bits-ui"
  /** Stock shadcn-svelte, untouched beyond tokens. */
  | "shadcn-stock"
  /** Stock shadcn-svelte that this repo has since changed on purpose. */
  | "kit-modified"
  /** Written here, owned here. */
  | "kit-original";

/** A deprecated prop value that still renders, as its canonical target. */
export interface KitAlias {
  /** The prop the value belongs to, e.g. "variant". */
  kind: string;
  /** The old name. */
  from: string;
  /** What it renders as. */
  to: string;
}

/** One numbered part in the Anatomy overlay. */
export interface KitAnatomyPart {
  /** The number drawn on the overlay; 1-based, in reading order. */
  n: number;
  /** English label, one short noun phrase, e.g. "Label". */
  label: string;
  /**
   * A selector the component ALREADY emits — in practice a `[data-slot="…"]`.
   * Never add an attribute to a component just so the site can point at it;
   * if there is nothing to point at, that is a finding for chapter 07, not a
   * reason to edit the component. The staleness test resolves this against
   * the component's own source.
   */
  selector: string;
}

/** One row of the Keyboard table. */
export interface KitKeymapRow {
  /** The keys as a reader presses them, in English, e.g. "Arrow right". */
  keys: string;
  /** What happens, in English, one sentence, verb first. */
  effect: string;
  /**
   * "Proven by" — the EXPORT NAME of a story in the same file whose
   * `play()` proves this row. The staleness test fails when it names a story
   * that does not exist, so the column can never become decoration.
   */
  provenBy: string;
}

/** One rung of the size canon. */
export interface KitCanonRow {
  /** The size key as the component names it, e.g. "default". */
  size: string;
  /** The class chain that produces it, quoted from source. */
  classes: string;
  /** The rule it has to satisfy, in English, e.g. "44 px hit area". */
  guard: string;
}

/**
 * WHICH violations an `axeRule` excuses. Never the whole component: the entry
 * sits on the META and so reaches every story, and an unscoped rule id turned
 * contrast off for all sixteen Button stories because one tint variant fails.
 */
export interface KitAxeScope {
  /**
   * CSS selector. A violating node is excused only when it, or one of its
   * ancestors, matches — `[data-variant="destructive"]`, a `data-testid`, the
   * class the component writes for the faulty part.
   */
  target: string;
  /** Story names as in the sidebar ("All variants"). Omitted: every story. */
  stories?: string[];
  /** The page theme the gap shows in. Omitted: both. */
  themes?: ("Light" | "Dark")[];
}

/** A gap the site makes visible instead of hiding — or, as `kind: "note"`, a remark. */
export interface KitKnownIssue {
  /** ISO date the gap was recorded. A gap without a date is a rumour. */
  date: string;
  /** What is wrong, in English, one sentence. */
  what: string;
  /**
   * Where it is, as `path:line` or an issue/PR reference. The public build
   * drops a value that names a file of the app itself (`src/...`).
   */
  where: string;
  /**
   * `gap` (the default) is a defect of the component: it puts the page on the
   * `gap` rung. `note` is something the page wants on record that is NOT a
   * defect — a design choice, or a fact the ladder already measures (caller
   * counts) — and counts for nothing. A note never carries an `axeRule`.
   */
  kind?: "gap" | "note";
  /**
   * An axe rule id the component fails because of the gap, e.g.
   * "color-contrast". apps/docs/tests/kit/axe-stories.spec.ts excuses it ONLY for the
   * nodes `axeScope` names, and goes red once it stops firing there.
   */
  axeRule?: string;
  /** Required with `axeRule`. */
  axeScope?: KitAxeScope;
}

/** One dated ruling that shaped the component. */
export interface KitHistoryRow {
  /** ISO date. */
  date: string;
  /**
   * The reference app's pull request, as `app#347`. Omitted when there is
   * none: never an empty string, a branch name or a campaign label.
   */
  pr?: string;
  /** What was decided, in English, one sentence. */
  ruling: string;
  /**
   * Where the decision is written down, as `path:line` or a name. Omitted
   * when it is only in the history: never a commit sha or a branch name.
   */
  ref?: string;
}

/** The whole contract. */
export interface KitParameters {
  /**
   * What the page's header prints as its title. Omitted: the last segment of
   * the CSF title ("Components/Actions/Button" is "Button").
   */
  name?: string;
  /**
   * The address of the page's Markdown twin, `c/<slug>.md` (the "Markdown for
   * agents" row), when it is not the kebab of the title's last segment
   * ("Facet bodies" is the page of FacetBody, so `facet-body`). A unit test
   * holds it against kit-gen's slug.
   */
  slug?: string;
  /**
   * Repo-relative folder of the component: the key of its status, its recent
   * changes and its provenance. Omitted: the folder of `source`.
   */
  folder?: string;
  /**
   * The line a reader copies from the header, e.g.
   * `import { Button } from "@aurora/svelte/button";`. A Patterns page passes
   * a sentence here instead. kit-gen reads it from the page's source text, so
   * write it as a string literal or a module-level `IMPORT_LINE` constant.
   */
  importLine?: string;
  /**
   * The name the usage inventory keys on (`kit-usage.json`), when it is not
   * the page's name: `formatMoney` for Money, `StatTile` for StatTiles.
   */
  usage?: string;
  /**
   * A component that just landed and has its adoption planned: the sentence
   * that says where it goes next. The Usage chapter shows it neutrally
   * instead of the deletion-candidate warning while no app file calls it.
   */
  usagePlanned?: string;
  status: KitStatus;
  /**
   * A component the kit keeps only for old callers: what to use instead.
   * The public status reads "Deprecated" (status-ladder.ts `publicStatus`).
   */
  deprecated?: { use: string };
  /** One English sentence: what this component is FOR. Not what it looks like. */
  purpose: string;
  lineage: KitLineage;
  /** Repo-relative path of the component itself, e.g. "packages/svelte/src/lib/components/ui/button/button.svelte". */
  source?: string;
  anatomy?: KitAnatomyPart[];
  keymap?: KitKeymapRow[];
  canon?: KitCanonRow[];
  /** Old prop values the component still accepts: a closed table after the props (the API chapter). */
  aliases?: KitAlias[];
  /**
   * The CSS custom properties this component actually reaches for. The
   * staleness test asserts each one appears in the component's source or in a
   * class constant it imports — a token listed here that the class chain does
   * not use is red.
   */
  tokens?: string[];
  /** Sibling components a reader should consider instead, by title. */
  related?: string[];
  /** Test files that hold this component's behaviour in place. */
  guards?: string[];
  knownIssues?: KitKnownIssue[];
  history?: KitHistoryRow[];
}

/**
 * Widen Storybook's `parameters` for the pages and blocks that read it.
 *
 * Declared as an interface rather than a module augmentation of Storybook's
 * `Parameters`: the augmentation would make `kit` look optional-but-known on
 * every story in the repo, including the ones that legitimately have none.
 */
export interface WithKit {
  kit: KitParameters;
}

/** Narrow an unknown story context down to its kit parameters. */
export function kitOf(parameters: unknown): KitParameters | null {
  const kit = (parameters as { kit?: unknown } | null | undefined)?.kit;
  return kit && typeof kit === "object" ? (kit as KitParameters) : null;
}

// The list lives in its own module so the public build can answer it empty
// (.storybook/public-elide.ts): no app file path may reach its bundle.
export { TRACKED_SCREEN_PARTS };

/**
 * The key kit-gen files a page's status, recent changes and provenance under
 * (`kitTargets()` in apps/docs/scripts/kit-gen.ts), or undefined for a page
 * kit-gen does not track.
 *
 * kit-gen keys a component that lives in a FOLDER (`ui/button/`, `product/x/`,
 * `charts/x/`) by the folder, and a single-file component (`ui/ProblemFlag.svelte`,
 * `layout/PageShell.svelte`, the named admin and files components) by the FILE.
 * `dirname(source)` is wrong for the second kind: it names `components/ui`,
 * which no row carries. A page whose source is not under `components/` (the
 * Patterns pages live in the docs app) has no row either.
 */
export function kitFolderOf(
  kit: Pick<KitParameters, "folder" | "source">,
): string | undefined {
  const source = kit.source;
  const keyed = (path: string | undefined) => {
    if (!path || !/(^|\/)components\//.test(path)) return undefined;
    // admin/ and files/ hold screens: only the named parts have a row.
    if (/(^|\/)components\/(?:admin|files)\//.test(path))
      return TRACKED_SCREEN_PARTS.includes(path) ? path : undefined;
    return path;
  };
  if (kit.folder) {
    // A folder that is a components root (`.../components/ui`) is no key: the
    // page is a single file in it.
    const isRoot = /(^|\/)components\/(?:ui|layout|product|charts)$/.test(
      kit.folder,
    );
    if (!isRoot) return keyed(kit.folder);
  }
  if (!source || !keyed(source)) return undefined;
  const inFolder = /^(.*\/components\/(?:ui|product|charts)\/[^/]+)\/.+$/.exec(
    source,
  );
  return inFolder ? inFolder[1] : source;
}

/**
 * The label for each rung of the ladder, used by StatusBadge and the Status
 * board. The text lives in the Handbuch's one strings module; this name stays
 * so existing importers keep working.
 */
export const STATUS_LABEL: Record<KitStatus, string> = STRINGS.status;
