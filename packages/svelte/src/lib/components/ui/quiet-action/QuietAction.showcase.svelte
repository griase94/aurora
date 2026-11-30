<script module lang="ts">
  import { AUSLAGEN_OFFEN } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { formatMoney } from "../money/money.svelte";
  import { QuietAction } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "quiet-action",
    title: "QuietAction",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/quiet-action/QuietAction.svelte",
    importFrom: "@aurora/svelte/quiet-action",
    importName: "QuietAction",
    line: { en: "The quiet second verb, a DrillLink preset", de: "Das leise zweite Verb, eine DrillLink-Voreinstellung" },
    keywords: ["quiet", "action", "link", "secondary", "verb", "alle ansehen"],
    controls: {
      // "primary" is an alias of accent: offered, it drew the same specimen twice.
      tone: { type: "select", options: ["ink", "accent"], default: "ink" },
      label: { type: "text", default: "Alle ansehen" },
    },
    playground,
    tile: inCard,
    code: (a) => `<QuietAction label="${a["label"] ?? "Alle ansehen"}" href="/app/ausgaben"${a["tone"] && a["tone"] !== "ink" ? ` tone="${a["tone"]}"` : ""} />`,
    demos: [
      {
        id: "in-card",
        title: { en: "Under a card's figures", de: "Unter den Zahlen einer Karte" },
        note: { en: "The figures lead; the way deeper sits quietly at the end of the card.", de: "Die Zahlen führen; der Weg tiefer sitzt leise am Ende der Karte." },
        render: inCard,
      },
    ],
    a11y: {
      role: "link (href); the chevron is decorative",
      focus: { en: "DrillLink's ring, with air around the label.", de: "Der Ring von DrillLink, mit Luft um das Label." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <QuietAction label={String(a.label || "Alle ansehen")} href="#/c/quiet-action" tone={a.tone as never} />
{/snippet}
{#snippet inCard()}
  <div class="mx-auto flex w-full max-w-72 flex-col gap-3 {CARD_SURFACE} p-5">
    <p class="text-meta font-semibold text-ink-500">Offene Auslagen · 3 offen</p>
    <p class="text-figure font-semibold text-ink-900 tabular-nums">{formatMoney(AUSLAGEN_OFFEN.cents)}</p>
    <QuietAction label="Alle ansehen" href="#/c/quiet-action" />
  </div>
{/snippet}
