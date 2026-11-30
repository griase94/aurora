<script module lang="ts">
  import { MultiselectChip } from "./index.js";
  import FilterChips from "../FilterChips.svelte";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "multiselect-chip",
    title: "MultiselectChip",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/multiselect-chip/multiselect-chip.svelte",
    importFrom: "@aurora/svelte/multiselect-chip",
    importName: "MultiselectChip",
    line: { en: "Deprecated → FilterChips mode=\"removable\"", de: "Veraltet → FilterChips mode=\"removable\"" },
    deprecated: { use: 'FilterChips mode="removable"' },
    keywords: ["filter", "chip", "remove", "tag", "active filter", "deprecated"],
    controls: {
      label: { type: "text", default: "Sphäre" },
      value: { type: "text", default: "Zweckbetrieb" },
    },
    playground,
    code: () =>
      `<!-- Deprecated. Write this instead: -->\n<FilterChips\n  mode="removable"\n  ariaLabel="Aktive Filter"\n  items={aktiv}\n  onRemove={(key) => (aktiv = aktiv.filter((i) => i.key !== key))}\n  onReset={() => (aktiv = [])}\n/>`,
    codeScript: () => `import { FilterChips } from "@aurora/svelte/filter-chips";\nlet aktiv = $state([{ key: "sphaere", label: "Sphäre", value: "Zweckbetrieb" }]);`,
    demos: [
      {
        id: "instead",
        title: { en: "What replaces it", de: "Was ihn ersetzt" },
        note: {
          en: "FilterChips mode=\"removable\": the same chips, 'Alle zurücksetzen' from two on, and focus kept in the row after a removal.",
          de: "FilterChips mode=\"removable\": dieselben Chips, „Alle zurücksetzen“ ab zwei, und der Fokus bleibt nach dem Entfernen in der Reihe.",
        },
        render: instead,
      },
    ],
    a11y: {
      role: "button (name: 'Filter {label} entfernen')",
      focus: { en: "The ring on the remove control only; the chip itself is not a control.", de: "Der Ring nur am Entfernen; der Chip selbst ist kein Bedienelement." },
    },
  };
</script>

{#snippet playground(a: Args)}<MultiselectChip label={String(a.label || "Sphäre")} value={String(a.value || "Zweckbetrieb")} onRemove={() => {}} />{/snippet}
{#snippet instead()}
  <Stateful
    initial={[
      { key: "sphaere", label: "Sphäre", value: "Zweckbetrieb" },
      { key: "jahr", label: "Jahr", value: "2026" },
    ]}
  >
    {#snippet children(items, set)}
      <FilterChips mode="removable" ariaLabel="Aktive Filter" {items} onRemove={(key) => set(items.filter((i) => i.key !== key))} onReset={() => set([])} testIdPrefix="sc-msc" />
    {/snippet}
  </Stateful>
{/snippet}
