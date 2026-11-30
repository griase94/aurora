<script module lang="ts">
  import { CountBadge } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "count-badge",
    title: "CountBadge",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/count-badge/CountBadge.svelte",
    importFrom: "@aurora/svelte/count-badge",
    importName: "CountBadge",
    line: { en: "How many are waiting, in tabular figures", de: "Wie viele warten, in Tabellenziffern" },
    keywords: ["count", "number", "badge", "anzahl", "zähler"],
    controls: {
      count: { type: "number", default: 3, min: 0, max: 999 },
      variant: { type: "select", options: ["tint", "solid"], default: "tint" },
      size: { type: "select", options: ["sm", "md"], default: "sm" },
      active: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<span>Offene Auslagen <CountBadge count={${a["count"] ?? 3}}${a["variant"] && a["variant"] !== "tint" ? ` variant="${a["variant"]}"` : ""}${a["size"] && a["size"] !== "sm" ? ` size="${a["size"]}"` : ""}${a["active"] ? " active" : ""} /></span>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "It counts rows beside the control it belongs to.", de: "Er zählt Zeilen neben dem Element, zu dem er gehört." },
        badWhy: { en: "Money in a counter: 142 what? An amount goes through formatMoney, in its own place.", de: "Geld in einem Zähler: 142 was? Ein Betrag geht durch formatMoney, an seinem eigenen Platz." },
      },
    ],
    a11y: {
      role: "none: decorative by default (aria-hidden); decorative={false} makes it read",
      focus: { en: "Not focusable; the control it sits in spells the count out.", de: "Nicht fokussierbar; das Element, in dem es sitzt, nennt die Zahl in Worten." },
    },
  };
</script>

<!-- On a card ground, as in the app: the tint is a step on the card and is
     invisible on the bare wash (the audit). -->
{#snippet playground(a: Args)}
  <span class="inline-flex items-center gap-2 {CARD_SURFACE} px-4 py-3 text-body font-medium text-ink-900"
    >Offene Auslagen <CountBadge count={Number(a.count ?? 3)} variant={a.variant as never} size={a.size as never} active={Boolean(a.active)} /></span
  >
{/snippet}
{#snippet tile()}
  <div class="flex w-64 flex-col {CARD_SURFACE} px-4 py-1">
    <span class="flex min-h-11 items-center justify-between gap-3 border-b border-(--hairline) text-body font-medium text-ink-900">Offene Auslagen <CountBadge count={3} /></span>
    <span class="flex min-h-11 items-center justify-between gap-3 text-body font-medium text-ink-900">Zu prüfen <CountBadge count={12} variant="solid" /></span>
  </div>
{/snippet}
{#snippet ruleDo()}<span class="inline-flex items-center gap-2 {CARD_SURFACE} px-4 py-3 text-body font-medium text-ink-900">Offene Auslagen <CountBadge count={3} /></span>{/snippet}
{#snippet ruleDont()}<span class="inline-flex items-center gap-2 {CARD_SURFACE} px-4 py-3 text-body font-medium text-ink-900">Offen <CountBadge count={142} /></span>{/snippet}
