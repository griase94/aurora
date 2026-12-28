<script module lang="ts">
  import { Select } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const KAT = ["Saatgut & Jungpflanzen", "Werkzeug & Geräte", "Gartenfest", "Porto & Büro", "Wasser & Strom"];
  export const entry: ShowcaseEntry = {
    id: "select",
    title: "Select",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/select/select.svelte",
    importFrom: "@aurora/svelte/select",
    importName: "Select",
    line: { en: "A native select: the phone's own picker", de: "Ein natives Select: der Picker des Handys" },
    keywords: ["dropdown", "picker", "native", "options", "auswahl", "kategorie"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      // One value across the page: the stage, the strip and the matrix all
      // show „Gartenfest“ (the matrix showed another value).
      value: { type: "select", options: KAT, default: KAT[2] },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      invalid: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    // The strip shows what differs: rest and invalid. Five chosen values
    // side by side were five near-identical fields, each cut.
    strip: { prop: "invalid", values: [false, true], minWidth: "13rem" },
    playground,
    code: (a) =>
      `<Select id="kategorie" bind:value${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["invalid"] ? " aria-invalid" : ""}${a["disabled"] ? " disabled" : ""}>\n${KAT.map((k) => `  <option>${k.replace("&", "&amp;")}</option>`).join("\n")}\n</Select>`,
    codeScript: (a) => `let value = $state("${(a["value"] as string) ?? KAT[2]}");`,
    matrix: { prop: "value", rows: ["filled"], states: ["rest", "hover", "focus", "invalid", "disabled"], cell },
    rules: [
      {
        good: goodNative,
        bad: badTwo,
        goodWhy: { en: "The native control: the phone shows its own wheel, nothing clips.", de: "Das native Element: das Handy zeigt sein eigenes Rad, nichts wird abgeschnitten." },
        badWhy: { en: "Two options belong in a SegmentedControl, where both stay visible.", de: "Zwei Optionen gehören in ein SegmentedControl, wo beide sichtbar bleiben." },
      },
    ],
    a11y: {
      role: "combobox (native select)",
      focus: { en: "The one field focus ring.", de: "Der eine Feld-Fokusring." },
      hit: { en: "44 px, like every field.", de: "44 px, wie jedes Feld." },
    },
  };
  let ids = 0;
  const nextId = () => `sc-select-${++ids}`;
</script>

{#snippet playground(a: Args)}
  <!-- One id per render: the stage, the strip and the quick look each draw
       this field, and a shared id pointed every label at the first one. -->
  {@const id = nextId()}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Kategorie" for={id} error={a.invalid ? "Wähl eine Kategorie, damit die Ausgabe in der EÜR landet." : undefined}>
      {#snippet children({ describedBy, invalid })}
        <Select {id} value={String(a.value)} size={(a["size"] ?? "md") as "md"} disabled={Boolean(a.disabled)} aria-describedby={describedBy} aria-invalid={invalid}>
          {#each KAT as k (k)}<option>{k}</option>{/each}
        </Select>
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet cell(_v: string, s: string)}
  <!-- GAP: G-010. Width on a wrapper: the kit's class goes on the <select>, while its
       chevron sits in the full-width wrapper, so a sized select left the
       chevron behind. -->
  <!-- A short value, so all five states read whole side by side (the longest one was cut and pushed "disabled" off the scroller), at a
       width that fits five columns at 1280 (1155 px in 950). -->
  <div class="w-36"><Select value={KAT[2]} aria-invalid={s === "invalid" ? true : undefined} disabled={s === "disabled"} aria-label="Kategorie">{#each KAT as k (k)}<option>{k}</option>{/each}</Select></div>
{/snippet}
{#snippet goodNative()}
  <div class="w-60"><Select value={KAT[2]} aria-label="Kategorie">{#each KAT as k (k)}<option>{k}</option>{/each}</Select></div>
{/snippet}
{#snippet badTwo()}
  <div class="w-60"><Select value="ja" aria-label="Bezahlt"><option value="ja">Ja</option><option value="nein">Nein</option></Select></div>
{/snippet}
