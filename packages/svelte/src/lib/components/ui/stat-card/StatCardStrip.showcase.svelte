<script module lang="ts">
  import { StatCard, StatCardStrip } from "./index.js";
  import { formatMoney } from "../money/money.svelte";
  import { BEITRAG, REGELBEITRAG_CENTS, YEAR } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const QUOTE = Math.round((BEITRAG.bezahlt / BEITRAG.mitglieder) * 100);

  export const entry: ShowcaseEntry = {
    id: "stat-card-strip",
    title: "StatCardStrip",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte",
    importFrom: "@aurora/svelte/stat-card",
    importName: "StatCardStrip",
    tileShape: "wide",
    tileWidth: 720,
    line: { en: "Figures that belong together, one strip", de: "Zusammengehörige Kennzahlen, eine Reihe" },
    keywords: ["stat", "strip", "kpi", "row", "figures", "kennzahlen"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      density: { type: "select", options: ["card", "compact"], default: "card" },
      collapsible: { type: "boolean", default: false, label: { en: "folds to a summary line", de: "klappt zu einer Zusammenfassung" }, only: { key: "density", is: "compact", why: { en: "Only density=\"compact\" folds.", de: "Nur density=\"compact\" klappt." } } },
    },
    playground,
    code: (a) =>
      `<StatCardStrip label="Beitrags-Kennzahlen"${a["density"] === "compact" ? ' density="compact"' : ""}${a["collapsible"] ? " collapsible {summary} {meter}" : ""}>\n  <StatCard label="Soll" value={formatMoney(${BEITRAG.sollCents})} format="money" sub="Buchungsjahr ${YEAR}" />\n  <StatCard label="Eingegangen" value={formatMoney(${BEITRAG.eingegangenCents})} format="money" sub="${BEITRAG.bezahlt} von ${BEITRAG.mitglieder}" />\n  <StatCard label="Offen" value={formatMoney(${BEITRAG.offenCents - BEITRAG.ueberfaellig * REGELBEITRAG_CENTS})} format="money" sub="${BEITRAG.offen - BEITRAG.ueberfaellig} Mitglieder" />\n  <StatCard label="Überfällig" value={formatMoney(${BEITRAG.ueberfaellig * REGELBEITRAG_CENTS})} format="money" sub="${BEITRAG.ueberfaellig} Mitglied" />\n</StatCardStrip>${a["collapsible"] ? `\n\n{#snippet summary()}<span>Soll {formatMoney(${BEITRAG.sollCents})}</span><span>${BEITRAG.offen} offen</span>{/snippet}\n{#snippet meter()}<progress max={${BEITRAG.mitglieder}} value={${BEITRAG.bezahlt}}></progress>{/snippet}` : ""}`,
    codeScript: () => `import { StatCard } from "@aurora/svelte/stat-card";\nimport { formatMoney } from "@aurora/svelte/money-display";`,
    a11y: {
      role: "a group named by label; each card reads label, value, context",
      focus: { en: "Collapsible: the 44 px summary row is a disclosure button.", de: "Einklappbar: die 44-px-Zusammenfassung ist ein Aufklapp-Knopf." },
      provedBy: ["packages/svelte/src/lib/components/ui/stat-card/stat-card.test.ts", "packages/svelte/src/lib/components/ui/stat-card/stat-card-strip-compact.test.ts"],
    },
  };
</script>

{#snippet vier()}
  <StatCard label="Soll" value={formatMoney(BEITRAG.sollCents)} format="money" sub="Buchungsjahr {YEAR}" />
  <StatCard label="Eingegangen" value={formatMoney(BEITRAG.eingegangenCents)} format="money" sub="{BEITRAG.bezahlt} von {BEITRAG.mitglieder}" />
  <!-- Offen without the overdue one, as BeitraegeStatus counts it: the four
       cards add up to the Soll, and "Offen" means one thing across the wall. -->
  <StatCard label="Offen" value={formatMoney(BEITRAG.offenCents - BEITRAG.ueberfaellig * REGELBEITRAG_CENTS)} format="money" sub="{BEITRAG.offen - BEITRAG.ueberfaellig} Mitglieder" />
  <StatCard label="Überfällig" value={formatMoney(BEITRAG.ueberfaellig * REGELBEITRAG_CENTS)} format="money" sub="{BEITRAG.ueberfaellig} Mitglied" />
{/snippet}
{#snippet summary()}<span class="truncate">Soll {formatMoney(BEITRAG.sollCents)}</span><span class="ml-auto shrink-0 text-ink-500">{BEITRAG.offen} offen</span>{/snippet}
{#snippet meter()}
  <div class="flex h-1 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
    <span class="h-full bg-severity-success" style:width="{QUOTE}%"></span><span class="h-full bg-severity-warn-accent" style:width="{100 - QUOTE}%"></span>
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full">
    <StatCardStrip
      label="Beitrags-Kennzahlen"
      density={a.density === "compact" ? "compact" : "card"}
      collapsible={Boolean(a.collapsible)}
      summary={a.collapsible ? summary : undefined}
      meter={a.collapsible ? meter : undefined}
      children={vier}
    />
  </div>
{/snippet}
