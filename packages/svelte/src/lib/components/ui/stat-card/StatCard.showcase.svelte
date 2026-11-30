<script module lang="ts">
  import { StatCard } from "./index.js";
  import { StatusPill } from "../status-pill/index.js";
  import { formatMoney } from "../money/money.svelte";
  import { BEITRAG, YEAR } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "stat-card",
    title: "StatCard",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/stat-card/StatCard.svelte",
    importFrom: "@aurora/svelte/stat-card",
    importName: "StatCard",
    tileShape: "tall",
    tileWidth: 300,
    line: { en: "One static figure: label, number, context, status", de: "Eine statische Kennzahl: Label, Zahl, Kontext, Status" },
    keywords: ["stat", "card", "kpi", "figure", "kennzahl", "number"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.2 },
    controls: {
      variant: { type: "select", options: ["card", "bare"], default: "card" },
      status: { type: "boolean", default: true, label: { en: "status pill", de: "Status-Pille" } },
      empty: { type: "boolean", default: false },
      loading: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<StatCard\n  label="Eingegangene Beiträge"\n  value={formatMoney(${BEITRAG.eingegangenCents})}\n  format="money"\n  sub="Buchungsjahr ${YEAR}"\n  accentClass="bg-sphere-ideeller"${a["variant"] === "bare" ? '\n  variant="bare"' : ""}${a["empty"] ? "\n  empty" : ""}${a["loading"] ? "\n  loading" : ""}${a["status"] === false ? "" : "\n  {meta}"}\n/>${a["status"] === false ? "" : `\n\n{#snippet meta()}<StatusPill tone="success" dot>${BEITRAG.bezahlt} von ${BEITRAG.mitglieder}</StatusPill>{/snippet}`}`,
    codeScript: (a) => `import { formatMoney } from "@aurora/svelte/money-display";${a["status"] === false ? "" : `\nimport { StatusPill } from "@aurora/svelte/status-pill";`}`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The figure with its basis: what it counts and over which period, so 1.173 € reads as this year's Beiträge.", de: "Die Zahl mit ihrer Grundlage: was sie zählt und über welchen Zeitraum, damit 1.173 € als Beiträge dieses Jahres gelesen wird." },
        badWhy: { en: "A bare number: no period, no basis, nothing to compare it with. The person reads a figure and learns nothing.", de: "Eine nackte Zahl: kein Zeitraum, keine Grundlage, nichts zum Vergleichen. Man liest eine Zahl und erfährt nichts." },
      },
    ],
    a11y: {
      role: "a group: label, value and context read in order",
      focus: { en: "Not focusable unless it has an href; then the whole card is one link.", de: "Nicht fokussierbar, außer mit href; dann ist die ganze Karte ein Link." },
      provedBy: ["packages/svelte/src/lib/components/ui/stat-card/stat-card.test.ts"],
    },
  };
</script>

{#snippet paid()}<StatusPill tone="success" dot>{BEITRAG.bezahlt} von {BEITRAG.mitglieder}</StatusPill>{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full max-w-72">
    <StatCard
      label="Eingegangene Beiträge"
      value={formatMoney(BEITRAG.eingegangenCents)}
      format="money"
      sub="Buchungsjahr {YEAR}"
      accentClass="bg-sphere-ideeller"
      variant={a.variant === "bare" ? "bare" : "card"}
      empty={Boolean(a.empty)}
      loading={Boolean(a.loading)}
      meta={a.status === false ? undefined : paid}
    />
  </div>
{/snippet}
{#snippet ruleDo()}{@render playground({ variant: "card", status: true })}{/snippet}
{#snippet ruleDont()}
  <div class="w-full max-w-72">
    <StatCard label="Summe" value={formatMoney(BEITRAG.eingegangenCents)} format="money" />
  </div>
{/snippet}
