<script module lang="ts">
  import { Tabs, tabId, tabPanelId } from "./index.js";
  import { MEMBERS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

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
      // "pill" is a deprecated alias of segmented: one look, shown once.
      variant: { type: "select", options: ["underline", "soft", "segmented"], default: "underline" },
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
    matrix: { prop: "variant", rows: ["underline", "soft", "segmented"], states: ["rest", "hover", "focus"], cell },
    rules: [
      {
        good: goodPanel,
        bad: badPanel,
        goodWhy: { en: "Render the panel the tab points at: id = tabPanelId(id), aria-labelledby = tabId(id).", de: "Das Panel rendern, auf das der Tab zeigt: id = tabPanelId(id), aria-labelledby = tabId(id)." },
        badWhy: { en: "Without the panel, the active tab points at nothing.", de: "Ohne Panel zeigt der aktive Tab ins Leere." },
      },
    ],
    a11y: {
      role: "tablist > tab (+ the tabpanel from the caller)",
      focus: { en: "The one ring on the tab; the rule, the shape and the chip mark selection, never focus.", de: "Der eine Ring am Tab; Unterlinie, Fläche und Chip markieren Auswahl, nie Fokus." },
      hit: { en: "44 px; 40 px under a mouse in a toolbar row.", de: "44 px; 40 px unter der Maus in einer Werkzeugzeile." },
      provedBy: ["packages/svelte/src/lib/components/ui/tabs/tabs.test.ts", "packages/svelte/src/lib/components/ui/tabs/tabs-look.test.ts"],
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
      </div>
    {/snippet}
  </Stateful>
{/snippet}
<!-- A matrix cell draws the tab list only; the active tab's panel exists,
     hidden, so its aria-controls names a real element. Ids carry the state,
     because each row is drawn once per state. -->
{#snippet cell(v: string, st?: string)}
  {@const tabs = TABS.slice(0, 3).map((t) => ({ ...t, id: `${t.id}-m${v}-${st ?? "rest"}` }))}
  {@const active = `beitraege-m${v}-${st ?? "rest"}`}
  <Tabs aria-label="Mitglied" variant={v as never} value={active} {tabs} />
  <div role="tabpanel" id={tabPanelId(active)} aria-labelledby={tabId(active)} hidden></div>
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
        <div role="tabpanel" id={tabPanelId(v)} aria-labelledby={tabId(v)}></div>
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
  </div>
{/snippet}
