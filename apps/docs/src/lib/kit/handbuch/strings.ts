/**
 * Every fixed UI label the Handbuch blocks print, in one place.
 *
 * English is the source language (owner decision, 25.09.2026: developer-facing surfaces
 * are English first). A second locale would be a second object of exactly this
 * shape plus a switch that picks one; neither exists yet, on purpose.
 *
 * What does NOT belong here: product copy a component renders (that stays
 * German and lives in the component), and prose a page writes about itself
 * (that lives in its `.mdx` or `parameters.kit`).
 *
 * Grouped per block, so a block reads `STRINGS.<block>.<label>`. A label that
 * interpolates a value is a function, which keeps word order a locale's own
 * business instead of the markup's.
 */
export const STRINGS = {
  /** Shared by every block that reads a generated file. */
  common: {
    /** Split around the command, which the blocks render as `<code>`. */
    notGenerated: {
      before: "Not generated yet:",
      command: "pnpm kit:gen",
      after: "fills this in.",
    },
    empty: "—",
  },

  /** The theme names as a reader sees them; keys are the `theme` global's values. */
  themes: {
    Light: "Light",
    Dark: "Dark",
    Both: "Both",
  },

  /** The status ladder (`KitStatus`). */
  status: {
    stable: "Stable",
    gap: "Known gap",
    unverified: "Unverified",
  },

  pageHeader: {
    /** The meta row under the title: what the facts in it are, for a screen reader. */
    metaLabel: "About this component",
    statusLabel: "Status",
    lineageLabel: "Origin",
    copyImport: "Copy the import line",
    /** Where the component comes from, in a reader's words. */
    lineage: {
      "bits-ui": "Built on bits-ui",
      "shadcn-stock": "From shadcn-svelte",
      "kit-modified": "From shadcn-svelte, reworked",
      "kit-original": "Aurora original",
    },
    /** A hover title that says who owns the behaviour (the old lineage line). */
    lineageTitle: {
      "bits-ui": "bits-ui owns the keyboard and screen-reader behaviour",
      "shadcn-stock": "Stock shadcn-svelte; Aurora sets only the tokens",
      "kit-modified": "Started from shadcn-svelte and changed on purpose",
      "kit-original": "Written and owned by Aurora",
    },
    atlas: "View in Atlas",
    atlasTitle: (name: string) => `${name} in the Aurora Atlas`,
    deprecatedUse: (use: string) => `Use ${use} instead.`,
  },

  /** The internal-only maintainer chapter (blocks/Maintainer.tsx). */
  maintainer: {
    heading: "For maintainers",
    summary: "Usage in the app, rulings, guards and recent commits",
    summaryNoUsage: "Rulings, guards and recent commits",
    usage: "Usage in the app",
  },

  statusBadge: {
    disputed: (claimed: string, reason: string) =>
      `Page says “${claimed}”; measured: ${reason}`,
  },

  /** The page's minimal example (KitExample). */
  example: {
    heading: "Minimal example",
    lead: "Copy it, then change the labels. Imports are the package entries.",
    copy: "Copy the example",
    codeLabel: (name: string) => `${name} example, Svelte code`,
  },

  /** The Markdown twin of a page (KitAgentLinks). */
  agentLinks: {
    label: "Markdown for agents",
    copy: "Copy as Markdown",
    copied: "Copied",
    failed: "Copy failed: open the .md instead",
    open: "Open .md",
    copiedAnnouncement: "The page as Markdown is on the clipboard.",
    failedAnnouncement:
      "The clipboard refused. Use the Open .md link and copy from there.",
  },

  /** CopyButton, shared by CodeBlock, PageHeader and Choose. */
  copy: {
    copy: "Copy",
    copied: "Copied",
    failed: "Copy failed: select the text",
    copiedAnnouncement: "Copied to the clipboard.",
    failedAnnouncement:
      "The clipboard refused. The text is selected; copy it with your keyboard.",
  },

  codeBlock: {
    copyLabel: (what: string) => `Copy the ${what}`,
  },

  /** Names of the keyboard-scrollable regions (ScrollRegion). */
  scroll: {
    table: (what: string) => `${what} table`,
    keymap: "Keyboard table",
    sizes: "Size canon table",
    tokens: "Token table",
    contrast: (mode: string) => `Contrast pairs table, ${mode}`,
    variants: (theme: string) => `Variant matrix, ${theme}`,
    frames: "Stage frames",
    anatomy: "Anatomy specimen",
  },

  start: {
    /** One ledger sentence, split around its numbers and the board link. */
    stats: {
      stable: (stable: number, folders: number) =>
        `${stable} of ${folders} kit folders`,
      areStable: "are stable;",
      rest: (withStory: number, withDoc: number) =>
        `${withStory} have a story and ${withDoc} a page. The`,
      board: "Status board",
      boardAfter: "measures every folder; its numbers come from",
    },
    doors: {
      parts: "Parts",
      skeleton: (title: string) => `${title} skeleton`,
      pattern: "Read the pattern",
      /** The tablist that switches the one code panel. */
      tabs: "Skeleton to copy",
      /** Tab labels, keyed by the door's id. */
      tabLabels: {
        list: "List page",
        form: "Form",
        confirm: "Confirm",
      } as Record<string, string>,
      shown: (title: string) => `${title} skeleton shown.`,
    },
  },

  /** Start/API charter: the charter's rules and the checker's numbers. */
  apiCharter: {
    summary: (components: number, compliant: number, violations: number) =>
      `${components} public components; ${compliant} meet every checked rule; ${violations} recorded violations left to fix.`,
    table: "Rules and today's compliance",
    rule: "Rule",
    keep: "Components that keep it",
    open: "Violations",
    keeps: (keep: number, all: number) => `${keep} of ${all}`,
    checked: "Checked by kit-api",
    review: "Checked in review",
    breaking: (n: number) =>
      n === 0
        ? "Every public component keeps it."
        : `${n} public ${n === 1 ? "component breaks" : "components break"} it today.`,
    good: "Do",
    bad: "Don't",
    code: (id: string, which: string) => `${id}: ${which}`,
    reference: ["ChoiceList.svelte", "A caller", "messages.ts"],
  },

  choose: {
    search: "What do you want to do?",
    searchHint:
      "Filter by task, component or group, e.g. “filter”, “money”, “confirm”.",
    intent: "When you want to",
    component: "Use",
    importLine: "Import",
    count: (shown: number, total: number, names = 0) => {
      const tasks =
        shown === total
          ? `${total} tasks`
          : `${shown} of ${total} ${shown === 1 ? "task matches" : "tasks match"}`;
      if (names === 0) return tasks;
      return `${tasks}; ${names === 1 ? "1 component name matches" : `${names} component names match`}`;
    },
    clear: "Clear the search",
    jump: "Groups",
    missingTitle: "Not reachable from a task yet",
    copyImport: (component: string) => `Copy the import line for ${component}`,
    /** The components no chapter 03 describes yet, so no task leads to them. */
    missing: (n: number) =>
      n === 1
        ? "1 component has neither a task in a “When to use” chapter nor a purpose sentence yet, so only its name finds it here. An underlined name opens its page; a name in a dashed outline has no Handbook page."
        : `${n} components have neither a task in a “When to use” chapter nor a purpose sentence yet, so only their name finds them here. An underlined name opens its page; a name in a dashed outline has no Handbook page.`,
    none: "No task matches. Try a shorter word, or clear the search and scan the groups.",
    noneButNames:
      "No task matches; the components whose name matches are listed above.",
    /** The block above the groups when the query names a component. */
    byName: "Matches by name",
    /** Under a row that matched only through the purpose sentence. */
    matchedPurpose: "Matched in its purpose:",
    /** After a jump chip whose group has nothing under the current search. */
    noMatch: "no match",
    noPage: "no Handbook page",
    /**
     * Before the props an Instead row names: "Two lenses … with variant="lens"".
     * Spaces included: Svelte trims whitespace at the edge of a block.
     */
    with: " with ",
    and: ", ",
    via: (from: string) => `from the ${from} page`,
    insteadOf: (from: string[]) =>
      `instead of ${from.length > 1 ? `${from.slice(0, -1).join(", ")} or ${from[from.length - 1]}` : from[0]}`,
    groups: {
      Undocumented: "No page yet",
    } as Record<string, string>,
  },

  titleMap: {
    from: "Title today",
    to: "Moves to",
    state: "State",
    done: "Moved",
    pending: "To move",
    gone: "Not in the build",
    note: "Why",
    /**
     * Names its population: these are sidebar titles, not kit folders, so the
     * total is not Start's "have a page" count.
     */
    summary: (pending: number, total: number) =>
      (pending === total
        ? `None of the ${total} sidebar titles in this map has moved yet: every row below is still to move.`
        : `${pending} of the ${total} sidebar titles in this map still carry their old title.`) +
      " A title is a sidebar entry, not a kit folder, so this is not the folder count on Start.",
  },

  usage: {
    appCallers: (n: number) =>
      n === 1
        ? "1 app file imports it (tests and stories excluded)"
        : `${n} app files import it (tests and stories excluded)`,
    siblings: (n: number) =>
      n === 1 ? "Used by 1 kit sibling" : `Used by ${n} kit siblings`,
    planned: "No app file imports it yet; its adoption is planned:",
    none: "No app file imports this folder. A component nobody calls is a candidate for deletion, not a reserve; the decision belongs on the Status board, not in this folder.",
  },

  stage: {
    themeLegend: "Theme",
    widthLegend: "Width",
    widthFree: "free",
    overlayLabel: "Inspect",
    /** The narrow Stage's toggle for Width, Inspect and the isolated view. */
    more: "More",
    overlays: {
      none: "None",
      anatomy: "Anatomy",
      keyboard: "Keyboard",
      focus: "Focus",
    },
    openIsolated: "Open isolated",
    dragWidth: "Frame width",
    hitArea: (subject: string, px: number) =>
      subject ? `Hit area of ${subject} ${px} px` : `Hit area ${px} px`,
    hitPass: "(meets the 44 min)",
    hitFail: "(under the 44 min)",
    nothingToPress: "Nothing to press: no hit area to measure",
    radius: (value: string) => `Radius ${value}`,
    /** The measured box; names the first of several components. */
    box: (w: number, h: number, instances: number) =>
      `${Math.round(w)} × ${Math.round(h)} px` +
      (instances > 1 ? ` (first of ${instances})` : ""),
    /** The readout's subject when the specimen is a composite with no slot name. */
    specimen: "Specimen",
    measuring: "Measuring …",
    axeRunning: "axe running …",
    axeNotRun: "Checked in CI",
    axeInlineScope:
      "Rules about the whole document (landmarks, duplicate ids) are skipped: this page holds many specimens.",
    axeClean: "axe: 0 violations (contrast on)",
    axeFindings: (list: string) => `axe: ${list}`,
    recheck: "Re-check",
    runAxe: "Run axe here",
    /** The inline specimen's width: it is the column, not a frame. */
    pageWidthTitle:
      "The width of this column. Pick 390, 768 or drag the handle for a frame of that width.",
  },

  stageFrame: {
    measuredTitle: (asked: number) =>
      `Measured inside the frame; the Stage asked for ${asked} px.`,
    frameTitle: (theme: string) => `Stage ${theme}`,
    anatomyMissing: (selectors: string) =>
      `Anatomy with no match: ${selectors}`,
    tabPin: (n: number) => `Tab ${n}`,
  },

  anatomy: {
    /** Split around the constant's name, which renders as `<code>`. */
    owning: {
      before: "This component inherits its class chain from",
      after: "instead of repeating it.",
    },
    /** Why a legend entry has no pin (Anatomy.svelte, `absent`). */
    absent: {
      /** The part renders with no box here (a phone-only meter at 1440). */
      width: "not shown at this width",
      /** It renders outside the specimen (an open dialog, on the page body). */
      portal: "rendered outside the specimen, over the page",
      /** It renders only in another state (an open menu's surface). */
      state: "not rendered in this state",
    },
    /** A pin the region's sideways scroll has moved out of view. */
    offscreen: "scroll the specimen sideways to see it",
    /** Under a specimen wider than its column. */
    scrolls: "Wider than this column: the specimen scrolls sideways.",
    scrollsHiding: (n: number) =>
      `Wider than this column: scroll the specimen sideways for ${n === 1 ? "one more part" : `${n} more parts`}.`,
    /** A specimen none of whose parts has a pin here, by the reasons. */
    noneShown: {
      width: "Nothing of this specimen renders at this width.",
      portal:
        "This specimen renders outside its frame, over the page, so its parts carry no pins here.",
      state: "This specimen's parts render only in another state.",
      mixed:
        "None of this specimen's parts has a pin here; each line below says why.",
    },
  },

  doDont: {
    good: "Do",
    bad: "Don't",
  },

  history: {
    folder: "Source",
    rulings: "Rulings",
    noRulings: "No dated ruling recorded yet.",
    guards: "Guards",
    noGuards: "No test holds this component in place.",
    recentChanges: "Recent changes",
    noCommits: "No commit found for this source.",
    unavailable:
      "The change history is not part of this build: it needs the full git history of the repository.",
  },

  iconGrid: {
    summary: (icons: number, imports: number) =>
      `${icons} icons, ${imports} imports.`,
  },

  keymap: {
    none: "No keyboard operation: the component takes no focus.",
    key: "Key",
    effect: "Effect",
    provenBy: "Proven by",
  },

  knownIssues: {
    none: "No open gap recorded.",
    axeRule: (rule: string, target: string | undefined) =>
      ` · axe rule ${rule}${target ? ` on ${target}` : ""}`,
    note: "Note",
  },

  sizes: {
    none: "No size canon recorded: the component has one geometry.",
    size: "Size",
    classes: "Class chain",
    guard: "Guard",
    /** Split around the `md:` reference. */
    note: {
      before:
        "Measured in frames of their own at 375 and 1280 px viewport width, not in a narrow container. An",
      after:
        "rule reads the viewport width, not the width of the box it stands in.",
    },
  },

  states: {
    /** Keyed by `StateKey` — the values pages pass, which stay unchanged. */
    labels: {
      ruhe: "Rest",
      hover: "Hover",
      fokus: "Focus",
      gedrueckt: "Pressed",
      gesperrt: "Disabled",
      laeuft: "Busy",
      ungueltig: "Invalid",
      "fokus-ungueltig": "Focus + invalid",
      lesen: "Read-only",
      kopiert: "Copied",
    },
  },

  contrast: {
    /** Split around the two code references. */
    intro: {
      count: (n: number) => `${n} guarded pairs.`,
      before: "These numbers are measured, not typed: they come from",
      middle: ", the list",
      after:
        " blocks the build on. A page that types a guarded number by hand drifts sooner or later, and always in the flattering direction.",
    },
    pair: "Pair",
    role: "Role",
    floor: "Floor",
    measured: "Measured",
    lc: "Lc (ratchet)",
    pin: (n: number) => `(pin ${n})`,
    roles: {
      body: "body text",
      nonbody: "bold or large",
      ui: "graphical object",
    } as Record<string, string>,
  },

  tokenLadder: {
    noMatch:
      "No token with this prefix in aurora.css: the family is no longer called that.",
    legend:
      "Left half Light, right half Dark. Two equal halves mean the token looks the same in both.",
    aliasOf: "alias of",
    retired: "Old names, removed next release",
    retiredUse: "use",
  },

  tokensTable: {
    none: "This component names no tokens of its own.",
    token: "Token",
    source: "aurora.css",
  },

  props: {
    /** The closed <details> under Aurora's own props: HTML and ARIA attributes the component passes through. */
    inherited: (n: number) =>
      `${n} other arg${n === 1 ? "" : "s"} (HTML attributes the element takes, snippets the stories pass)`,
    /** The caption over the Playground's second Controls table. */
    otherArgs: "Other args: HTML attributes the element takes",
    /** The closed <details> after the table: names the component still renders but will drop. */
    aliases: (n: number) => `Old names (${n}, deprecated)`,
    /** The accessible names of the scroll regions around the API tables, named only while a table overflows. */
    scrollOwn: "Props table",
    scrollInherited: "Inherited props table",
    scrollAliases: "Old names table",
    aliasProp: "Prop",
    aliasOld: "Old name",
    aliasNew: "Renders as",
    /** A family's other parts under the Root's table. */
    partsHeading: "Parts",
    partsLead: (family: string, root?: string) =>
      `${family} is a family: ${root ? `the table above is ${root}'s. ` : ""}Each part below has its own props.`,
    partsPassthrough:
      "These parts declare no props of their own: they take their primitive's props, and any element attribute.",
    partName: "Part",
    partType: "Props type",
    partsRest: "the element's attributes",
    scrollPart: (part: string) => `${part} props table`,
    scrollPassthrough: "Parts without props of their own",
  },

  variantMatrix: {
    /** Header of the one column when a component has no size axis (screen readers only). */
    specimenHeader: "Specimen",
    variantHeader: "Variant",
    forbidden: "not allowed",
  },
} as const;

export type HandbuchStrings = typeof STRINGS;

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the apps/docs/src/lib/kit/**
// fence in src/app.css, for a file that is neither a story nor a page). This
// file is its only writer and the app's CSS must never contain it:
// rotate-[17deg]
