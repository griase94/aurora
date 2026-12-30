<script module lang="ts">
  import { Combobox } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { AUSGABEN_KATEGORIEN } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import Check from "@lucide/svelte/icons/check";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const OPTIONS = AUSGABEN_KATEGORIEN.map((k, i) => ({ value: `k${i}`, label: k.name }));

  export const entry: ShowcaseEntry = {
    id: "combobox",
    title: "Combobox",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/combobox/combobox.svelte",
    importFrom: "@aurora/svelte/combobox",
    importName: "Combobox",
    line: { en: "Type to narrow a long list, Enter to take", de: "Tippen grenzt eine lange Liste ein" },
    keywords: ["combobox", "autocomplete", "search", "select", "kategorie", "typeahead"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      multiple: { type: "boolean", default: false },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      invalid: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<FieldGroup label="Kategorie" for="kategorie"${a["invalid"] ? ' error="Wähl eine Kategorie."' : ""}>\n  {#snippet children({ describedBy, invalid })}\n    <Combobox\n      id="kategorie"\n      {options}\n      bind:value={kategorie}${a["multiple"] ? "\n      multiple" : ""}${a["size"] && a["size"] !== "md" ? `\n      size="${a["size"]}"` : ""}\n      placeholder="Kategorie wählen…"\n      aria-describedby={describedBy}\n      aria-invalid={invalid}${a["disabled"] ? "\n      disabled" : ""}\n    />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () =>
      `import { FieldGroup } from "@aurora/svelte/field-group";\nconst options = [{ value: "saatgut", label: "Saatgut & Jungpflanzen" }, { value: "pacht", label: "Pacht Gartengrundstück" }];\nlet kategorie = $state<string[]>([]);`,
    rules: [
      {
        good: goodLong,
        bad: badShort,
        goodWhy: { en: "A list someone searches in: eleven categories, typed to narrow.", de: "Eine Liste, in der man sucht: elf Kategorien, eingegrenzt durch Tippen." },
        badWhy: { en: "Three fixed values do not need a search field: that is a SegmentedControl or a Select.", de: "Drei feste Werte brauchen kein Suchfeld: das ist ein SegmentedControl oder ein Select." },
      },
    ],
    a11y: {
      role: "combobox + listbox (aria-activedescendant)",
      focus: { en: "The one field focus ring on the trigger; focus moves into the search field when the list opens.", de: "Der eine Feld-Fokusring am Auslöser; beim Öffnen geht der Fokus ins Suchfeld." },
      provedBy: ["packages/svelte/src/lib/components/ui/combobox/combobox.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Kategorie" for="sc-combobox" error={a.invalid ? "Wähl eine Kategorie." : undefined}>
      {#snippet children({ describedBy, invalid })}
        {#key a.multiple}
          <Stateful initial={a.multiple ? ["k0", "k4"] : a.invalid ? [] : ["k0"]}>
            {#snippet children(v, set)}
              <Combobox
                id="sc-combobox"
                options={OPTIONS}
                value={v}
                onValueChange={set}
                multiple={Boolean(a.multiple)}
                size={(a["size"] ?? "md") as "md"}
                placeholder="Kategorie wählen…"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                disabled={Boolean(a.disabled)}
              />
            {/snippet}
          </Stateful>
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet goodLong()}<div class="w-64 max-w-full"><Combobox options={OPTIONS} value={[]} placeholder="Kategorie wählen…" aria-label="Kategorie" /></div>{/snippet}
{#snippet badShort()}<div class="w-64 max-w-full"><Combobox options={[{ value: "a", label: "Einnahme" }, { value: "b", label: "Ausgabe" }, { value: "c", label: "Spende" }]} value={[]} placeholder="Art wählen…" aria-label="Art" /></div>{/snippet}
{#snippet tile()}
  <!-- The wall shows what tells a Combobox from a Select: the open list,
       narrowed by what was typed. A still picture in the kit's classes: the
       live list portals to the page body, outside an inert wall tile. -->
  <div class="flex w-72 flex-col">
    <div class="flex flex-col rounded-surface bg-popover shadow-elev-3" data-aurora-plane="overlay">
      <span class="flex h-control-md items-center border-b border-hairline px-3 text-lead text-ink-900">Gar<span class="ml-px h-5 w-px bg-ink-900"></span></span>
      <div class="flex flex-col p-1">
        {#each OPTIONS.filter((o) => o.label.toLowerCase().includes("gar")) as o, i (o.value)}
          <span class="flex min-h-option items-center gap-2 rounded-inner px-2 py-1.5 text-body text-ink-700 {i === 0 ? 'bg-muted text-ink-900' : ''}"><Check class="invisible size-4 shrink-0" strokeWidth={2.25} />{o.label}</span>
        {/each}
      </div>
    </div>
  </div>
{/snippet}
