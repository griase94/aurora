<script module lang="ts">
  import { TogglePill } from "./index.js";
  import FilterChips from "../FilterChips.svelte";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "toggle-pill",
    title: "TogglePill",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/toggle-pill/TogglePill.svelte",
    importFrom: "@aurora/svelte/toggle-pill",
    importName: "TogglePill",
    summary: {
      en: "Deprecated: FilterChips absorbs TogglePill. A row or grid of on/off filters is <FilterChips mode=\"multiple\">, which also brings 'Alle zurücksetzen'. This wrapper renders exactly that chip until the deprecated aliases are removed.",
      de: "Veraltet: FilterChips übernimmt TogglePill. Eine Reihe oder ein Raster von An/Aus-Filtern ist <FilterChips mode=\"multiple\">, das auch „Alle zurücksetzen“ mitbringt. Dieser Wrapper rendert genau diesen Chip, bis die veralteten Aliasse entfernt werden.",
    },
    line: { en: "Deprecated → FilterChips mode=\"multiple\"", de: "Veraltet → FilterChips mode=\"multiple\"" },
    deprecated: { use: 'FilterChips mode="multiple"' },
    keywords: ["toggle", "filter", "pill", "chip", "deprecated", "aria-pressed"],
    controls: {
      label: { type: "text", default: "Ideeller Bereich" },
      pressed: { type: "boolean", default: true },
      disabled: { type: "boolean", default: false },
    },
    strip: false,
    playground,
    code: () =>
      `<!-- Deprecated. Write this instead: -->\n<FilterChips\n  mode="multiple"\n  ariaLabel="Sphäre"\n  bind:value={sphaeren}\n  options={[{ value: "ideeller", label: "Ideeller Bereich" }, { value: "zweck", label: "Zweckbetrieb" }]}\n/>`,
    codeScript: () => `import { FilterChips } from "@aurora/svelte/filter-chips";\nlet sphaeren = $state(["ideeller"]);`,
    demos: [
      {
        id: "instead",
        title: { en: "What replaces it", de: "Was ihn ersetzt" },
        note: { en: "The same chips, from FilterChips mode=\"multiple\", with the reset built in.", de: "Dieselben Chips, aus FilterChips mode=\"multiple\", mit eingebautem Zurücksetzen." },
        render: instead,
      },
    ],
    a11y: {
      role: "button[aria-pressed]",
      focus: { en: "The ring hangs on the visible capsule, not on the invisible 44 px hull.", de: "Der Ring hängt an der sichtbaren Kapsel, nicht an der unsichtbaren 44-px-Hülle." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={Boolean(a.pressed)}>
    {#snippet children(v, set)}
      <TogglePill label={String(a.label || "Ideeller Bereich")} pressed={v} onToggle={() => set(!v)} disabled={Boolean(a.disabled)} />
    {/snippet}
  </Stateful>
{/snippet}
{#snippet instead()}
  <Stateful initial={["ideeller"]}>
    {#snippet children(v, set)}
      <FilterChips
        mode="multiple"
        ariaLabel="Sphäre"
        value={v}
        onValueChange={set}
        testIdPrefix="sc-tp"
        options={[
          { value: "ideeller", label: "Ideeller Bereich" },
          { value: "zweck", label: "Zweckbetrieb" },
          { value: "vermoegen", label: "Vermögensverwaltung" },
        ]}
      />
    {/snippet}
  </Stateful>
{/snippet}
