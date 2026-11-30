<script module lang="ts">
  import FilterChips from "./FilterChips.svelte";
  import { page } from "$app/state";
  import { CARD_SURFACE } from "./card-class";
  import Stateful from "../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import { BEITRAG } from "../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // The shared Verein's Beitragsjahr, so every page counts the same club.
  const STATUS = [
    { value: "", label: "Alle", count: BEITRAG.mitglieder },
    { value: "offen", label: "Offen", count: BEITRAG.offen },
    { value: "bezahlt", label: "Bezahlt", count: BEITRAG.bezahlt },
    { value: "befreit", label: "Befreit", count: BEITRAG.befreit },
  ];
  const SPHERES = [
    { value: "ideeller", label: "Ideeller Bereich" },
    { value: "zweck", label: "Zweckbetrieb" },
    { value: "vermoegen", label: "Vermögensverwaltung" },
    { value: "wirtschaftlich", label: "Wirtschaftlich" },
  ];
  const ACTIVE = [
    { key: "sphaere", label: "Sphäre", value: "Zweckbetrieb" },
    { key: "jahr", label: "Jahr", value: "2026" },
    { key: "kategorie", label: "Kategorie", value: "Saatgut & Jungpflanzen" },
  ];

  export const entry: ShowcaseEntry = {
    id: "filter-chips",
    title: "FilterChips",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/FilterChips.svelte",
    importFrom: "@aurora/svelte/filter-chips",
    importName: "FilterChips",
    parts: ["filter-chip-toggle", "filter-chip-removable"],
    tileShape: "tall",
    tileWidth: 360,
    line: { en: "The list's lens: one filter, several, or the ones set", de: "Die Linse einer Liste: ein Filter, mehrere, oder die gesetzten" },
    keywords: ["filter", "chips", "pills", "toggle", "removable", "url", "offen", "bezahlt"],
    stage: { mode: "inline", width: "wide" },
    partArgs: { "filter-chip-toggle": { mode: "multiple" }, "filter-chip-removable": { mode: "removable" } },
    partSelectors: { "filter-chip-removable": '[data-slot="filter-chip"]' },
    controls: {
      mode: { type: "select", options: ["single", "multiple", "removable"], default: "single" },
      bleed: { type: "boolean", default: false, label: { en: "bleed (single)", de: "bleed (single)" } },
    },
    playground,
    tile,
    code: (a) => {
      const m = a["mode"] ?? "single";
      if (m === "multiple")
        return `<FilterChips\n  mode="multiple"\n  ariaLabel="Sphäre"\n  bind:value={sphaeren}\n  options={[\n    { value: "ideeller", label: "Ideeller Bereich" },\n    { value: "zweck", label: "Zweckbetrieb" },\n  ]}\n/>`;
      if (m === "removable")
        return `<FilterChips\n  mode="removable"\n  ariaLabel="Aktive Filter"\n  items={aktiv}\n  onRemove={(key) => (aktiv = aktiv.filter((i) => i.key !== key))}\n  onReset={() => (aktiv = [])}\n/>`;
      return `<FilterChips\n  paramName="status"\n  active={page.url.searchParams.get("status") ?? ""}\n  ariaLabel="Beitragsstatus"${a["bleed"] ? "\n  bleed" : ""}\n  options={[\n    { value: "", label: "Alle", count: 20 },\n    { value: "offen", label: "Offen", count: 3 },\n    { value: "bezahlt", label: "Bezahlt", count: 17 },\n  ]}\n/>`;
    },
    codeScript: (a) =>
      a["mode"] === "multiple"
        ? `let sphaeren = $state(["ideeller"]);`
        : a["mode"] === "removable"
          ? `let aktiv = $state([{ key: "sphaere", label: "Sphäre", value: "Zweckbetrieb" }]);`
          : `import { page } from "$app/state";`,
    demos: [
      {
        id: "zero",
        title: { en: "An empty filter stays in its place", de: "Ein leerer Filter bleibt an seinem Platz" },
        note: { en: "Befreit 0 is information: nobody is exempt this year.", de: "Befreit 0 ist eine Information: dieses Jahr ist niemand befreit." },
        render: zero,
      },
      {
        id: "months",
        title: { en: "multiple as a grid: the month picker", de: "multiple als Raster: die Monatsauswahl" },
        note: { en: "layout=\"grid\" with columns: the capsule fills its cell.", de: "layout=\"grid\" mit columns: die Kapsel füllt ihre Zelle." },
        render: months,
      },
    ],
    rules: [
      {
        good: goodFew,
        bad: badMany,
        goodWhy: { en: "Four states of one list, with the count that says how many each holds.", de: "Vier Zustände einer Liste, mit der Zahl, wie viele jeder hält." },
        badWhy: { en: "Every category as a lens chip: the row runs out of its box, and a lens becomes a menu nobody can scan.", de: "Jede Kategorie als Linsen-Chip: die Zeile läuft aus ihrem Kasten, und die Linse wird ein Menü, das niemand überblickt." },
      },
    ],
    a11y: {
      role: "single: radiogroup > radio · multiple: buttons with aria-pressed · removable: a list of 'remove' buttons",
      focus: { en: "The ring sits on the visible capsule, not on the 44 px hull.", de: "Der Ring sitzt auf der sichtbaren Kapsel, nicht auf der 44-px-Hülle." },
      hit: { en: "A 44 px hull on phones, 40 px from md.", de: "Eine 44-px-Hülle am Handy, 40 px ab md." },
      provedBy: ["packages/svelte/src/lib/components/ui/FilterChips.test.ts"],
    },
  };
</script>

{#snippet single(bleed: boolean, prefix: string)}
  <FilterChips paramName="status-{prefix}" active={page.url.searchParams.get("status-" + prefix) ?? ""} ariaLabel="Beitragsstatus" {bleed} options={STATUS} testIdPrefix="sc-{prefix}" />
{/snippet}
{#snippet multiple()}
  <Stateful initial={["ideeller"]}>
    {#snippet children(v, set)}<FilterChips mode="multiple" ariaLabel="Sphäre" value={v} onValueChange={set} options={SPHERES} testIdPrefix="sc-multi" />{/snippet}
  </Stateful>
{/snippet}
{#snippet removable()}
  <Stateful initial={ACTIVE}>
    {#snippet children(items, set)}
      <FilterChips mode="removable" ariaLabel="Aktive Filter" {items} onRemove={(key) => set(items.filter((i) => i.key !== key))} onReset={() => set([])} testIdPrefix="sc-rem" />
    {/snippet}
  </Stateful>
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full min-w-0 {CARD_SURFACE} p-4">
    {#if a.mode === "multiple"}{@render multiple()}{:else if a.mode === "removable"}{@render removable()}{:else}{@render single(Boolean(a.bleed), "pg")}{/if}
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-full flex-col gap-3 {CARD_SURFACE} p-4">
    {@render single(false, "tile")}
    {@render removable()}
  </div>
{/snippet}
{#snippet zero()}<div class="w-full min-w-0 {CARD_SURFACE} p-4">{@render single(false, "zero")}</div>{/snippet}
{#snippet months()}
  <Stateful initial={["mär", "apr"]}>
    {#snippet children(v, set)}
      <div class="w-full max-w-xs {CARD_SURFACE} p-4">
        <FilterChips
          mode="multiple"
          layout="grid"
          columns={4}
          ariaLabel="Monate"
          value={v}
          onValueChange={set}
          testIdPrefix="sc-months"
          options={["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"].map((m) => ({ value: m.toLowerCase(), label: m }))}
        />
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodFew()}<FilterChips paramName="g" active="offen" ariaLabel="Beitragsstatus" options={STATUS} testIdPrefix="sc-good" />{/snippet}
{#snippet badMany()}
  <div class="max-w-full min-w-0">
    <FilterChips
      paramName="b"
      active=""
      ariaLabel="Kategorie"
      allowFive
      testIdPrefix="sc-bad"
      options={[{ value: "", label: "Alle" }, { value: "a", label: "Saatgut" }, { value: "b", label: "Pacht" }, { value: "c", label: "Haftpflicht" }, { value: "d", label: "Gartenfest" }, { value: "e", label: "Werkzeug" }]}
    />
  </div>
{/snippet}
