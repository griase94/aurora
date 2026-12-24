<script module lang="ts">
  import { Tabs } from "./index.js";
  import { MEMBERS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const TABS = [
    { value: "uebersicht", label: "Übersicht" },
    { value: "beitraege", label: "Beiträge", count: 1 },
    { value: "spenden", label: "Spenden" },
    { value: "belege", label: "Belege", count: 12 },
  ];
  const PANEL: Record<string, string> = {
    uebersicht: `Anna ist seit April ${MEMBERS[0].seit} Mitglied und hat den Beitrag 2026 schon gezahlt.`,
    beitraege: "Ein Beitrag ist noch offen: 2025, 69,00 €.",
    spenden: "Zwei Spenden in diesem Jahr, beide mit Zuwendungsbestätigung.",
    belege: "Zwölf Belege, alle lesbar, keiner fehlt.",
  };
  const PERIODS = [
    { value: "monat", label: "Monat", text: "Im Dezember kamen 414,00 € an Beiträgen." },
    { value: "quartal", label: "Quartal", text: "Im vierten Quartal kamen 1.242,00 € an Beiträgen." },
    { value: "jahr", label: "Jahr", text: "In diesem Jahr kamen 4.968,00 € an Beiträgen." },
  ];
  /** The class of every panel here: 16px under the strip, as inside a card. */
  const PANEL_CLASS = "pt-4 text-body text-ink-700";
  export const entry: ShowcaseEntry = {
    id: "tabs",
    title: "Tabs",
    group: "choice",
    parts: ["tab-panel"],
    source: "packages/svelte/src/lib/components/ui/tabs/Tabs.svelte",
    importFrom: "@aurora/svelte/tabs",
    importName: "Tabs",
    line: { en: "Sections of one thing, with counts", de: "Abschnitte einer Sache, mit Zahlen" },
    keywords: ["tablist", "sections", "reiter", "navigation", "lens"],
    stage: { mode: "inline", width: "wide" },
    controls: {
      // "pill" is a deprecated alias of segmented: one look, shown once.
      variant: { type: "select", options: ["underline", "soft", "segmented"], default: "underline" },
      value: { type: "select", options: TABS.map((t) => t.value), optionLabels: Object.fromEntries(TABS.map((t) => [t.value, t.label])), default: "uebersicht" },
    },
    playground,
    tile,
    code: (a) =>
      `<Tabs\n  aria-label="Mitglied"${a["variant"] && a["variant"] !== "underline" ? `\n  variant="${a["variant"]}"` : ""}\n  items={sections}\n  getCount={(s) => s.count}\n  bind:value={section}\n>\n  {#snippet panel(s)}{s.label}{/snippet}\n</Tabs>`,
    codeScript: (a) => `const sections = [\n  { value: "uebersicht", label: "Übersicht" },\n  { value: "beitraege", label: "Beiträge", count: 1 },\n  { value: "spenden", label: "Spenden" },\n  { value: "belege", label: "Belege", count: 12 },\n];\nlet section = $state("${a["value"] ?? "uebersicht"}");`,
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
        goodWhy: { en: "Pass the content as `panel`: the tab and its panel then point at each other.", de: "Den Inhalt als `panel` übergeben: Tab und Panel zeigen dann aufeinander." },
        badWhy: { en: "Without a panel, the tabs switch nothing a screen reader can find.", de: "Ohne Panel schalten die Tabs nichts um, was ein Screenreader findet." },
      },
    ],
    a11y: {
      role: "tablist > tab, and a tabpanel (panel or TabPanel)",
      focus: { en: "The one ring on the tab; the rule, the shape and the chip mark selection, never focus.", de: "Der eine Ring am Tab; Unterlinie, Fläche und Chip markieren Auswahl, nie Fokus." },
      hit: { en: "44 px; 40 px under a mouse in a toolbar row.", de: "44 px; 40 px unter der Maus in einer Werkzeugzeile." },
      provedBy: ["packages/svelte/src/lib/components/ui/tabs/tabs.test.ts", "packages/svelte/src/lib/components/ui/tabs/tabs-items.test.ts", "packages/svelte/src/lib/components/ui/tabs/tabs-look.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={String(a.value)}>
    {#snippet children(v, set)}
      <div class="w-full min-w-0 {CARD_SURFACE} p-4">
        <Tabs aria-label="Mitglied" variant={a.variant as never} items={TABS} getCount={(t) => t.count} value={v} onValueChange={set} panelProps={() => ({ class: PANEL_CLASS })}>
          {#snippet panel(t)}{PANEL[t.value]}{/snippet}
        </Tabs>
      </div>
    {/snippet}
  </Stateful>
{/snippet}
<!-- A matrix cell draws the tab list only. -->
{#snippet cell(v: string, _st?: string)}
  <Tabs aria-label="Mitglied" variant={v as never} items={TABS.slice(0, 3)} getCount={(t) => t.count} value="beitraege" />
{/snippet}
{#snippet segmented()}
  <Stateful initial="monat">
    {#snippet children(v, set)}
      <div class="w-full max-w-sm">
        <Tabs variant="segmented" aria-label="Zeitraum" items={PERIODS} value={v} onValueChange={set} panelProps={() => ({ class: PANEL_CLASS })}>
          {#snippet panel(p)}{p.text}{/snippet}
        </Tabs>
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodPanel()}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Beispiel" value="beitraege" items={TABS.slice(0, 3)} getCount={(t) => t.count} panelProps={() => ({ class: PANEL_CLASS })}>
      {#snippet panel(t)}{PANEL[t.value]}{/snippet}
    </Tabs>
  </div>
{/snippet}
{#snippet badPanel()}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Beispiel ohne Panel" value="beitraege" items={TABS.slice(0, 3)} getCount={(t) => t.count} />
  </div>
{/snippet}
<!-- The wall's tile: three tabs, which fit a tile at every width, so the
     specimen is not cut under the strip's scroll fade (the playground keeps
     four and shows the overflow on purpose). -->
{#snippet tile()}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    <Tabs aria-label="Mitglied" value="uebersicht" items={TABS.slice(0, 3)} getCount={(t) => t.count} panelProps={() => ({ class: PANEL_CLASS })}>
      {#snippet panel(t)}{PANEL[t.value]}{/snippet}
    </Tabs>
  </div>
{/snippet}
