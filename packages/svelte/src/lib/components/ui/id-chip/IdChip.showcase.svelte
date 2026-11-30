<script module lang="ts">
  import { IdChip } from "./index.js";
  import Receipt from "@lucide/svelte/icons/receipt-euro";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "id-chip",
    title: "IdChip",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/id-chip/IdChip.svelte",
    importFrom: "@aurora/svelte/id-chip",
    importName: "IdChip",
    line: { en: "A record's identifier, as quiet text", de: "Die Kennung eines Datensatzes, als ruhiger Text" },
    keywords: ["id", "number", "kennung", "reference", "business id", "belegnummer"],
    controls: {
      value: { type: "text", default: "AUS-2026-0042" },
      pending: { type: "boolean", default: false },
    },
    playground,
    tile: kinds,
    code: (a) => `<IdChip value="${a["pending"] ? "B-2026-###" : (a["value"] ?? "AUS-2026-0042")}"${a["pending"] ? " pending" : ""} />`,
    demos: [
      {
        id: "kinds",
        title: { en: "Beside the amount it names", de: "Neben dem Betrag, den sie benennt" },
        note: { en: "Plain text-id, no fill: the amount outranks it, and digits never wrap mid-number.", de: "Schlichtes text-id, keine Fläche: der Betrag steht über ihr, und Ziffern brechen nie mitten in der Zahl." },
        render: kinds,
      },
    ],
    matrix: { prop: "pending", rows: ["assigned", "pending"], states: ["rest"], cell },
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "No number yet: `pending` shows the placeholder, dashed and muted, visibly unfinished.", de: "Noch keine Nummer: `pending` zeigt den Platzhalter, gestrichelt und gedämpft, sichtbar unfertig." },
        badWhy: { en: "A made-up number on a draft reads as issued; the real one comes later and differs.", de: "Eine erfundene Nummer auf einem Entwurf liest sich wie ausgestellt; die echte kommt später und ist eine andere." },
      },
    ],
    a11y: { role: "none (text)", focus: { en: "Not interactive.", de: "Nicht interaktiv." } },
  };
</script>

{#snippet playground(a: Args)}<IdChip value={a.pending ? "B-2026-###" : String(a.value || "AUS-2026-0042")} pending={Boolean(a.pending)} />{/snippet}
{#snippet cell(v: string)}<IdChip value={v === "pending" ? "B-2026-###" : "B-2026-017"} pending={v === "pending"} />{/snippet}
{#snippet kinds()}
  <dl class="grid grid-cols-[max-content_max-content] items-baseline gap-x-6 gap-y-2">
    <dt><IdChip value="AUS-2026-0042" /></dt><dd class="text-body font-semibold text-ink-900 tabular-nums">23,80 €</dd>
    <dt><IdChip value="B-2026-017">{#snippet icon()}<Receipt />{/snippet}</IdChip></dt><dd class="text-body font-semibold text-ink-900 tabular-nums">250,00 €</dd>
    <dt><IdChip value="B-2026-###" pending /></dt><dd class="text-body text-ink-500">noch nicht vergeben</dd>
  </dl>
{/snippet}
{#snippet ruleDo()}<span class="inline-flex items-center gap-2 text-body text-ink-700">Entwurf <IdChip value="B-2026-###" pending /></span>{/snippet}
{#snippet ruleDont()}<span class="inline-flex items-center gap-2 text-body text-ink-700">Entwurf <IdChip value="B-2026-001" /></span>{/snippet}
