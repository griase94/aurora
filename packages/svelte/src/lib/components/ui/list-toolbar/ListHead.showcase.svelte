<script module lang="ts">
  import { ListHead, SortButton, PRIMARY_COMPACT, PRIMARY_LABEL, TOOLBAR_BUTTON, type ToolbarAction } from "./index.js";
  import { Button } from "../button/index.js";
  import FilterChips from "../FilterChips.svelte";
  import { EntityRow, EntityList } from "../entity-row/index.js";
  import { StatusPill } from "../status-pill/index.js";
  import { Money } from "../money/index.js";
  import { page } from "$app/state";
  import { BEITRAG, BEITRAG_OFFEN_IDS, BEITRAG_UEBERFAELLIG_IDS, MEMBERS, OPEN_CLAIM_KIND, REGELBEITRAG_CENTS, YEAR } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import Plus from "@lucide/svelte/icons/plus";
  import Send from "@lucide/svelte/icons/send";
  import Download from "@lucide/svelte/icons/download";
  import CheckCheck from "@lucide/svelte/icons/check-check";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  // The lens decides the rows: "Offen" holds exactly the open members.
  const LENS = "sc-lens";
  const OPEN = new Set<string>(BEITRAG_OFFEN_IDS);
  const LENSES = [
    { value: "", label: "Alle", count: BEITRAG.mitglieder },
    { value: "offen", label: "Offen", count: BEITRAG.offen },
    { value: "bezahlt", label: "Bezahlt", count: BEITRAG.bezahlt },
  ];
  const SORT = [
    { value: "name", label: "Name A–Z" },
    { value: "beitritt", label: "Zuletzt beigetreten" },
    { value: "offen", label: "Offener Betrag" },
  ];
  const ACTIONS: ToolbarAction[] = [
    { id: "sc-remind", label: "Erinnern", icon: Send, count: BEITRAG.offen, inlineFrom: "lg", onclick: () => {} },
    { id: "sc-export", label: "CSV", icon: Download, inlineFrom: "xl", onclick: () => {} },
    { id: "sc-select", label: "Auswählen", icon: CheckCheck, inlineFrom: "never", onclick: () => {} },
  ];

  export const entry: ShowcaseEntry = {
    id: "list-head",
    title: "ListHead",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte",
    importFrom: "@aurora/svelte/list-toolbar",
    importName: "ListHead",
    parts: ["list-state-line", "search-mode", "sort-button", "toolbar-actions", "toolbar-overflow"],
    partArgs: { "list-state-line": { state: true } },
    partSelectors: {
      "list-state-line": '[data-slot="list-state"]',
      "search-mode": '[data-testid="list-head-search-bar"], [data-testid="member-search"], [data-testid="list-head-search"]',
      "sort-button": '[data-testid="sc-member-sort"]',
      "toolbar-actions": '[data-testid="list-head-overflow"], [data-testid="toolbar-overflow"]',
      "toolbar-overflow": '[data-testid="list-head-overflow"], [data-testid="toolbar-overflow"]',
    },
    tileShape: "hero",
    tileWidth: 640,
    line: { en: "The head of every list: title, lens, search, tools, state", de: "Der Kopf jeder Liste: Titel, Linse, Suche, Werkzeuge, Zustand" },
    keywords: ["list", "toolbar", "search", "filter", "sort", "header", "liste", "suche", "lens"],
    stage: { mode: "frame", vp: "768", height: 720 },
    controls: {
      state: { type: "boolean", default: false, label: { en: "filtered (state line)", de: "gefiltert (Zustandszeile)" } },
      actions: { type: "boolean", default: true, label: { en: "toolbar actions", de: "Werkzeuge" } },
      titled: { type: "boolean", default: true, label: { en: "title (off: the page owns its h1)", de: "Titel (aus: die Seite hat ihre eigene h1)" } },
    },
    playground,
    tile,
    code: (a) =>
      `<ListHead${a["titled"] === false ? "" : '\n  title="Mitglieder"'}\n  meta={metaLine}\n  primary={primaryAction}\n  search={{ value: q, placeholder: "Name oder E-Mail", ariaLabel: "Mitglieder durchsuchen", testId: "member-search", onInput: (v) => (q = v) }}\n  lens={lensChips}\n  sort={sortControl}${a["actions"] === false ? "" : "\n  {actions}"}${a["state"] ? '\n  state={{ resultCount: 1, totalCount: 3, onReset: () => (q = "") }}' : ""}\n>\n  <EntityList label="Mitgliederliste"><!-- one EntityRow per member --></EntityList>\n</ListHead>\n\n{#snippet metaLine()}<span>20 Mitglieder</span><span>3 offene Beiträge</span>{/snippet}\n{#snippet primaryAction()}<Button size="row">Neues Mitglied</Button>{/snippet}\n{#snippet lensChips()}<FilterChips paramName="lens" active={page.url.searchParams.get("lens") ?? "offen"} ariaLabel="Beitragsstatus" options={lenses} />{/snippet}\n{#snippet sortControl(placement: "row" | "bar")}\n  <SortButton options={sortOptions} value={sort} onValueChange={(v) => (sort = v)} ariaLabel="Mitglieder sortieren" testId="member-sort" {placement} />\n{/snippet}`,
    codeScript: () =>
      `import { SortButton, type ToolbarAction } from "@aurora/svelte/list-toolbar";\nimport { EntityList } from "@aurora/svelte/entity-row";\nimport { Button } from "@aurora/svelte/button";\nimport { FilterChips } from "@aurora/svelte/filter-chips";\nimport { page } from "$app/state";\nimport Send from "@lucide/svelte/icons/send";\nlet q = $state("");\nlet sort = $state("name");\nconst lenses = [{ value: "", label: "Alle" }, { value: "offen", label: "Offen" }, { value: "bezahlt", label: "Bezahlt" }];\nconst sortOptions = [{ value: "name", label: "Name A–Z" }, { value: "offen", label: "Offener Betrag" }];\nfunction remind() {}\nconst actions: ToolbarAction[] = [{ id: "members-remind", label: "Erinnern", icon: Send, count: 3, inlineFrom: "lg", onclick: remind }];`,
    a11y: {
      role: "none (layout): the page's h1, a searchbox, a toolbar of buttons and a polite status line",
      focus: { en: "Every control carries the kit ring; the overflow menu returns focus to its trigger.", de: "Jedes Bedienelement trägt den Kit-Ring; das Überlaufmenü gibt den Fokus an seinen Auslöser zurück." },
      provedBy: ["packages/svelte/src/lib/components/ui/list-toolbar/ListHead.test.ts"],
    },
  };
</script>

{#snippet metaLine()}
  <span data-meta-fact>{BEITRAG.mitglieder} Mitglieder</span>
  <span data-meta-fact>{BEITRAG.offen} offene Beiträge</span>
  <span data-meta-fact>Buchungsjahr {YEAR}</span>
{/snippet}
{#snippet primaryAction()}
  <Button size="md" class={PRIMARY_COMPACT}><Plus class="size-4 shrink-0" aria-hidden="true" /><span class={PRIMARY_LABEL}>Neues Mitglied</span></Button>
{/snippet}
{#snippet lensChips()}
  <FilterChips paramName={LENS} active={page.url.searchParams.get(LENS) ?? "offen"} ariaLabel="Beitragsstatus" options={LENSES} testIdPrefix="sc-lens" />
{/snippet}
{#snippet filterTrigger(placement: "row" | "bar")}
  {#if placement === "row"}
    <button type="button" class="@max-[34rem]/list:hidden {TOOLBAR_BUTTON}"><SlidersHorizontal class="size-4 shrink-0" aria-hidden="true" />Filter</button>
  {:else}
    <Button variant="ghost" size="icon" class="@min-[34rem]/list:hidden" aria-label="Filter öffnen"><SlidersHorizontal class="size-5" aria-hidden="true" /></Button>
  {/if}
{/snippet}
{#snippet sortControl(placement: "row" | "bar")}
  <SortButton options={SORT} value="name" onValueChange={() => {}} ariaLabel="Mitglieder sortieren" testId="sc-member-sort" {placement} />
{/snippet}
{#snippet rowMeta(seit: number)}<span>Ordentliches Mitglied</span><span>seit {seit}</span>{/snippet}
{#snippet listBody()}
  {@const lens = page.url.searchParams.get(LENS) ?? "offen"}
  {@const rows = MEMBERS.filter((m) => (lens === "offen" ? OPEN.has(m.id) : lens === "bezahlt" ? !OPEN.has(m.id) : true))}
  <EntityList label="Mitgliederliste">
    {#each rows as m (m.id)}
      {@const open = OPEN.has(m.id)}
      {#snippet tr()}
        {#if BEITRAG_UEBERFAELLIG_IDS.includes(m.id)}<StatusPill tone="warn" dot>Überfällig</StatusPill>{:else if open}<StatusPill tone="open" dot>Offen</StatusPill>{:else}<StatusPill tone="success" dot>Bezahlt</StatusPill>{/if}
        <Money valueInCents={REGELBEITRAG_CENTS} kind={open ? OPEN_CLAIM_KIND : "einnahme"} class="text-lead font-semibold" />
      {/snippet}
      {#snippet meta()}{@render rowMeta(m.seit)}{/snippet}
      <EntityRow role="listitem" title="{m.nachname}, {m.vorname}" href="#/c/list-head" {meta} trailing={tr} />
    {/each}
  </EntityList>
{/snippet}
{#snippet playground(a: Args)}
  <div class="min-h-dvh w-screen px-4 py-4 sm:px-6 sm:[--au-page-pad:1.5rem]">
    {#if a.titled === false}
      <h1 class="mb-4 text-display font-semibold text-ink-900">Mitglieder</h1>
    {/if}
    <ListHead
      title={a.titled === false ? undefined : "Mitglieder"}
      meta={metaLine}
      primary={primaryAction}
      search={{ value: a.state ? "Huber" : "", placeholder: "Name oder E-Mail", ariaLabel: "Mitglieder durchsuchen", testId: "sc-member-search", onInput: () => {} }}
      lens={lensChips}
      filter={filterTrigger}
      sort={sortControl}
      actions={a.actions === false ? [] : ACTIONS}
      sticky={false}
      state={a.state ? { resultCount: 1, totalCount: BEITRAG.offen, summaryText: "„Huber“ · Offen", onReset: () => {}, onEdit: () => {} } : null}
      children={listBody}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-full">
    <ListHead title="Mitglieder" meta={metaLine} lens={lensChips} sticky={false} children={listBody} />
  </div>
{/snippet}
