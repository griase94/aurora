<script module lang="ts">
  import { DocSheet } from "./index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "doc-sheet",
    title: "DocSheet",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.svelte",
    importFrom: "@aurora/svelte/doc-sheet",
    importName: "DocSheet",
    tileShape: "tall",
    tileWidth: 420,
    line: { en: "What will be on paper, in paper colours", de: "Was auf dem Papier steht, in Papierfarben" },
    keywords: ["document", "paper", "pdf", "preview", "zuwendungsbestätigung", "rechnung", "beleg"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: { eyebrow: { type: "text", default: "Zuwendungsbestätigung" } },
    strip: false,
    playground,
    code: (a) => `<DocSheet eyebrow="${a["eyebrow"] ?? "Zuwendungsbestätigung"}" title="Bestätigung über Geldzuwendungen">\n  …\n</DocSheet>`,
    a11y: {
      role: "a region with a heading; paper ink in both themes",
      focus: { en: "Not focusable.", de: "Nicht fokussierbar." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full max-w-lg">
    <DocSheet eyebrow={String(a.eyebrow || "Zuwendungsbestätigung")} title="Bestätigung über Geldzuwendungen an eine Körperschaft">
      <dl class="mt-4 grid gap-y-2.5 text-meta">
        <div><dt class="text-(--paper-ink-500)">Aussteller</dt><dd>Nachbarschaftsgarten Wolkenstein e. V.</dd></div>
        <div><dt class="text-(--paper-ink-500)">Zuwendende</dt><dd>Leyla Özdemir</dd></div>
        <div><dt class="text-(--paper-ink-500)">Betrag der Zuwendung</dt><dd class="font-semibold tabular-nums">250,00 € · zweihundertfünfzig Euro</dd></div>
        <div><dt class="text-(--paper-ink-500)">Tag der Zuwendung</dt><dd class="tabular-nums">14.03.2026</dd></div>
      </dl>
    </DocSheet>
  </div>
{/snippet}
