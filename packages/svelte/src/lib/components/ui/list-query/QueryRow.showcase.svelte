<script module lang="ts">
  import QueryScreen, { type ScreenKind } from "../../../../../../../apps/docs/src/lib/kit/list-query/QueryScreen.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
  import ViewportBox from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/ViewportBox.svelte";
  import type { Loc } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // The list query family on the kit's large Verein: the real controller
  // over the fixture rows, with an in-memory URL in place of the router
  // (the harness the Handbook pages draw too).
  const STATES = ["rest", "searched", "searched by phone", "filtered", "nothing found", "selecting"] as const;
  type State = (typeof STATES)[number];

  /** What each state writes into the list's URL, per list. */
  const SEARCH: Record<State, Partial<Record<ScreenKind, string>>> = {
    rest: {},
    searched: { members: "?q=mueller", inbox: "?q=mueller", feed: "?q=mueller" },
    // A hit in a field the row does not show (the phone): the MatchNote says where.
    "searched by phone": { members: "?q=089%2099998", inbox: "?q=mueller", feed: "?q=mueller" },
    filtered: { members: "?beitrag=offen", inbox: "?kategorie=Bewirtung&betragMin=5000", feed: "?belegFehlt=true" },
    "nothing found": {
      members: "?q=Anna%20Mueler&role=f%C3%B6rdermitglied&status=ausgetreten",
      inbox: "?q=Zwetschgendatschi&belegFehlt=true",
      feed: "?q=Zwetschgendatschi&belegFehlt=true",
    },
    selecting: {},
  };
  const kindOf = (a: Args) => String(a.list ?? "members") as ScreenKind;
  const stateOf = (a: Args) => String(a.state ?? "rest") as State;

  /** A part drawn only inside an open facet: the trigger that opens it is outlined. */
  const viaTrigger: Loc = {
    en: "Drawn inside a facet's popover (or the phone's FilterSheet): press a trigger on the stage to open it. The route outlines the trigger.",
    de: "Steht im Popover einer Facette (oder im FilterSheet am Handy): einen Auslöser auf der Bühne drücken, um sie zu öffnen. Die Route umrandet den Auslöser.",
  };
  const TRIGGER = '[data-slot="facet-trigger"]';

  export const entry: ShowcaseEntry = {
    id: "query-row",
    title: "QueryRow",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/list-query/QueryRow.svelte",
    importFrom: "@aurora/svelte/list-query",
    importName: "QueryRow",
    // A whole page head with its list: a 2×2 tile, as MemberShell (a
    // 2×1 tile scaled its 400 px page box to 37 %).
    tileShape: "hero",
    tileWidth: 760,
    line: { en: "Search, facets, views and the result line of a list", de: "Suche, Facetten, Ansichten und Ergebniszeile einer Liste" },
    keywords: ["search", "filter", "facet", "query", "list", "views", "suche", "filtern", "treffer", "list query"],
    stage: { mode: "frame", height: 860, width: "wide", vp: "768" },
    controls: {
      list: {
        type: "select",
        options: ["members", "inbox", "feed"],
        default: "members",
        label: { en: "list", de: "Liste" },
      },
      state: {
        type: "select",
        options: [...STATES],
        default: "rest",
        label: { en: "state", de: "Zustand" },
      },
    },
    parts: [
      "search-field",
      "facet-trigger",
      "view-tabs",
      "result-line",
      "highlight",
      "match-note",
      "list-continuation",
      "no-results",
      "active-filters",
      "select-all-matching",
      "facet-popover",
      "facet-menu",
      "facet-body",
      "enum-facet",
      "entity-facet",
      "date-range-facet",
      "money-range-facet",
      "flag-facet",
      "filter-sheet",
      "facet-rail",
    ],
    partArgs: {
      highlight: { state: "searched" },
      "match-note": { list: "members", state: "searched by phone" },
      "no-results": { state: "nothing found" },
      "active-filters": { state: "filtered" },
      "select-all-matching": { state: "selecting" },
      "entity-facet": { list: "inbox" },
      "date-range-facet": { list: "inbox" },
      "money-range-facet": { list: "inbox" },
      "flag-facet": { list: "inbox" },
    },
    partSelectors: {
      "no-results": '[data-testid="list-query-no-results"]',
      "active-filters": '[data-slot="active-filters"], [data-slot="facet-trigger"][data-active]',
      "match-note": '[data-slot="match-note"]',
      "facet-popover": TRIGGER,
      "facet-menu": '[data-testid="list-query-menu"], [data-slot="facet-trigger"]',
      "facet-body": TRIGGER,
      "enum-facet": TRIGGER,
      "entity-facet": TRIGGER,
      "date-range-facet": TRIGGER,
      "money-range-facet": TRIGGER,
      "flag-facet": TRIGGER,
      "filter-sheet": '[data-testid="list-query-filter-button"], [data-slot="query-row"]',
      "facet-rail": '[data-slot="query-row"]',
    },
    partNotes: {
      "facet-popover": viaTrigger,
      "facet-menu": {
        en: "„+ Filter“: the facets that did not fit the row, one menu.",
        de: "„+ Filter“: die Facetten, die nicht in die Zeile passten, in einem Menü.",
      },
      "facet-body": viaTrigger,
      "enum-facet": viaTrigger,
      "entity-facet": viaTrigger,
      "date-range-facet": viaTrigger,
      "money-range-facet": viaTrigger,
      "flag-facet": viaTrigger,
      "filter-sheet": {
        en: "Below md the facets move into one sheet behind „Filter (n)“: set the stage to 390 to see it.",
        de: "Unter md wandern die Facetten in ein Sheet hinter „Filter (n)“: die Bühne auf 390 stellen, um es zu sehen.",
      },
      "facet-rail": {
        en: "From 2240 px with `rail`, the facets dock beside the list; only the search stays in the row.",
        de: "Ab 2240 px mit `rail` docken die Facetten neben der Liste an; nur die Suche bleibt in der Zeile.",
      },
      "active-filters": {
        en: "In the shipped row every active facet is its own trigger (outlined); ActiveFilters draws the same values as removable chips in the filter-button layout and in the phone's summary.",
        de: "In der ausgelieferten Zeile ist jede aktive Facette ihr eigener Auslöser (umrandet); ActiveFilters zeigt dieselben Werte als entfernbare Chips im Filter-Knopf-Layout und in der Zusammenfassung am Handy.",
      },
      "match-note": {
        en: "Says where a row matched when the hit is in a field the row does not show (here the phone number).",
        de: "Sagt, wo eine Zeile getroffen wurde, wenn der Treffer in einem Feld liegt, das die Zeile nicht zeigt (hier die Telefonnummer).",
      },
      highlight: {
        en: "Marks the matched letters in each row of a searched list.",
        de: "Markiert die gefundenen Buchstaben in jeder Zeile einer durchsuchten Liste.",
      },
      "no-results": {
        en: "The empty answer: what narrowed it, and a way to widen it again.",
        de: "Die leere Antwort: was eingegrenzt hat, und ein Weg, wieder zu weiten.",
      },
    },
    playground,
    tile,
    // Declares every name it uses, so it type-checks pasted alone (polish:
    // MEMBERS_DEF, options, countFor and EntityList were bare names).
    code: () =>
      `<ListHead title="Mitglieder" query={{ query, parts: LIST_QUERY_PARTS }}>\n  <!-- the rows: an EntityList in the app -->\n  {#each data.result.rows as m (m.id)}<p>{m.name}</p>{/each}\n</ListHead>`,
    codeScript: () =>
      [
        `import { createListQuery } from "@aurora/svelte/list-query";`,
        `import type { ListQueryDef, ListQueryResult } from "@aurora/svelte/query";`,
        `import { ListHead } from "@aurora/svelte/list-toolbar";`,
        `// The query layer's parts: ListHead loads none of them itself.`,
        `import { LIST_QUERY_PARTS } from "@aurora/svelte/list-query";`,
        `import { useAurora } from "@aurora/svelte/context";`,
        `import { page } from "$app/state";`,
        `type Member = { id: string; name: string };`,
        `// The load names the list's search fields, facets and sorts (def)`,
        `// and answers each URL with its result.`,
        `let { data }: { data: { def: ListQueryDef; result: ListQueryResult<Member> } } = $props();`,
        `// Aurora's router follows the SvelteKit major: kit 2 and 3 both work.`,
        `const { router } = useAurora();`,
        `const query = createListQuery(data.def, page.url, data.result, {`,
        `  navigate: (url, { replace }) => router.goto(url, { replaceState: replace, keepFocus: true, noScroll: true }),`,
        `});`,
      ].join("\n"),
    a11y: {
      role: "search, named by the list (one search landmark per list)",
      focus: {
        en: "The tab order is the reading order: views, search, triggers, „+ Filter“, sort, the quick row, the result line's reset, then the list.",
        de: "Die Tab-Reihenfolge ist die Lesereihenfolge: Ansichten, Suche, Auslöser, „+ Filter“, Sortierung, die Schnellzeile, das Zurücksetzen der Ergebniszeile, dann die Liste.",
      },
      provedBy: ["packages/svelte/src/lib/components/ui/list-toolbar/ListHead.query.test.ts", "tests/unit/list-query/row-model.test.ts"],
    },
  };
</script>

<!-- The Handbook has no tab bar and no FAB under the screen, so their
     offsets are zero here. Each list and state is its own screen: the
     harness builds its controller once, so a change remounts it. -->
{#snippet screen(kind: ScreenKind, state: State, cap: number)}
  <div class="mx-auto w-full max-w-[75rem] px-4 py-6 sm:px-6 md:px-8" style="--tabbar-h: 0px; --fab-overhang: 0px">
    {#key `${kind}|${state}`}
      <QueryScreen {kind} search={SEARCH[state][kind]} selecting={state === "selecting" ? "all" : undefined} {cap} />
    {/key}
  </div>
{/snippet}
{#snippet playground(a: Args)}{@render screen(kindOf(a), stateOf(a), 5)}{/snippet}
<!-- A page-sized box: the query row is a page's head, and laid out free on
     the wall it grew until its text fell to 2.5 px. -->
<!-- On a phone wall the box fits its content (phoneFit): main's list-query
 added the „davon zu erstatten“ line, and at a fixed 560 px CI's
     fonts wrapped a row's meta by one more line and clipped it (wall at 640). -->
{#snippet tile()}<ViewportBox width={760} height={400} phoneFit>{@render screen("inbox", "filtered", 3)}</ViewportBox>{/snippet}
