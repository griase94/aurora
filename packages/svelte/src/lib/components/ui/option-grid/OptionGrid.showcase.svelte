<script module lang="ts">
  import { OptionGrid } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const GRUENDE = [
    { value: "beleg", label: "Beleg fehlt" },
    { value: "doppelt", label: "Doppelt eingereicht" },
    { value: "privat", label: "Private Ausgabe" },
    { value: "frist", label: "Frist überschritten" },
    { value: "sonstiges", label: "Sonstiges", full: true },
  ];

  export const entry: ShowcaseEntry = {
    id: "option-grid",
    title: "OptionGrid",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/option-grid/OptionGrid.svelte",
    importFrom: "@aurora/svelte/option-grid",
    importName: "OptionGrid",
    tileShape: "hero",
    tileWidth: 520,
    line: { en: "One preset of a few, as real radios", de: "Eine Vorgabe aus wenigen, echte Radios" },
    keywords: ["radio", "choice", "reason", "grund", "option", "preset", "ablehnen"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.1 },
    controls: { value: { type: "select", options: GRUENDE.map((g) => g.value), default: "beleg" }, variant: { type: "select", options: ["dot", "ring"], default: "dot" } },
    strip: false,
    playground,
    code: (a) => `<OptionGrid legend="Grund der Ablehnung" name="grund" {options}${a["variant"] === "ring" ? ' variant="ring"' : ""} bind:value={grund} />`,
    codeScript: (a) =>
      `const options = [\n  { value: "beleg", label: "Beleg fehlt" },\n  { value: "doppelt", label: "Doppelt eingereicht" },\n  { value: "sonstiges", label: "Sonstiges", full: true },\n];\nlet grund = $state("${a["value"] ?? "beleg"}");`,
    a11y: {
      role: "radiogroup (fieldset + legend, native radios)",
      focus: { en: "The ring on the checked tile; Tab enters and leaves the group once.", de: "Der Ring an der gewählten Kachel; Tab betritt und verlässt die Gruppe einmal." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Stateful initial={String(a.value ?? "beleg")}>
      {#snippet children(v, set)}<OptionGrid legend="Grund der Ablehnung" name="sc-grund" options={GRUENDE} variant={(a.variant as never) ?? "dot"} value={v} onselect={set} />{/snippet}
    </Stateful>
  </div>
{/snippet}
