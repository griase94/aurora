<script module lang="ts">
  import { Tabs, tabId, tabPanelId } from "./index.js";
  import { MEMBERS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const TABS = [
    { id: "uebersicht", label: "Übersicht" },
    { id: "beitraege", label: "Beiträge", count: 1 },
    { id: "spenden", label: "Spenden" },
    { id: "belege", label: "Belege", count: 12 },
  ];
  const PANEL: Record<string, string> = {
    uebersicht: `Anna ist seit April ${MEMBERS[0].seit} Mitglied und hat den Beitrag 2026 schon gezahlt.`,
    beitraege: "Ein Beitrag ist noch offen: 2025, 69,00 €.",
    spenden: "Zwei Spenden in diesem Jahr, beide mit Zuwendungsbestätigung.",
    belege: "Zwölf Belege, alle lesbar, keiner fehlt.",
  };
  export const entry: ShowcaseEntry = {
    id: "tabs",
    title: "Tabs",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/tabs/Tabs.svelte",
    importFrom: "@aurora/svelte/tabs",
    importName: "Tabs",
    line: { en: "Sections of one thing, with counts", de: "Abschnitte einer Sache, mit Zahlen" },
    keywords: ["tablist", "sections", "reiter", "navigation", "lens"],
    stage: { mode: "inline", width: "wide" },
    controls: {
      // "pill" is an alias of segmented (removed in the next major version): one look, shown once.
      variant: { type: "select", options: ["underline", "segmented"], default: "underline" },
      active: { type: "select", options: TABS.map((t) => t.id), optionLabels: Object.fromEntries(TABS.map((t) => [t.id, t.label])), default: "uebersicht" },
    },
    playground,
    tile,
    code: (a) =>
      `<Tabs\n  aria-label="Mitglied"${a["variant"] && a["variant"] !== "underline" ? `\n  variant="${a["variant"]}"` : ""}\n  bind:value={tab}\n  tabs={[\n    { id: "uebersicht", label: "Übersicht" },\n    { id: "beitraege", label: "Beiträge", count: 1 },\n    { id: "spenden", label: "Spenden" },\n    { id: "belege", label: "Belege", count: 12 },\n  ]}\n/>\n<div role="tabpanel" id={tabPanelId(tab)} aria-labelledby={tabId(tab)}>…</div>`,
    codeScript: (a) => `import { tabId, tabPanelId } from "@aurora/svelte/tabs";\nlet tab = $state("${a["active"] ?? "uebersicht"}");`,
    demos: [
      {
        id: "segmented",
        title: { en: "Segmented: a view switch", de: "Segmentiert: ein Ansichtswechsel" },
        note: { en: "The old SegmentedControl lens, now a Tabs variant: one track, the chosen view raised on it.", de: "Die alte SegmentedControl-Linse, jetzt eine Tabs-Variante: eine Spur, die gewählte Ansicht darauf erhaben." },
        render: segmented,
      },
    ],
    matrix: { prop: "variant", rows: ["underline", "segmented"], states: ["rest", "hover", "focus"], cell },
    rules: [
      {
        good: goodPanel,
        bad: badPanel,
        goodWhy: { en: "Render the panel the tab points at: id = tabPanelId(id), aria-labelledby = tabId(id).", de: "Das Panel rendern, auf das der Tab zeigt: id = tabPanelId(id), aria-labelledby = tabId(id)." },
        badWhy: { en: "Without the panel, aria-controls points at nothing.", de: "Ohne Panel zeigt aria-controls ins Leere." },
      },
    ],
    a11y: {
      role: "tablist > tab (+ the tabpanel from the caller)",
      focus: { en: "The one ring on the tab; the underline marks selection, never focus.", de: "Der eine Ring am Tab; die Unterlinie markiert Auswahl, nie Fokus." },
      hit: { en: "44 px on phones, 40 px from md.", de: "44 px am Handy, 40 px ab md." },
      provedBy: ["packages/svelte/src/lib/components/ui/tabs/tabs.test.ts"],
    },
  };
</script>

{#snippet panel(tab: string, key: string)}
  <div role="tabpanel" id={tabPanelId(tab)} aria-labelledby={tabId(tab)} class="pt-4 text-body text-ink-700">{PANEL[key]}</div>
{/snippet}
{#snippet playground(a: Args)}
  <Stateful initial={String(a.active)}>
    {#snippet children(v, set)}
      <div class="w-full min-w-0 {CARD_SURFACE} p-4">
        <Tabs aria-label="Mitglied" variant={a.variant as never} value={v} onValueChange={set} tabs={TABS} />
        {@render panel(v, v)}
        <!-- Every tab's aria-controls names a panel: the others wait hidden. -->
        {#each TABS.filter((tb) => tb.id !== v) as tb (tb.id)}<div role="tabpanel" id={tabPanelId(tb.id)} aria-labelledby={tabId(tb.id)} hidden></div>{/each}
      </div>
    {/snippet}
  </Stateful>
{/snippet}
<!-- A matrix cell draws the tab list only; its panels exist, hidden, so
     every tab's aria-controls names a real panel (axe aria-valid-attr-value
     failed on the list alone). Ids carry the
     state, because each row is drawn once per state. -->
{#snippet cell(v: string, st?: string)}
  {@const tabs = TABS.slice(0, 3).map((t) => ({ ...t, id: `${t.id}-m${v}-${st ?? "rest"}` }))}
  <Tabs aria-label="Mitglied" variant={v as never} value={`beitraege-m${v}-${st ?? "rest"}`} {tabs} />
  {#each tabs as tb (tb.id)}<div role="tabpanel" id={tabPanelId(tb.id)} aria-labelledby={tabId(tb.id)} hidden></div>{/each}
{/snippet}
{#snippet segmented()}
  <Stateful initial="monat">
    {#snippet children(v, set)}
      <div class="w-full max-w-sm">
        <Tabs
          variant="segmented"
          aria-label="Zeitraum"
          value={v}
          onValueChange={set}
          tabs={[
            { id: "monat", label: "Monat" },
            { id: "quartal", label: "Quartal" },
            { id: "jahr", label: "Jahr" },
          ]}
        />
        {#each ["monat", "quartal", "jahr"] as id (id)}<div role="tabpanel" id={tabPanelId(id)} aria-labelledby={tabId(id)} hidden={id !== v}></div>{/each}
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodPanel()}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Beispiel" value="beitraege-g" tabs={TABS.slice(0, 3).map((t) => ({ ...t, id: t.id + "-g" }))} />
    {@render panel("beitraege-g", "beitraege")}
  </div>
{/snippet}
{#snippet badPanel()}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Beispiel ohne Panel" value="beitraege-x" tabs={TABS.slice(0, 3).map((t) => ({ ...t, id: t.id + "-x" }))} />
  </div>
{/snippet}
<!-- The wall's tile: three tabs, which fit a tile at every width, so the
     specimen is not cut under the strip's scroll fade (the playground keeps
     four and shows the overflow on purpose). -->
{#snippet tile()}
  {@const tabs = TABS.slice(0, 3).map((t) => ({ ...t, id: `${t.id}-tile` }))}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Mitglied" value="uebersicht-tile" tabs={tabs} />
    {@render panel("uebersicht-tile", "uebersicht")}
    {#each tabs.slice(1) as tb (tb.id)}<div role="tabpanel" id={tabPanelId(tb.id)} aria-labelledby={tabId(tb.id)} hidden></div>{/each}
  </div>
{/snippet}
