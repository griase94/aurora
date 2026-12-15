<script module lang="ts">
  import { CloseButton } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "close-button",
    title: "CloseButton",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/close-button/CloseButton.svelte",
    importFrom: "@aurora/svelte/close-button",
    importName: "CloseButton",
    tileWidth: 340,
    line: { en: "The one dismiss gesture, with a 44 px hit area", de: "Die eine Schließen-Geste, 44 px Trefferfläche" },
    keywords: ["close", "dismiss", "x", "schließen", "overlay"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.2 },
    controls: { size: { type: "select", options: ["sm", "md", "lg"], default: "md" }, label: { type: "text", default: "Close", label: { en: "accessible name", de: "zugänglicher Name" } } },
    playground,
    code: (a) => `<CloseButton${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["label"] ? ` label="${a["label"]}"` : ""} onclick={close} />`,
    codeScript: () => "function close() {}",
    rules: [
      {
        good: goodOne,
        bad: badMany,
        goodWhy: { en: "One close per overlay, top right, named for what it closes when the title does not say it.", de: "Ein Schließen pro Ebene, oben rechts, benannt nach dem, was es schließt, wenn der Titel es nicht sagt." },
        badWhy: { en: "A hand-drawn × in a bordered box: a second close style, and a 28 px target under a thumb.", de: "Ein handgemaltes × in einem umrandeten Kasten: ein zweiter Schließen-Stil und 28 px Ziel unter dem Daumen." },
      },
    ],
    a11y: {
      role: "button (name: 'Close' or the label)",
      focus: { en: "The Button's ring around the visible square.", de: "Der Ring des Buttons um das sichtbare Quadrat." },
      hit: { en: "32 px to the eye, 44 px to the finger; the glyph stays 16 px.", de: "32 px fürs Auge, 44 px für den Finger; der Glyph bleibt 16 px." },
    },
  };
</script>

{#snippet header(label: string, size: "sm" | "md" | "lg" = "md")}
  <div class="flex w-full items-start gap-3 {CARD_SURFACE} p-4">
    <div class="min-w-0 flex-1">
      <p class="text-lead font-semibold text-ink-900">Receipt for INV-2026-0042</p>
      <p class="text-meta text-ink-500">Hardware store receipt · JPG · 14 Sep 2026</p>
    </div>
    <CloseButton {label} {size} />
  </div>
{/snippet}
{#snippet playground(a: Args)}{@render header(String(a.label || "Close"), (a.size as "sm" | "md" | "lg") || "md")}{/snippet}
{#snippet goodOne()}
  <div class="flex items-center gap-2 {CARD_SURFACE} px-4 py-2"><span class="flex-1 text-body font-semibold text-ink-900">Edit member</span><CloseButton /></div>
{/snippet}
{#snippet badMany()}
  <div class="flex items-center gap-2 {CARD_SURFACE} px-4 py-2">
    <span class="flex-1 text-body font-semibold text-ink-900">Edit member</span>
    <button type="button" class="grid size-7 place-items-center rounded-control border border-field-edge text-ink-700" aria-label="Close">×</button>
  </div>
{/snippet}
